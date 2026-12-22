-- Already applied to the connected project. Run once after database.sql for a new project.
begin;
alter table public.managed_users add column if not exists is_public boolean not null default false;
-- Only initial fictional data is published by default.
update public.managed_users m set is_public = true
from public.dashboard_users d
where m.name=d.name and m.email=d.email and m.city=d.city and m.phone=d.phone
  and m.photo_path is null and m.image_url like 'https://randomuser.me/api/portraits/%';
grant select on public.managed_users to anon;
create policy "Read published demo directory" on public.managed_users
  for select to anon, authenticated using (is_public);
create policy "Read published directory photos" on storage.objects
  for select to anon, authenticated using (bucket_id = 'dashboard-avatars'
    and exists (select 1 from public.managed_users m where m.photo_path = storage.objects.name and m.is_public));
commit;
