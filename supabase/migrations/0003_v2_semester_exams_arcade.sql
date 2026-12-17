alter table public.semesters
  add column if not exists exam_session_start date,
  add column if not exists exam_session_end date;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'semesters_exam_session_range_check'
      and conrelid = 'public.semesters'::regclass
  ) then
    alter table public.semesters
      add constraint semesters_exam_session_range_check
      check (
        (exam_session_start is null and exam_session_end is null)
        or (
          exam_session_start is not null
          and exam_session_end is not null
          and exam_session_end >= exam_session_start
        )
      );
  end if;
end $$;

alter table public.subjects
  add column if not exists ects_credits integer,
  add column if not exists bursa_enabled boolean not null default false,
  add column if not exists bursa_target numeric(4,2) not null default 9.00;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subjects_ects_credits_check'
      and conrelid = 'public.subjects'::regclass
  ) then
    alter table public.subjects
      add constraint subjects_ects_credits_check
      check (ects_credits is null or (ects_credits >= 0 and ects_credits <= 60));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subjects_bursa_target_check'
      and conrelid = 'public.subjects'::regclass
  ) then
    alter table public.subjects
      add constraint subjects_bursa_target_check
      check (bursa_target >= 0 and bursa_target <= 10);
  end if;
end $$;

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_type text not null default 'sesiune'
    check (exam_type in ('partial', 'sesiune', 'verificare', 'activitate')),
  weight integer check (weight is null or (weight >= 1 and weight <= 100)),
  min_grade numeric(4,2) check (min_grade is null or (min_grade >= 0 and min_grade <= 10)),
  obtained_grade numeric(4,2) check (obtained_grade is null or (obtained_grade >= 0 and obtained_grade <= 10)),
  exam_at timestamptz not null,
  room_id uuid references public.rooms(id) on delete set null,
  notes text,
  deleted_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists exams_subject_idx on public.exams (subject_id) where deleted_at is null;
create index if not exists exams_date_idx on public.exams (exam_at) where deleted_at is null;

drop trigger if exists exams_updated_at on public.exams;
create trigger exams_updated_at
before update on public.exams
for each row execute function public.set_updated_at();

alter table public.exams enable row level security;

drop policy if exists exams_select on public.exams;
create policy exams_select on public.exams for select to authenticated
  using (public.can_access_subject(subject_id));

drop policy if exists exams_insert on public.exams;
create policy exams_insert on public.exams for insert to authenticated
  with check (public.can_access_subject(subject_id));

drop policy if exists exams_update on public.exams;
create policy exams_update on public.exams for update to authenticated
  using (public.can_access_subject(subject_id))
  with check (public.can_access_subject(subject_id));

grant select, insert, update, delete on table public.exams to authenticated;
grant all privileges on table public.exams to service_role;

insert into public.exams (
  subject_id,
  exam_type,
  weight,
  exam_at,
  room_id,
  notes,
  created_by,
  updated_by,
  created_at,
  updated_at
)
select
  s.id,
  'sesiune',
  100,
  s.exam_at,
  s.exam_room_id,
  s.exam_notes,
  s.created_by,
  s.updated_by,
  s.created_at,
  s.updated_at
from public.subjects s
where s.exam_at is not null
  and not exists (
    select 1
    from public.exams e
    where e.subject_id = s.id
  );

update public.subjects
set exam_at = null,
    exam_room_id = null,
    exam_notes = null
where exam_at is not null;
