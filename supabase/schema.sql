-- ChanakanStudy planner: timetable + homework.
-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Row Level Security makes every row visible only to the user who created it.

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  code text check (char_length(code) <= 20),
  color text not null default '#cdef8c' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7), -- 1 = Monday
  start_time time not null,
  end_time time not null,
  room text check (char_length(room) <= 40),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'homework' check (kind in ('homework', 'exam')),
  due_at timestamptz not null,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists classes_user_idx on public.classes (user_id);
create index if not exists subjects_user_idx on public.subjects (user_id);
create index if not exists assignments_user_due_idx on public.assignments (user_id, due_at);

alter table public.subjects enable row level security;
alter table public.classes enable row level security;
alter table public.assignments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['subjects', 'classes', 'assignments'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Let signed-in users reach these tables through the Data API.
-- (RLS above still limits each user to their own rows. Signed-out visitors get nothing.)
grant select, insert, update, delete on public.subjects, public.classes, public.assignments to authenticated;

-- Gmail import (same as 002_gmail_import.sql)
alter table public.assignments add column if not exists source_id text;
create unique index if not exists assignments_user_source_idx
  on public.assignments (user_id, source_id);
grant select, insert, update on public.subjects, public.assignments to service_role;
