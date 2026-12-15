-- Run once in a fresh Supabase project. Synthetic demo data only.
create table public.polaris_staff (id uuid primary key references auth.users on delete cascade);
alter table public.polaris_staff enable row level security;
revoke all on public.polaris_staff from anon, authenticated;
grant select on public.polaris_staff to authenticated;
create policy staff_self on public.polaris_staff for select to authenticated using (id=auth.uid());
create table public.polaris_cases (
 id uuid primary key, owner uuid not null default auth.uid() references auth.users on delete cascade,
 created_at timestamptz default now(), name text not null, age text, district text not null,
 date text not null, details jsonb, place text, description text, contact text, photo text check(length(photo)<1200000),
 status text default 'new' check(status in ('new','approved','closed'))
);
alter table public.polaris_cases enable row level security;
revoke all on public.polaris_cases from anon,authenticated;
grant select,insert on public.polaris_cases to authenticated;
grant update(status,description) on public.polaris_cases to authenticated;
create policy read_cases on public.polaris_cases for select to authenticated using(owner=auth.uid() or exists(select 1 from public.polaris_staff where id=auth.uid()));
create policy submit_case on public.polaris_cases for insert to authenticated with check(owner=auth.uid() and status='new');
create policy handle_case on public.polaris_cases for update to authenticated using(exists(select 1 from public.polaris_staff where id=auth.uid()));
alter publication supabase_realtime add table public.polaris_cases;
