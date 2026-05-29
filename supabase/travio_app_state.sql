-- Travio production auth schema.
-- Run this in the Supabase SQL Editor after creating your project.
-- "TravioTable1" is your profile table and must be quoted because the mixed-case
-- table name is case-sensitive in Postgres.

create schema if not exists private;

create table if not exists public."TravioTable1" (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  email text not null,
  created_at timestamptz not null default now(),
  premium_status boolean not null default false
);

create table if not exists public.travio_app_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (char_length(key) between 1 and 180),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table if not exists public.trips (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  destination text not null default 'your trip',
  start_date date,
  end_date date,
  itinerary_json jsonb not null default '[]'::jsonb,
  saved_places_json jsonb not null default '[]'::jsonb,
  completion_json jsonb,
  premium_json jsonb,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public."TravioTable1" enable row level security;
alter table public.travio_app_state enable row level security;
alter table public.trips enable row level security;

revoke all on table public."TravioTable1" from anon, authenticated;
revoke all on table public.travio_app_state from anon, authenticated;
revoke all on table public.trips from anon, authenticated;

grant usage on schema public to authenticated;
grant select, insert on table public."TravioTable1" to authenticated;
grant update (name) on table public."TravioTable1" to authenticated;
grant select, insert, update, delete on table public.travio_app_state to authenticated;
grant select, insert, update, delete on table public.trips to authenticated;

drop policy if exists "profiles_select_own" on public."TravioTable1";
drop policy if exists "profiles_insert_own" on public."TravioTable1";
drop policy if exists "profiles_update_own_name" on public."TravioTable1";
drop policy if exists "travio_state_select_own" on public.travio_app_state;
drop policy if exists "travio_state_insert_own" on public.travio_app_state;
drop policy if exists "travio_state_update_own" on public.travio_app_state;
drop policy if exists "travio_state_delete_own" on public.travio_app_state;
drop policy if exists "trips_select_own" on public.trips;
drop policy if exists "trips_insert_own" on public.trips;
drop policy if exists "trips_update_own" on public.trips;
drop policy if exists "trips_delete_own" on public.trips;

create policy "profiles_select_own"
on public."TravioTable1"
for select
to authenticated
using ((select auth.uid()) = id);

create policy "profiles_insert_own"
on public."TravioTable1"
for insert
to authenticated
with check ((select auth.uid()) = id and premium_status = false);

create policy "profiles_update_own_name"
on public."TravioTable1"
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "travio_state_select_own"
on public.travio_app_state
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "travio_state_insert_own"
on public.travio_app_state
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "travio_state_update_own"
on public.travio_app_state
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "travio_state_delete_own"
on public.travio_app_state
for delete
to authenticated
using ((select auth.uid()) = user_id);

create policy "trips_select_own"
on public.trips
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "trips_insert_own"
on public.trips
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "trips_update_own"
on public.trips
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "trips_delete_own"
on public.trips
for delete
to authenticated
using ((select auth.uid()) = user_id);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  profile_name text;
begin
  profile_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(new.email, '@', 1),
    'Traveller'
  );

  insert into public."TravioTable1" (id, name, email, premium_status)
  values (new.id, profile_name, new.email, false)
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function private.handle_user_email_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.email is distinct from old.email then
    update public."TravioTable1"
    set email = new.email
    where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
after update of email on auth.users
for each row execute function private.handle_user_email_update();
