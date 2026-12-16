-- Apply after coordinator.sql. No changes to existing rows on installation.
begin;
create or replace function public.polaris_resubmit(p_id uuid,p_revision integer,p_data jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  c public.polaris_cases%rowtype;
  who uuid := auth.uid();
  d jsonb := p_data->'details';
  kind text;
begin
  select * into c from public.polaris_cases
    where id=p_id and owner=who and status='clarify' for update;
  if not found or c.revision is distinct from p_revision then
    raise exception 'Заявка изменилась. Обновите список и откройте её заново.';
  end if;
  kind := coalesce(c.details->>'kind','full');
  if kind not in ('full','quick') or jsonb_typeof(d) is distinct from 'object'
    or coalesce(d->>'kind','full') <> kind then
    raise exception 'Проверьте тип заявки';
  end if;
  if exists(select 1 from jsonb_each(d) where jsonb_typeof(value)<>'string')
    or length(trim(coalesce(p_data->>'name',''))) not between 1 and 212
    or length(trim(coalesce(p_data->>'place',''))) not between 1 and 214
    or coalesce(p_data->>'contact','') !~ '^[+]?[0-9]( ?[0-9]){8,14}$'
    or length(coalesce(p_data->>'description',''))>4000
    or octet_length(p_data::text)>5000000 then
    raise exception 'Проверьте имя, место, телефон и объём данных';
  end if;
  if kind='full' then
    if coalesce(p_data->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or (p_data->>'date')::date > (now() at time zone 'Asia/Bishkek')::date
      or coalesce(p_data->>'age','') !~ '^[0-9]{1,3}$'
      or (p_data->>'age')::int>125 or trim(coalesce(p_data->>'district',''))=''
      or not (d @> '{"accurate":"yes","process":"yes","share":"yes"}') then
      raise exception 'Проверьте дату, возраст, район и согласия';
    end if;
    c.age:=p_data->>'age'; c.date:=p_data->>'date'; c.district:=p_data->>'district';
    c.description:=p_data->>'description';
    c.details:=(d - array['kind','parent','subject']) ||
      (case when c.details ? 'parent' then jsonb_build_object('parent',c.details->'parent') else '{}'::jsonb end);
  elsif d->>'consent' is distinct from 'yes' then
    raise exception 'Подтвердите согласие';
  end if;
  update public.polaris_cases set name=trim(p_data->>'name'),place=trim(p_data->>'place'),
    contact=p_data->>'contact',photo=coalesce(p_data->>'photo',''),age=c.age,date=c.date,
    district=c.district,description=c.description,details=c.details,
    status='new',feedback=null,poster_text=null,revision=c.revision+1 where id=c.id;
  insert into public.polaris_events(case_id,actor,action) values(c.id,who,'resubmit');
end; $$;
revoke all on function public.polaris_resubmit(uuid,integer,jsonb) from public,anon;
grant execute on function public.polaris_resubmit(uuid,integer,jsonb) to authenticated;
commit;
