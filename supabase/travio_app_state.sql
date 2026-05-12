create table if not exists public.travio_app_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.travio_app_state enable row level security;

create policy "prototype app state read"
on public.travio_app_state
for select
to anon
using (true);

create policy "prototype app state insert"
on public.travio_app_state
for insert
to anon
with check (true);

create policy "prototype app state update"
on public.travio_app_state
for update
to anon
using (true)
with check (true);

create policy "prototype app state delete"
on public.travio_app_state
for delete
to anon
using (true);
