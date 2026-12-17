-- Lets the Gmail import mark where each homework came from,
-- so the same Classroom email is never added twice.
alter table public.assignments add column if not exists source_id text;
create unique index if not exists assignments_user_source_idx
  on public.assignments (user_id, source_id);

-- The scheduled import runs server-side with the secret key (service_role).
grant select, insert, update on public.subjects, public.assignments to service_role;
