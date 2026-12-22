-- PeopleHub / Assignment 3 v2
-- Already applied to the connected Supabase project.
-- For an empty project, first run legacy-database.sql (sample records).
-- Run the migration once, then add an invited administrator by their Auth UUID.
begin;
create table public.dashboard_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.dashboard_admins enable row level security;
revoke all on public.dashboard_admins from anon, authenticated;
grant select on public.dashboard_admins to authenticated;
create policy "Read own administrator record" on public.dashboard_admins
  for select to authenticated using (user_id = (select auth.uid()));

create table public.managed_users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  city text not null,
  phone text not null,
  email text not null,
  image_url text,
  photo_path text,
  created_at timestamptz not null default now()
);
alter table public.managed_users enable row level security;
revoke all on public.managed_users from anon, authenticated;
grant select, insert, update, delete on public.managed_users to authenticated;
create policy "Administrators manage users" on public.managed_users
  for all to authenticated
  using (exists (select 1 from public.dashboard_admins where user_id = (select auth.uid())))
  with check (exists (select 1 from public.dashboard_admins where user_id = (select auth.uid())));

-- Initial fictional sample data, copied only once. URL is stored in the database.
insert into public.managed_users (name,city,phone,email,image_url,created_at)
select name,city,phone,email,
  'https://randomuser.me/api/portraits/' ||
    (array['women/44','men/32','women/68','men/75','women/17','women/9','men/11','men/22'])[id] || '.jpg',
  now() - (id || ' hours')::interval
from public.dashboard_users order by id;

-- Private profile-picture bucket: only allowlisted admins can access.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dashboard-avatars','dashboard-avatars',false,5242880,
  array['image/jpeg','image/png','image/webp']);
create policy "Administrators manage dashboard images" on storage.objects
  for all to authenticated
  using (bucket_id = 'dashboard-avatars' and exists
    (select 1 from public.dashboard_admins where user_id = (select auth.uid())))
  with check (bucket_id = 'dashboard-avatars' and exists
    (select 1 from public.dashboard_admins where user_id = (select auth.uid())));
alter publication supabase_realtime add table public.managed_users;
commit;

-- After inviting an admin under Authentication > Users:
-- insert into public.dashboard_admins (user_id)
-- values ('PASTE-THE-AUTH-USER-UUID-HERE') on conflict do nothing;
