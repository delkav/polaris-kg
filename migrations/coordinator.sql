-- POLARIS KG 0.6. Apply once to a test project with the 0.5 schema.
begin;
alter table public.polaris_cases
  add column if not exists details jsonb,
  add column if not exists revision integer not null default 0,
  add column if not exists feedback text,
  add column if not exists poster_text text;
alter table public.polaris_cases drop constraint if exists polaris_cases_status_check;
alter table public.polaris_cases add constraint polaris_cases_status_check
  check (status in ('new','clarify','approved','active','found','rejected','closed'));

-- Existing case visibility and submission policies stay in force.
revoke update, insert on public.polaris_cases from anon, authenticated;
revoke update(status,description) on public.polaris_cases from authenticated;
grant insert(id,owner,name,age,district,date,place,description,contact,photo,status,details)
 on public.polaris_cases to authenticated;

create table if not exists public.polaris_events (
 id bigint generated always as identity primary key,
 case_id uuid not null references public.polaris_cases(id) on delete cascade,
 actor uuid not null,
 created_at timestamptz not null default now(),
 action text not null, body text not null default ''
);
create index if not exists polaris_events_case_time on public.polaris_events(case_id,created_at desc);
alter table public.polaris_events enable row level security;
revoke all on public.polaris_events from public,anon,authenticated;
grant select on public.polaris_events to authenticated;
drop policy if exists staff_events on public.polaris_events;
create policy staff_events on public.polaris_events for select to authenticated
 using(exists(select 1 from public.polaris_staff where id=auth.uid()));

create or replace function public.polaris_manage(p_id uuid,p_revision integer,p_action text,p_data jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 c public.polaris_cases%rowtype;
 who uuid:=auth.uid();
 target text:=p_data->>'status';
 note text:=btrim(coalesce(p_data->>'body',''));
 kind text;
begin
 if who is null or not exists(select 1 from public.polaris_staff where id=who)
 then raise exception 'Требуется роль координатора'; end if;
 select * into strict c from public.polaris_cases where id=p_id for update;
 if p_revision is distinct from c.revision then
 raise exception 'Заявка уже изменена. Обновите список и откройте её заново.'; end if;
 kind:=coalesce(c.details->>'kind','full');
 if p_action='note' then
   if length(note) not between 1 and 600 then raise exception 'Проверьте заметку'; end if;
 elsif p_action='poster' then
   if kind<>'full' or c.status not in ('new','clarify','approved') or length(note) not between 1 and 2400 then raise exception 'Макет недоступен'; end if;
   c.poster_text:=note; note:='';
 elsif p_action='edit' then
   if c.status not in ('new','clarify','approved') or kind<>'full' then raise exception 'Редактирование недоступно'; end if;
   if length(btrim(coalesce(p_data->>'name',''))) not between 1 and 210
     or coalesce(p_data->>'age','') !~ '^[0-9]{1,3}$' or (p_data->>'age')::integer>125
     or length(btrim(coalesce(p_data->>'place','')))=0
     or coalesce(p_data->>'date','')='' or (p_data->>'date')::date>(now() at time zone 'Asia/Bishkek')::date
     or coalesce(p_data->>'district','')=''
     or coalesce(p_data->>'height','') !~ '^([0-9]{1,3})?$'
     or length(coalesce(p_data->>'description',''))>2400
     then raise exception 'Проверьте поля анкеты'; end if;
   c.name:=p_data->>'name'; c.age:=p_data->>'age'; c.place:=p_data->>'place';
   c.date:=p_data->>'date'; c.district:=p_data->>'district';
   c.description:=p_data->>'description'; c.photo:=coalesce(p_data->>'photo','');
   c.details:=coalesce(c.details,'{}'::jsonb)||jsonb_build_object(
     'time',coalesce(p_data->>'time',''),'height',coalesce(p_data->>'height',''),
     'full',coalesce(p_data->>'full',''),'extra',coalesce(p_data->>'extra',''));
   c.poster_text:=null;
   if c.status='approved' then c.status:='new'; end if;
   note:='';
 elsif p_action='status' then
   if target is null or not (case
      when kind='sighting' then c.status='new' and target='closed'
      when kind='quick' then (c.status='new' and target in ('closed','clarify','rejected')) or (c.status='clarify' and target in ('closed','new','rejected'))
      when c.status='new' then target in ('approved','clarify','rejected')
      when c.status='clarify' then target in ('new','approved','rejected')
      when c.status='approved' then target in ('active','new')
      when c.status='active' then target in ('approved','found')
      when c.status in ('found','rejected','closed') then target='new'
      else false end)
    then raise exception 'Переход недоступен'; end if;
   if target in ('clarify','rejected') and length(note) not between 1 and 180 then raise exception 'Укажите причину'; end if;
   if target='active' and (kind<>'full' or p_data->>'checked' is distinct from 'true') then raise exception 'Проверьте макет'; end if;
   c.feedback:=case when target in ('clarify','rejected') then note end;
   note:=c.status||'>'||target||case when c.feedback is null then '' else ' · '||c.feedback end;
   c.status:=target;
 else raise exception 'Неизвестное действие'; end if;
 update public.polaris_cases set revision=revision+1,feedback=c.feedback,poster_text=c.poster_text,
 status=c.status,name=c.name,age=c.age,place=c.place,date=c.date,district=c.district,
 description=c.description,photo=c.photo,details=c.details where id=p_id;
 insert into public.polaris_events(case_id,actor,action,body) values(p_id,who,p_action,note);
end; $$;
revoke all on function public.polaris_manage(uuid,integer,text,jsonb) from public,anon;
grant execute on function public.polaris_manage(uuid,integer,text,jsonb) to authenticated;
commit;
