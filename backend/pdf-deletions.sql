alter table public.tome_library
  add column if not exists pdf_deletions jsonb not null default '{}'::jsonb;
