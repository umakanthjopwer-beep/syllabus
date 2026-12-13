create table public.timetable_account_links (
  timetable_subject text primary key check (timetable_subject ~ '^[A-Za-z0-9_-]{43}$'),
  tracker_user_id uuid not null unique references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.timetable_account_links enable row level security;
revoke all on table public.timetable_account_links from public, anon, authenticated;
grant select, insert on table public.timetable_account_links to service_role;
