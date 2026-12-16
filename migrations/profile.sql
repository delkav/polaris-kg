-- POLARIS 0.9.2. Run after sightings.sql. No accounts are deleted on installation.
begin;

create table if not exists public.polaris_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 90),
  phone text not null default '' check (phone='' or phone ~ '^[+][1-9][0-9]{7,14}$'),
  contact_email text not null default '' check (contact_email='' or
    (length(contact_email)<=254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$')),
  avatar text not null default '' check (avatar='' or (length(avatar)<=120000
    and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'))
);
alter table public.polaris_profiles enable row level security;
revoke all on public.polaris_profiles from public,anon,authenticated;
grant select,insert,update on public.polaris_profiles to authenticated;
drop policy if exists profile_self on public.polaris_profiles;
create policy profile_self on public.polaris_profiles for all to authenticated
 using (id=(select auth.uid())) with check (id=(select auth.uid()));

-- Detach completed records before deleting a login, preserving the case history.
-- Existing insert policy still requires owner = auth.uid().
alter table public.polaris_cases alter column owner drop not null;

create or replace function public.polaris_delete_self(p_confirm uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
 who uuid:=auth.uid();
begin
 if who is null or who is distinct from p_confirm then
   raise exception 'profile_identity';
 end if;
 if not exists(select 1 from auth.sessions s where s.user_id=who
     and s.id::text=auth.jwt()->>'session_id'
     and s.created_at >= now()-interval '5 minutes')
   or not exists(select 1 from jsonb_array_elements(auth.jwt()->'amr') m
                 where m->>'method'='password') then
   raise exception 'profile_reauth';
 end if;
 perform 1 from auth.users where id=who for update;
 if not found then raise exception 'profile_identity'; end if;
 if exists(select 1 from public.polaris_staff where id=who) then
   raise exception 'profile_staff';
 end if;
 perform 1 from public.polaris_cases where owner=who for update;
 if exists(select 1 from public.polaris_cases where owner=who and
     coalesce(status,'') not in ('closed','found','rejected')) then
   raise exception 'profile_pending';
 end if;
 update public.polaris_cases set owner=null,contact=null,
   details=details - array['reporter','email','contact']::text[],revision=revision+1
   where owner=who;
 delete from auth.users where id=who;
 if not found then raise exception 'profile_identity'; end if;
end; $$;
revoke all on function public.polaris_delete_self(uuid) from public,anon;
grant execute on function public.polaris_delete_self(uuid) to authenticated;

commit;
select relrowsecurity as profile_rls,
 to_regprocedure('public.polaris_delete_self(uuid)') is not null as delete_ready
 from pg_class where oid='public.polaris_profiles'::regclass;
