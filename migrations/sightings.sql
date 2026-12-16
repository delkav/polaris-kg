-- POLARIS KG 0.8. Apply after feed.sql. Existing reports and RLS remain in place.
begin;
create or replace function public.polaris_check_sighting() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 d jsonb:=new.details;
 f public.polaris_feed%rowtype;
begin
 if d->>'kind' is distinct from 'sighting' then return new; end if;
 if auth.uid() is null or new.owner is distinct from auth.uid() or new.status is distinct from 'new'
    or d->>'consent' is distinct from 'yes' then raise exception 'Проверьте вход и согласие'; end if;
 if exists(select 1 from jsonb_each(d) where jsonb_typeof(value)<>'string')
    or coalesce(d->>'subject','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then raise exception 'Нужна действующая ориентировка'; end if;
 select * into f from public.polaris_feed where id=(d->>'subject')::uuid and status='active' for share;
 if not found then raise exception 'Поиск уже завершён или снят с публикации' using errcode='P0801'; end if;
 if coalesce(new.date,'') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or coalesce(d->>'time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or new.date::date<f.last_date::date
    or new.date::date+(d->>'time')::time>timezone('Asia/Bishkek',now())
    then raise exception 'Проверьте дату и время встречи'; end if;
 if length(trim(coalesce(new.place,''))) not between 1 and 160
    or length(coalesce(new.description,''))>1000
    or length(coalesce(d->>'direction',''))>140
    or coalesce(new.contact,'') !~ '^[+]?[0-9]( ?[0-9]){8,14}$'
    or (coalesce(new.photo,'')<>'' and new.photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
    then raise exception 'Проверьте сведения очевидца'; end if;
 if coalesce(d->>'lat','')<>'' or coalesce(d->>'lng','')<>'' then
   if coalesce(d->>'lat','') !~ '^-?[0-9]{1,2}([.][0-9]{1,6})?$'
     or coalesce(d->>'lng','') !~ '^-?[0-9]{1,3}([.][0-9]{1,6})?$'
     or abs((d->>'lat')::numeric)>90 or abs((d->>'lng')::numeric)>180
     then raise exception 'Проверьте отметку на карте'; end if;
 end if;
 new.name:=left(split_part(f.poster,chr(10),1),212);
 new.district:=''; new.age:='';
 new.details:=jsonb_build_object('kind','sighting','subject',f.id::text,'time',d->>'time',
    'direction',trim(coalesce(d->>'direction','')),'lat',coalesce(d->>'lat',''),
    'lng',coalesce(d->>'lng',''),'consent','yes');
 return new;
end; $$;
revoke all on function public.polaris_check_sighting() from public,anon,authenticated;
create or replace trigger polaris_validate_sighting before insert on public.polaris_cases
 for each row execute function public.polaris_check_sighting();

create or replace function public.polaris_review_sighting(p_id uuid,p_revision integer,p_result text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.polaris_staff where id=auth.uid()) then
   raise exception 'Требуется роль координатора';
 end if;
 if p_result is null or p_result not in ('useful','unconfirmed') then
   raise exception 'Укажите результат проверки';
 end if;
 update public.polaris_cases set status='closed',revision=revision+1,
    details=details||jsonb_build_object('review',p_result)
 where id=p_id and revision=p_revision and status='new' and details->>'kind'='sighting';
 if not found then raise exception 'Сообщение изменилось. Обновите список.'; end if;
 insert into public.polaris_events(case_id,actor,action,body) values(p_id,auth.uid(),'review',p_result);
end; $$;
revoke all on function public.polaris_review_sighting(uuid,integer,text) from public,anon;
grant execute on function public.polaris_review_sighting(uuid,integer,text) to authenticated;
commit;
select count(*) as sightings_total, count(*) filter(where status='new') as awaiting_review
 from public.polaris_cases where details->>'kind'='sighting';
