-- Apply once after schema.sql in the POLARIS KG test project.
begin;
alter table public.polaris_cases
  add column consent boolean not null default false,
  drop constraint polaris_cases_status_check,
  add constraint polaris_cases_status_check check (status in ('new','approved','published','closed')),
  add constraint publication_consent check (status <> 'published' or consent);

create table public.polaris_public (
 id uuid primary key references public.polaris_cases on delete cascade,
 name text not null, age text, district text not null, date text not null,
 description text, photo text, published_at timestamptz not null default now()
);
create table public.polaris_events (
 id bigint generated always as identity primary key,
 case_id uuid not null references public.polaris_cases on delete cascade,
 status text not null, created_at timestamptz not null default now()
);
create table public.polaris_sightings (
 id bigint generated always as identity primary key,
 case_id uuid not null references public.polaris_cases on delete cascade,
 note text not null check(length(trim(note)) between 1 and 500),
 contact text not null check(length(trim(contact)) between 1 and 80),
 created_at timestamptz not null default now()
);
alter table public.polaris_public enable row level security;
alter table public.polaris_events enable row level security;
alter table public.polaris_sightings enable row level security;
revoke all on public.polaris_public, public.polaris_events, public.polaris_sightings from public, anon, authenticated;
grant select on public.polaris_public to anon, authenticated;
grant select on public.polaris_events, public.polaris_sightings to authenticated;
grant insert(case_id,note,contact) on public.polaris_sightings to authenticated;
create policy catalog on public.polaris_public for select using(true);
create policy history on public.polaris_events for select to authenticated
 using(exists(select from public.polaris_cases c where c.id=case_id));
create policy witnesses on public.polaris_sightings for insert to authenticated
 with check(exists(select from public.polaris_public p where p.id=case_id));
create policy inbox on public.polaris_sightings for select to authenticated
 using(exists(select from public.polaris_staff where id=auth.uid()));
create index on public.polaris_sightings(case_id);
create index on public.polaris_events(case_id);
insert into public.polaris_events(case_id,status) select id,status from public.polaris_cases where status is not null;

create function public.polaris_sync() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if new.status is null or not (
      (old.status='new' and new.status='approved') or
      (old.status='approved' and new.status in ('published','closed')) or
      (old.status='published' and new.status='closed')
   ) then raise exception 'Недопустимый переход статуса'; end if;
   if old.status <> 'new' and new.description is distinct from old.description then
      raise exception 'Описание изменилось. Откройте заявку заново'; end if;
 end if;
 insert into public.polaris_events(case_id,status) values(new.id,new.status);
 if new.status='published' then
   insert into public.polaris_public(id,name,age,district,date,description,photo)
   values(new.id,new.name,new.age,new.district,new.date,new.description,new.photo);
 elsif new.status='closed' then
   delete from public.polaris_public where id=new.id;
 end if;
 return new;
end $$;
revoke execute on function public.polaris_sync() from public,anon,authenticated;
create trigger polaris_sync after insert or update on public.polaris_cases
 for each row execute function public.polaris_sync();
alter publication supabase_realtime add table public.polaris_public;

-- Optional Telegram notification, adapted from Pandarok/Polaris migration 010.
create function public.polaris_notify() returns trigger language plpgsql security definer set search_path='' as $$
declare token text; chat text;
begin
 if to_regnamespace('vault') is null or to_regnamespace('net') is null then return new; end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='polaris_bot_token';
 select decrypted_secret into chat from vault.decrypted_secrets where name='polaris_chat_id';
 if token is not null and chat is not null then
   perform net.http_post(url:='https://api.telegram.org/bot'||token||'/sendMessage',
     body:=jsonb_build_object('chat_id',chat,'text','POLARIS KG · Новая заявка '||left(new.id::text,8)));
 end if;
 return new;
exception when others then raise warning 'Telegram notification unavailable'; return new;
end $$;
revoke execute on function public.polaris_notify() from public,anon,authenticated;
create trigger polaris_notify after insert on public.polaris_cases for each row execute function public.polaris_notify();
commit;
