begin;
create table if not exists public.ironlog_backups (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  payload text not null check (octet_length(payload) between 2 and 8388608 and jsonb_typeof(payload::jsonb)='object'),
  previous_payload text
);
alter table public.ironlog_backups enable row level security;
revoke all on public.ironlog_backups from public, anon, authenticated;
grant select, insert(payload), update(payload) on public.ironlog_backups to authenticated;
drop policy if exists ironlog_owner on public.ironlog_backups;
create policy ironlog_owner on public.ironlog_backups for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.ironlog_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.previous_payload := old.payload;
  new.revision := gen_random_uuid();
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.ironlog_revision() from public, anon, authenticated;
drop trigger if exists ironlog_before_update on public.ironlog_backups;
create trigger ironlog_before_update before update on public.ironlog_backups
for each row execute function public.ironlog_revision();
commit;
