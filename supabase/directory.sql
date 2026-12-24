create extension if not exists pg_trgm with schema extensions;
create table if not exists public.directory (
  uid text primary key,
  email text not null check (char_length(email) between 3 and 320),
  nick text check (char_length(nick) <= 128),
  search_text text generated always as (lower(coalesce(nick, '') || ' ' || email)) stored
);
alter table public.directory enable row level security;
revoke all on table public.directory from anon, authenticated, public;
grant select, insert, update on public.directory to service_role;
create index if not exists directory_search_idx on public.directory using gin(search_text extensions.gin_trgm_ops);
