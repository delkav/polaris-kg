-- POLARIS KG 0.7. Run after coordinator.sql and clarification.sql.
-- No backfill. Only new, explicitly confirmed demo publications are visible.
begin;
create table if not exists public.polaris_feed (
 id uuid primary key references public.polaris_cases(id) on delete cascade,
 district text not null,
 status text not null check (status in ('active','found')),
 posted_at timestamptz not null default now(),
 last_date text, last_time text, poster text, cover text,
 check ((status='active' and poster is not null) or
        (status='found' and poster is null and cover is null and last_date is null and last_time is null))
);
-- Only the counter is sent to Realtime. No photos or private rows.
create table if not exists public.polaris_feed_clock (
 singleton boolean primary key default true check(singleton),
 version bigint not null default 0
);
insert into public.polaris_feed_clock(singleton) values(true) on conflict do nothing;
alter table public.polaris_feed enable row level security;
alter table public.polaris_feed_clock enable row level security;
revoke all on public.polaris_feed,public.polaris_feed_clock from public,anon,authenticated;
grant select on public.polaris_feed,public.polaris_feed_clock to anon,authenticated;
do $setup$
begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='polaris_feed' and policyname='read_demo_feed') then
   create policy read_demo_feed on public.polaris_feed for select to anon,authenticated using(status in ('active','found'));
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='polaris_feed_clock' and policyname='read_demo_clock') then
   create policy read_demo_clock on public.polaris_feed_clock for select to anon,authenticated using(true);
 end if;
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and
   not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='polaris_feed_clock') then
   alter publication supabase_realtime add table public.polaris_feed_clock;
 end if;
end $setup$;

create or replace function public.polaris_feed_tick() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.polaris_feed_clock set version=version+1 where singleton;
 return null;
end; $$;
revoke all on function public.polaris_feed_tick() from public,anon,authenticated;
create or replace trigger polaris_feed_changed after insert or update or delete on public.polaris_feed
 for each row execute function public.polaris_feed_tick();

create or replace function public.polaris_feed_close() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='found' then
  update public.polaris_feed set status='found',poster=null,cover=null,last_date=null,last_time=null,posted_at=now() where id=new.id;
 elsif new.status is distinct from 'active' then
  delete from public.polaris_feed where id=new.id;
 end if;
 return null;
end; $$;
revoke all on function public.polaris_feed_close() from public,anon,authenticated;
create or replace trigger polaris_feed_transition after update of status on public.polaris_cases
 for each row when (old.status is distinct from new.status) execute function public.polaris_feed_close();

create or replace function public.polaris_publish_demo(p_id uuid,p_revision integer,p_poster text,p_confirm boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
 c public.polaris_cases%rowtype;
 image_data text;
begin
 if not exists(select 1 from public.polaris_staff where id=auth.uid()) then
   raise exception 'Требуется роль координатора';
 end if;
 if p_confirm is not true or length(trim(coalesce(p_poster,''))) not between 1 and 2400 then
   raise exception 'Проверьте макет и подтвердите публикацию';
 end if;
 if p_poster ~ '@|[+]?([0-9][ ()-]*){9,}' then
   raise exception 'Удалите контактные данные из текста ориентировки';
 end if;
 select * into strict c from public.polaris_cases where id=p_id for update;
 if c.status is distinct from 'approved' or c.revision is distinct from p_revision then
   raise exception 'Обновите карточку и проверьте статус заявки';
 end if;
 if c.details->>'share' is distinct from 'yes' or coalesce(c.details->>'kind','full')<>'full' then
   raise exception 'Нужна подробная анкета с согласием на учебную ориентировку';
 end if;
 if c.district not in ('Октябрьский','Ленинский','Свердловский','Первомайский')
   or c.date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Проверьте район и дату'; end if;
 image_data:=coalesce(nullif(c.photo,''),nullif(c.details->>'full',''),nullif(c.details->>'extra',''));
 if image_data is not null and (length(image_data)>1200000 or image_data !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$') then
   raise exception 'Проверьте формат фотографии';
 end if;
 perform public.polaris_manage(p_id,p_revision,'status','{"status":"active","checked":"true"}'::jsonb);
 insert into public.polaris_feed(id,district,status,last_date,last_time,poster,cover)
 values(c.id,c.district,'active',c.date,
 case when c.details->>'time' ~ '^[0-2][0-9]:[0-5][0-9]$' then c.details->>'time' end,
 trim(p_poster),image_data);
end; $$;
revoke all on function public.polaris_publish_demo(uuid,integer,text,boolean) from public,anon;
grant execute on function public.polaris_publish_demo(uuid,integer,text,boolean) to authenticated;
commit;
select version as feed_version, (select count(*) from public.polaris_feed) as feed_total from public.polaris_feed_clock;
