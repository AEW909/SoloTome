create table public.tome_library(owner_id text primary key, revision integer not null default 1, payload jsonb not null check(jsonb_typeof(payload)='object'), updated_at timestamptz not null default now());
alter table public.tome_library enable row level security;
revoke all on public.tome_library from public;
select count(*) from public.tome_library;
