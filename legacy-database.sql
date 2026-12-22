-- Assignment 3: run this script in a NEW Supabase project's SQL Editor.
-- The contact information below is fictional public demonstration data.
begin;

create table if not exists public.dashboard_users (
    id integer primary key,
    name text not null,
    city text not null,
    phone text not null,
    email text not null,
    image text not null
);

-- Read-only public demo table: no anonymous insert, update or delete.
alter table public.dashboard_users enable row level security;
revoke all on table public.dashboard_users from anon, authenticated;
grant select on table public.dashboard_users to anon, authenticated;

drop policy if exists "Read sample dashboard users" on public.dashboard_users;
create policy "Read sample dashboard users"
on public.dashboard_users
for select
to anon, authenticated
using (true);

insert into public.dashboard_users (id, name, city, phone, email, image)
values
    (1, 'Sophia Morgan', 'Chicago, Illinois', '+1 (202) 555-0101', 'sophia@example.com', 'images/user1.jpg'),
    (2, 'Daniel Brooks', 'Austin, Texas', '+1 (202) 555-0102', 'daniel@example.com', 'images/user2.jpg'),
    (3, 'Emily Carter', 'Seattle, Washington', '+1 (202) 555-0103', 'emily@example.com', 'images/user3.jpg'),
    (4, 'James Wilson', 'Miami, Florida', '+1 (202) 555-0104', 'james@example.com', 'images/user4.jpg'),
    (5, 'Olivia Reed', 'Denver, Colorado', '+1 (202) 555-0105', 'olivia@example.com', 'images/user5.jpg'),
    (6, 'Maya Patel', 'Boston, Massachusetts', '+1 (202) 555-0106', 'maya@example.com', 'images/user6.jpg'),
    (7, 'Ethan Parker', 'Portland, Oregon', '+1 (202) 555-0107', 'ethan@example.com', 'images/user7.jpg'),
    (8, 'Lucas Bennett', 'Phoenix, Arizona', '+1 (202) 555-0108', 'lucas@example.com', 'images/user8.jpg')
on conflict (id) do nothing;

commit;

select * from public.dashboard_users order by id;
