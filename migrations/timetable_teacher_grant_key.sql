create or replace function public.timetable_teacher_grant_key()
returns text language sql stable security definer set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'khalsa_timetable_teacher_grant_v1' limit 1
$$;
revoke all on function public.timetable_teacher_grant_key() from public, anon, authenticated;
grant execute on function public.timetable_teacher_grant_key() to service_role;
