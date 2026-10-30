-- Patchy: every question (turn) and action, saved under the account that made it.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.patchy_requests (
  id uuid primary key,                       -- the desktop app's event id
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('turn', 'action')),
  level text not null check (level in ('debug', 'info', 'warn', 'error')),
  status text check (status in ('proposed', 'approved', 'done', 'failed', 'rejected')),
  title text not null,
  detail jsonb                               -- question, reply, provider, timings; never screenshots
);

create index if not exists patchy_requests_user_time on public.patchy_requests (user_id, created_at desc);

-- Row level security: each signed-in user can only add and read their own rows.
alter table public.patchy_requests enable row level security;

drop policy if exists "Users read their own requests" on public.patchy_requests;
create policy "Users read their own requests" on public.patchy_requests
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add their own requests" on public.patchy_requests;
create policy "Users add their own requests" on public.patchy_requests
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete their own requests" on public.patchy_requests;
create policy "Users delete their own requests" on public.patchy_requests
  for delete to authenticated using ((select auth.uid()) = user_id);
