-- 0004_multi_group.sql
-- Multi-group ASE platform: groups, role hierarchy (student, editor, sef_de_grupa, sef_de_serie, platform admin),
-- configurable invites, group browser + join requests, series-wide broadcasts, per-group rooms,
-- private per-user exam grades & bursă preferences, and backfill of existing data to CSIE / Seria F / 1025.

-- ============================================================================
-- 1. Core multi-group & per-user tables
-- ============================================================================

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  faculty text not null check (length(trim(faculty)) between 1 and 40),
  series text not null check (length(trim(series)) between 1 and 40),
  group_code text not null check (length(trim(group_code)) between 1 and 30),
  code text not null unique check (length(trim(code)) between 3 and 60),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists groups_identity_unique_idx
  on public.groups (lower(trim(faculty)), lower(trim(series)), lower(trim(group_code)));

create index if not exists groups_faculty_series_idx
  on public.groups (lower(trim(faculty)), lower(trim(series)));

drop trigger if exists groups_updated_at on public.groups;
create trigger groups_updated_at
before update on public.groups
for each row execute function public.set_updated_at();

create table if not exists public.group_memberships (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'student'
    check (role in ('student', 'editor', 'sef_de_grupa', 'sef_de_serie')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists group_memberships_user_idx on public.group_memberships (user_id);

create table if not exists public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  code text not null unique check (length(trim(code)) between 4 and 40),
  max_uses integer check (max_uses is null or max_uses >= 1),
  uses_count integer not null default 0 check (uses_count >= 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists group_invites_group_idx on public.group_invites (group_id, created_at desc);

create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text check (note is null or length(note) <= 300),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists group_join_requests_pending_idx
  on public.group_join_requests (group_id, user_id)
  where status = 'pending';

create index if not exists group_join_requests_group_idx
  on public.group_join_requests (group_id, status, created_at desc);

create table if not exists public.user_exam_grades (
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  obtained_grade numeric(4,2) not null check (obtained_grade >= 0 and obtained_grade <= 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, exam_id)
);

drop trigger if exists user_exam_grades_updated_at on public.user_exam_grades;
create trigger user_exam_grades_updated_at
before update on public.user_exam_grades
for each row execute function public.set_updated_at();

create table if not exists public.user_subject_prefs (
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  bursa_enabled boolean not null default false,
  bursa_target numeric(4,2) not null default 9.00 check (bursa_target >= 0 and bursa_target <= 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);

drop trigger if exists user_subject_prefs_updated_at on public.user_subject_prefs;
create trigger user_subject_prefs_updated_at
before update on public.user_subject_prefs
for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. Alter existing tables for multi-group scoping, default rooms, series sync
-- ============================================================================

alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists active_group_id uuid references public.groups(id) on delete set null;

alter table public.semesters
  add column if not exists group_id uuid references public.groups(id) on delete cascade;

alter table public.rooms
  add column if not exists group_id uuid references public.groups(id) on delete cascade;

alter table public.subjects
  add column if not exists default_room_id uuid references public.rooms(id) on delete set null,
  add column if not exists series_sync_key uuid;

alter table public.subject_components
  add column if not exists default_room_id uuid references public.rooms(id) on delete set null,
  add column if not exists series_sync_key uuid;

alter table public.schedule_slots
  add column if not exists series_sync_key uuid;

alter table public.exams
  add column if not exists series_sync_key uuid;

alter table public.change_log
  add column if not exists group_id uuid references public.groups(id) on delete cascade;

-- ============================================================================
-- 3. Backfill existing data to CSIE / Seria F / 1025 & Admin bootstrap
-- ============================================================================

do $$
declare
  v_admin_email constant text := 'voineadavid26@stud.ase.ro';
  v_default_group_id uuid;
  v_admin_user_id uuid;
begin
  select id into v_default_group_id
  from public.groups
  where lower(trim(faculty)) = 'csie'
    and lower(trim(series)) = 'seria f'
    and lower(trim(group_code)) = '1025'
  limit 1;

  if v_default_group_id is null then
    insert into public.groups (faculty, series, group_code, code)
    values ('CSIE', 'Seria F', '1025', 'CSIE-F-1025')
    returning id into v_default_group_id;
  end if;

  update public.semesters
  set group_id = v_default_group_id
  where group_id is null;

  update public.rooms
  set group_id = v_default_group_id
  where group_id is null;

  update public.change_log
  set group_id = v_default_group_id
  where group_id is null;

  select id into v_admin_user_id
  from auth.users
  where lower(trim(email)) = v_admin_email
  limit 1;

  if v_admin_user_id is not null then
    update public.profiles
    set is_admin = true
    where id = v_admin_user_id;
  end if;

  insert into public.group_memberships (group_id, user_id, role)
  select
    v_default_group_id,
    p.id,
    case when p.id = v_admin_user_id then 'sef_de_serie' else 'student' end
  from public.profiles p
  on conflict (group_id, user_id) do update
    set role = case
      when excluded.user_id = v_admin_user_id then 'sef_de_serie'
      else public.group_memberships.role
    end;

  update public.profiles
  set active_group_id = v_default_group_id
  where active_group_id is null;

  -- Migrate existing shared obtained_grade into private user_exam_grades
  insert into public.user_exam_grades (user_id, exam_id, obtained_grade)
  select
    coalesce(e.updated_by, v_admin_user_id),
    e.id,
    e.obtained_grade
  from public.exams e
  where e.obtained_grade is not null
    and coalesce(e.updated_by, v_admin_user_id) is not null
    and exists (select 1 from auth.users u where u.id = coalesce(e.updated_by, v_admin_user_id))
  on conflict (user_id, exam_id) do nothing;

  -- Migrate existing shared bursă settings into private user_subject_prefs
  insert into public.user_subject_prefs (user_id, subject_id, bursa_enabled, bursa_target)
  select
    coalesce(s.owner_id, s.updated_by, v_admin_user_id),
    s.id,
    s.bursa_enabled,
    s.bursa_target
  from public.subjects s
  where (s.bursa_enabled = true or s.bursa_target <> 9.00)
    and coalesce(s.owner_id, s.updated_by, v_admin_user_id) is not null
    and exists (select 1 from auth.users u where u.id = coalesce(s.owner_id, s.updated_by, v_admin_user_id))
  on conflict (user_id, subject_id) do nothing;
end $$;

alter table public.semesters
  alter column group_id set not null;

alter table public.rooms
  alter column group_id set not null;

-- Update uniqueness constraints to be per-group
alter table public.semesters drop constraint if exists semesters_name_key;
drop index if exists public.semesters_single_active_idx;
create unique index if not exists semesters_group_name_unique_idx
  on public.semesters (group_id, name);
create unique index if not exists semesters_single_active_idx
  on public.semesters (group_id)
  where is_active = true;

alter table public.rooms drop constraint if exists rooms_code_key;
create unique index if not exists rooms_group_code_unique_idx
  on public.rooms (group_id, lower(trim(code)));

create index if not exists change_log_group_created_idx
  on public.change_log (group_id, created_at desc);

create index if not exists subjects_series_sync_idx
  on public.subjects (semester_id, series_sync_key)
  where series_sync_key is not null and deleted_at is null;

create index if not exists components_series_sync_idx
  on public.subject_components (subject_id, series_sync_key)
  where series_sync_key is not null and deleted_at is null;

create index if not exists exams_series_sync_idx
  on public.exams (subject_id, series_sync_key)
  where series_sync_key is not null and deleted_at is null;

-- ============================================================================
-- 4. Auth hook & new user bootstrap (open to all @stud.ase.ro)
-- ============================================================================

create or replace function public.hook_restrict_ase_domain(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_email text;
begin
  user_email := lower(trim(coalesce(event->'user'->>'email', '')));
  if user_email !~ '^[^@\s]+@stud\.ase\.ro$' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'Only @stud.ase.ro email addresses are permitted.'
      )
    );
  end if;
  return '{}'::jsonb;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallback_name text;
  is_bootstrap_admin boolean;
begin
  fallback_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'student'), '@', 1)
  );
  is_bootstrap_admin := lower(trim(coalesce(new.email, ''))) = 'voineadavid26@stud.ase.ro';
  insert into public.profiles (id, display_name, is_admin)
  values (new.id, fallback_name, is_bootstrap_admin)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ============================================================================
-- 5. Role & access helper functions
-- ============================================================================

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.group_role(target_group_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select gm.role
  from public.group_memberships gm
  where gm.group_id = target_group_id
    and gm.user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.group_memberships gm
      where gm.group_id = target_group_id
        and gm.user_id = auth.uid()
    );
$$;

create or replace function public.can_edit_group(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.group_memberships gm
      where gm.group_id = target_group_id
        and gm.user_id = auth.uid()
        and gm.role in ('editor', 'sef_de_grupa', 'sef_de_serie')
    );
$$;

create or replace function public.can_manage_group(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.group_memberships gm
      where gm.group_id = target_group_id
        and gm.user_id = auth.uid()
        and gm.role in ('sef_de_grupa', 'sef_de_serie')
    );
$$;

create or replace function public.can_broadcast_series(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.group_memberships gm
      where gm.group_id = target_group_id
        and gm.user_id = auth.uid()
        and gm.role = 'sef_de_serie'
    );
$$;

create or replace function public.can_access_semester(target_semester_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.semesters sem
    where sem.id = target_semester_id
      and public.is_group_member(sem.group_id)
  );
$$;

create or replace function public.can_edit_semester(target_semester_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.semesters sem
    where sem.id = target_semester_id
      and public.can_edit_group(sem.group_id)
  );
$$;

create or replace function public.can_access_subject(target_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subjects s
    join public.semesters sem on sem.id = s.semester_id
    where s.id = target_subject_id
      and public.is_group_member(sem.group_id)
      and (s.is_personal = false or s.owner_id = auth.uid())
  );
$$;

create or replace function public.can_edit_subject(target_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subjects s
    join public.semesters sem on sem.id = s.semester_id
    where s.id = target_subject_id
      and (
        (s.is_personal = true and s.owner_id = auth.uid() and public.is_group_member(sem.group_id))
        or (s.is_personal = false and public.can_edit_group(sem.group_id))
      )
  );
$$;

create or replace function public.can_access_component(target_component_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subject_components sc
    where sc.id = target_component_id
      and public.can_access_subject(sc.subject_id)
  );
$$;

create or replace function public.can_edit_component(target_component_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subject_components sc
    where sc.id = target_component_id
      and public.can_edit_subject(sc.subject_id)
  );
$$;

create or replace function public.can_access_exam(target_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.exams e
    where e.id = target_exam_id
      and public.can_access_subject(e.subject_id)
  );
$$;

-- ============================================================================
-- 6. Updated wiki audit trigger with group_id
-- ============================================================================

create or replace function public.log_wiki_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_old jsonb;
  v_new jsonb;
  v_is_shared boolean := false;
  v_group_id uuid;
  v_action text;
  v_entity_id uuid;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_row := v_new;
    v_action := 'insert';
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_row := v_old;
    v_action := 'delete';
  else
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_row := v_new;
    if (v_old->>'deleted_at') is null and (v_new->>'deleted_at') is not null then
      v_action := 'soft_delete';
    elsif (v_old->>'deleted_at') is not null and (v_new->>'deleted_at') is null then
      v_action := 'restore';
    else
      v_action := 'update';
    end if;
  end if;

  v_entity_id := (v_row->>'id')::uuid;

  if tg_table_name = 'subjects' then
    v_is_shared := not ((v_row->>'is_personal')::boolean);
    select sem.group_id into v_group_id
    from public.semesters sem
    where sem.id = (v_row->>'semester_id')::uuid;
  elsif tg_table_name in ('subject_components', 'resource_links') then
    select not s.is_personal, sem.group_id into v_is_shared, v_group_id
    from public.subjects s
    join public.semesters sem on sem.id = s.semester_id
    where s.id = (v_row->>'subject_id')::uuid;
  elsif tg_table_name = 'schedule_slots' then
    select not s.is_personal, sem.group_id into v_is_shared, v_group_id
    from public.subject_components sc
    join public.subjects s on s.id = sc.subject_id
    join public.semesters sem on sem.id = s.semester_id
    where sc.id = (v_row->>'component_id')::uuid;
  elsif tg_table_name = 'schedule_exceptions' then
    if (v_row->>'owner_id') is not null then
      return coalesce(new, old);
    end if;
    select not s.is_personal, sem.group_id into v_is_shared, v_group_id
    from public.subject_components sc
    join public.subjects s on s.id = sc.subject_id
    join public.semesters sem on sem.id = s.semester_id
    where sc.id = (v_row->>'component_id')::uuid;
  end if;

  if coalesce(v_is_shared, false) then
    insert into public.change_log (group_id, entity_type, entity_id, action, before_json, after_json, actor_id)
    values (v_group_id, tg_table_name, v_entity_id, v_action, v_old, v_new, auth.uid());
  end if;

  return coalesce(new, old);
end;
$$;

-- ============================================================================
-- 7. Row Level Security policies
-- ============================================================================

alter table public.groups enable row level security;
alter table public.group_memberships enable row level security;
alter table public.group_invites enable row level security;
alter table public.group_join_requests enable row level security;
alter table public.user_exam_grades enable row level security;
alter table public.user_subject_prefs enable row level security;

-- groups
drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups for select to authenticated
  using (public.is_group_member(id));

drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (public.can_manage_group(id))
  with check (public.can_manage_group(id));

-- group_memberships
drop policy if exists group_memberships_select on public.group_memberships;
create policy group_memberships_select on public.group_memberships for select to authenticated
  using (user_id = auth.uid() or public.is_group_member(group_id));

-- group_invites
drop policy if exists group_invites_select on public.group_invites;
create policy group_invites_select on public.group_invites for select to authenticated
  using (public.can_manage_group(group_id));

-- group_join_requests
drop policy if exists group_join_requests_select on public.group_join_requests;
create policy group_join_requests_select on public.group_join_requests for select to authenticated
  using (user_id = auth.uid() or public.can_manage_group(group_id));

-- profiles (prevent non-admin self-escalation of is_admin)
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid())
  );

-- semesters
drop policy if exists semesters_select on public.semesters;
create policy semesters_select on public.semesters for select to authenticated
  using (public.is_group_member(group_id));
drop policy if exists semesters_insert on public.semesters;
create policy semesters_insert on public.semesters for insert to authenticated
  with check (public.can_edit_group(group_id));
drop policy if exists semesters_update on public.semesters;
create policy semesters_update on public.semesters for update to authenticated
  using (public.can_edit_group(group_id))
  with check (public.can_edit_group(group_id));

-- semester_breaks
drop policy if exists semester_breaks_select on public.semester_breaks;
create policy semester_breaks_select on public.semester_breaks for select to authenticated
  using (public.can_access_semester(semester_id));
drop policy if exists semester_breaks_insert on public.semester_breaks;
create policy semester_breaks_insert on public.semester_breaks for insert to authenticated
  with check (public.can_edit_semester(semester_id));
drop policy if exists semester_breaks_delete on public.semester_breaks;
create policy semester_breaks_delete on public.semester_breaks for delete to authenticated
  using (public.can_edit_semester(semester_id));

-- rooms (per-group)
drop policy if exists rooms_select on public.rooms;
create policy rooms_select on public.rooms for select to authenticated
  using (public.is_group_member(group_id));
drop policy if exists rooms_insert on public.rooms;
create policy rooms_insert on public.rooms for insert to authenticated
  with check (public.can_edit_group(group_id));
drop policy if exists rooms_update on public.rooms;
create policy rooms_update on public.rooms for update to authenticated
  using (public.can_edit_group(group_id))
  with check (public.can_edit_group(group_id));

-- subjects
drop policy if exists subjects_select on public.subjects;
create policy subjects_select on public.subjects for select to authenticated
  using (
    public.can_access_semester(semester_id)
    and (is_personal = false or owner_id = auth.uid())
  );
drop policy if exists subjects_insert on public.subjects;
create policy subjects_insert on public.subjects for insert to authenticated
  with check (
    (is_personal = true and owner_id = auth.uid() and public.can_access_semester(semester_id))
    or (is_personal = false and owner_id is null and public.can_edit_semester(semester_id))
  );
drop policy if exists subjects_update on public.subjects;
create policy subjects_update on public.subjects for update to authenticated
  using (
    (is_personal = true and owner_id = auth.uid() and public.can_access_semester(semester_id))
    or (is_personal = false and owner_id is null and public.can_edit_semester(semester_id))
  )
  with check (
    (is_personal = true and owner_id = auth.uid() and public.can_access_semester(semester_id))
    or (is_personal = false and owner_id is null and public.can_edit_semester(semester_id))
  );

-- subject_components
drop policy if exists subject_components_select on public.subject_components;
create policy subject_components_select on public.subject_components for select to authenticated
  using (public.can_access_subject(subject_id));
drop policy if exists subject_components_insert on public.subject_components;
create policy subject_components_insert on public.subject_components for insert to authenticated
  with check (public.can_edit_subject(subject_id));
drop policy if exists subject_components_update on public.subject_components;
create policy subject_components_update on public.subject_components for update to authenticated
  using (public.can_edit_subject(subject_id))
  with check (public.can_edit_subject(subject_id));

-- schedule_slots
drop policy if exists schedule_slots_select on public.schedule_slots;
create policy schedule_slots_select on public.schedule_slots for select to authenticated
  using (public.can_access_component(component_id));
drop policy if exists schedule_slots_insert on public.schedule_slots;
create policy schedule_slots_insert on public.schedule_slots for insert to authenticated
  with check (public.can_edit_component(component_id));
drop policy if exists schedule_slots_update on public.schedule_slots;
create policy schedule_slots_update on public.schedule_slots for update to authenticated
  using (public.can_edit_component(component_id))
  with check (public.can_edit_component(component_id));

-- schedule_exceptions (personal allowed for any member; group-wide requires editor+)
drop policy if exists schedule_exceptions_select on public.schedule_exceptions;
create policy schedule_exceptions_select on public.schedule_exceptions for select to authenticated
  using (public.can_access_component(component_id) and (owner_id is null or owner_id = auth.uid()));
drop policy if exists schedule_exceptions_insert on public.schedule_exceptions;
create policy schedule_exceptions_insert on public.schedule_exceptions for insert to authenticated
  with check (
    (owner_id = auth.uid() and public.can_access_component(component_id))
    or (owner_id is null and public.can_edit_component(component_id))
  );
drop policy if exists schedule_exceptions_update on public.schedule_exceptions;
create policy schedule_exceptions_update on public.schedule_exceptions for update to authenticated
  using (
    (owner_id = auth.uid() and public.can_access_component(component_id))
    or (owner_id is null and public.can_edit_component(component_id))
  )
  with check (
    (owner_id = auth.uid() and public.can_access_component(component_id))
    or (owner_id is null and public.can_edit_component(component_id))
  );

-- exams (shared metadata editable by editor+; private grades live in user_exam_grades)
drop policy if exists exams_select on public.exams;
create policy exams_select on public.exams for select to authenticated
  using (public.can_access_subject(subject_id));
drop policy if exists exams_insert on public.exams;
create policy exams_insert on public.exams for insert to authenticated
  with check (public.can_edit_subject(subject_id));
drop policy if exists exams_update on public.exams;
create policy exams_update on public.exams for update to authenticated
  using (public.can_edit_subject(subject_id))
  with check (public.can_edit_subject(subject_id));

-- resource_links (wiki-style: any group member can contribute!)
drop policy if exists resource_links_select on public.resource_links;
create policy resource_links_select on public.resource_links for select to authenticated
  using (public.can_access_subject(subject_id));
drop policy if exists resource_links_insert on public.resource_links;
create policy resource_links_insert on public.resource_links for insert to authenticated
  with check (public.can_access_subject(subject_id));
drop policy if exists resource_links_update on public.resource_links;
create policy resource_links_update on public.resource_links for update to authenticated
  using (public.can_access_subject(subject_id))
  with check (public.can_access_subject(subject_id));

-- change_log (scoped to member groups)
drop policy if exists change_log_select on public.change_log;
create policy change_log_select on public.change_log for select to authenticated
  using (group_id is not null and public.is_group_member(group_id));

-- user_exam_grades (private per user)
drop policy if exists user_exam_grades_all on public.user_exam_grades;
create policy user_exam_grades_all on public.user_exam_grades for all to authenticated
  using (user_id = auth.uid() and public.can_access_exam(exam_id))
  with check (user_id = auth.uid() and public.can_access_exam(exam_id));

-- user_subject_prefs (private per user)
drop policy if exists user_subject_prefs_all on public.user_subject_prefs;
create policy user_subject_prefs_all on public.user_subject_prefs for all to authenticated
  using (user_id = auth.uid() and public.can_access_subject(subject_id))
  with check (user_id = auth.uid() and public.can_access_subject(subject_id));

-- ============================================================================
-- 8. Security Definer RPCs (onboarding, invites, browser, roles, broadcasts)
-- ============================================================================

create or replace function public.make_group_slug(p_faculty text, p_series text, p_group_code text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_fac text;
  v_ser text;
  v_grp text;
begin
  v_fac := upper(regexp_replace(trim(p_faculty), '[^A-Za-z0-9]+', '', 'g'));
  v_ser := upper(regexp_replace(regexp_replace(trim(p_series), '(?i)^seria\s*', ''), '[^A-Za-z0-9]+', '', 'g'));
  v_grp := upper(regexp_replace(regexp_replace(trim(p_group_code), '(?i)^grupa\s*', ''), '[^A-Za-z0-9]+', '', 'g'));
  return left(concat_ws('-', nullif(v_fac, ''), nullif(v_ser, ''), nullif(v_grp, '')), 50);
end;
$$;

create or replace function public.create_group(
  p_faculty text,
  p_series text,
  p_group_code text
)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_faculty text := trim(coalesce(p_faculty, ''));
  v_series text := trim(coalesce(p_series, ''));
  v_group_code text := trim(coalesce(p_group_code, ''));
  v_slug text;
  v_suffix text;
  v_group public.groups;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if length(v_faculty) < 1 or length(v_faculty) > 40 then
    raise exception 'Faculty must be between 1 and 40 characters.';
  end if;
  if length(v_series) < 1 or length(v_series) > 40 then
    raise exception 'Series must be between 1 and 40 characters.';
  end if;
  if length(v_group_code) < 1 or length(v_group_code) > 30 then
    raise exception 'Group code must be between 1 and 30 characters.';
  end if;

  if exists (
    select 1 from public.groups g
    where lower(trim(g.faculty)) = lower(v_faculty)
      and lower(trim(g.series)) = lower(v_series)
      and lower(trim(g.group_code)) = lower(v_group_code)
  ) then
    raise exception 'This group already exists. Search the directory to request access or ask your Șef de grupă for an invite code.';
  end if;

  v_slug := public.make_group_slug(v_faculty, v_series, v_group_code);
  if length(v_slug) < 3 or exists (select 1 from public.groups where code = v_slug) then
    v_suffix := upper(substring(encode(extensions.gen_random_bytes(3), 'hex') from 1 for 4));
    v_slug := left(coalesce(nullif(v_slug, ''), 'ASE') || '-' || v_suffix, 60);
  end if;

  insert into public.groups (faculty, series, group_code, code, created_by)
  values (v_faculty, v_series, v_group_code, v_slug, v_uid)
  returning * into v_group;

  insert into public.group_memberships (group_id, user_id, role)
  values (v_group.id, v_uid, 'sef_de_grupa')
  on conflict (group_id, user_id) do nothing;

  update public.profiles
  set active_group_id = v_group.id
  where id = v_uid;

  return v_group;
end;
$$;

create or replace function public.create_group_invite(
  p_group_id uuid,
  p_max_uses integer default null,
  p_expires_in_hours integer default null
)
returns public.group_invites
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_group public.groups;
  v_code text;
  v_expires timestamptz := null;
  v_invite public.group_invites;
  v_attempts integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if not public.can_manage_group(p_group_id) then
    raise exception 'Only Șef de grupă, Șef de serie, or Admin can create invite codes.';
  end if;
  if p_max_uses is not null and p_max_uses < 1 then
    raise exception 'Max uses must be at least 1 or left unlimited.';
  end if;
  if p_expires_in_hours is not null then
    if p_expires_in_hours < 1 or p_expires_in_hours > 8760 then
      raise exception 'Expiry must be between 1 hour and 1 year.';
    end if;
    v_expires := now() + make_interval(hours => p_expires_in_hours);
  end if;

  select * into v_group from public.groups where id = p_group_id;
  if not found then
    raise exception 'Group not found.';
  end if;

  loop
    v_attempts := v_attempts + 1;
    v_code := upper(
      left(regexp_replace(v_group.group_code, '[^A-Za-z0-9]', '', 'g'), 8)
      || '-'
      || substring(encode(extensions.gen_random_bytes(4), 'hex') from 1 for 6)
    );
    exit when not exists (select 1 from public.group_invites where code = v_code) or v_attempts > 10;
  end loop;

  insert into public.group_invites (group_id, code, max_uses, expires_at, created_by)
  values (p_group_id, v_code, p_max_uses, v_expires, v_uid)
  returning * into v_invite;

  return v_invite;
end;
$$;

create or replace function public.revoke_group_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group_id uuid;
begin
  select group_id into v_group_id from public.group_invites where id = p_invite_id;
  if v_group_id is null then
    raise exception 'Invite not found.';
  end if;
  if not public.can_manage_group(v_group_id) then
    raise exception 'Only Șef de grupă, Șef de serie, or Admin can revoke invites.';
  end if;
  update public.group_invites
  set revoked_at = now()
  where id = p_invite_id and revoked_at is null;
end;
$$;

create or replace function public.join_group_by_invite(p_code text)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := upper(trim(coalesce(p_code, '')));
  v_invite public.group_invites;
  v_group public.groups;
  v_already boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if length(v_clean) < 4 then
    raise exception 'Enter a valid invite code.';
  end if;

  select * into v_invite
  from public.group_invites
  where upper(code) = v_clean
  for update;

  if not found then
    raise exception 'Invite code not found. Double-check with your Șef de grupă.';
  end if;
  if v_invite.revoked_at is not null then
    raise exception 'This invite code has been revoked.';
  end if;
  if v_invite.expires_at is not null and v_invite.expires_at < now() then
    raise exception 'This invite code has expired.';
  end if;

  select exists (
    select 1 from public.group_memberships
    where group_id = v_invite.group_id and user_id = v_uid
  ) into v_already;

  if not v_already then
    if v_invite.max_uses is not null and v_invite.uses_count >= v_invite.max_uses then
      raise exception 'This invite code has reached its maximum number of uses.';
    end if;

    insert into public.group_memberships (group_id, user_id, role)
    values (v_invite.group_id, v_uid, 'student')
    on conflict (group_id, user_id) do nothing;

    update public.group_invites
    set uses_count = uses_count + 1
    where id = v_invite.id;

    update public.group_join_requests
    set status = 'approved', reviewed_at = now()
    where group_id = v_invite.group_id and user_id = v_uid and status = 'pending';
  end if;

  update public.profiles
  set active_group_id = v_invite.group_id
  where id = v_uid;

  select * into v_group from public.groups where id = v_invite.group_id;
  return v_group;
end;
$$;

create or replace function public.browse_groups(p_query text default null)
returns table (
  id uuid,
  faculty text,
  series text,
  group_code text,
  code text,
  member_count bigint,
  my_role text,
  my_request_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  with needle as (
    select lower(trim(coalesce(p_query, ''))) as q
  )
  select
    g.id,
    g.faculty,
    g.series,
    g.group_code,
    g.code,
    (select count(*) from public.group_memberships gm where gm.group_id = g.id) as member_count,
    (select gm.role from public.group_memberships gm where gm.group_id = g.id and gm.user_id = auth.uid() limit 1) as my_role,
    (
      select gjr.status
      from public.group_join_requests gjr
      where gjr.group_id = g.id and gjr.user_id = auth.uid()
      order by gjr.created_at desc
      limit 1
    ) as my_request_status
  from public.groups g, needle
  where needle.q = ''
    or lower(g.faculty) like '%' || needle.q || '%'
    or lower(g.series) like '%' || needle.q || '%'
    or lower(g.group_code) like '%' || needle.q || '%'
    or lower(g.code) like '%' || needle.q || '%'
  order by lower(g.faculty), lower(g.series), lower(g.group_code)
  limit 100;
$$;

create or replace function public.request_join_group(p_group_id uuid, p_note text default null)
returns public.group_join_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.group_join_requests;
  v_created public.group_join_requests;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if not exists (select 1 from public.groups where id = p_group_id) then
    raise exception 'Group not found.';
  end if;
  if exists (select 1 from public.group_memberships where group_id = p_group_id and user_id = v_uid) then
    raise exception 'You are already a member of this group.';
  end if;

  select * into v_existing
  from public.group_join_requests
  where group_id = p_group_id and user_id = v_uid and status = 'pending'
  limit 1;

  if found then
    return v_existing;
  end if;

  insert into public.group_join_requests (group_id, user_id, note)
  values (p_group_id, v_uid, nullif(trim(coalesce(p_note, '')), ''))
  returning * into v_created;

  return v_created;
end;
$$;

create or replace function public.review_join_request(p_request_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.group_join_requests;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  select * into v_req from public.group_join_requests where id = p_request_id for update;
  if not found then
    raise exception 'Join request not found.';
  end if;
  if not public.can_manage_group(v_req.group_id) then
    raise exception 'Only Șef de grupă, Șef de serie, or Admin can review join requests.';
  end if;
  if v_req.status <> 'pending' then
    return;
  end if;

  update public.group_join_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      reviewed_by = v_uid,
      reviewed_at = now()
  where id = p_request_id;

  if p_approve then
    insert into public.group_memberships (group_id, user_id, role)
    values (v_req.group_id, v_req.user_id, 'student')
    on conflict (group_id, user_id) do nothing;

    update public.profiles
    set active_group_id = coalesce(active_group_id, v_req.group_id)
    where id = v_req.user_id;
  end if;
end;
$$;

create or replace function public.list_group_members(p_group_id uuid)
returns table (
  user_id uuid,
  display_name text,
  email text,
  role text,
  is_admin boolean,
  joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'Access denied.';
  end if;
  return query
  select
    gm.user_id,
    p.display_name,
    coalesce(u.email, '')::text as email,
    gm.role,
    p.is_admin,
    gm.joined_at
  from public.group_memberships gm
  join public.profiles p on p.id = gm.user_id
  left join auth.users u on u.id = gm.user_id
  where gm.group_id = p_group_id
  order by
    case gm.role
      when 'sef_de_serie' then 0
      when 'sef_de_grupa' then 1
      when 'editor' then 2
      else 3
    end,
    lower(p.display_name);
end;
$$;

create or replace function public.list_group_join_requests(p_group_id uuid)
returns table (
  id uuid,
  group_id uuid,
  user_id uuid,
  display_name text,
  email text,
  note text,
  status text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_group(p_group_id) then
    raise exception 'Access denied.';
  end if;
  return query
  select
    gjr.id,
    gjr.group_id,
    gjr.user_id,
    p.display_name,
    coalesce(u.email, '')::text as email,
    gjr.note,
    gjr.status,
    gjr.created_at
  from public.group_join_requests gjr
  join public.profiles p on p.id = gjr.user_id
  left join auth.users u on u.id = gjr.user_id
  where gjr.group_id = p_group_id
    and gjr.status = 'pending'
  order by gjr.created_at asc;
end;
$$;

create or replace function public.set_member_role(
  p_group_id uuid,
  p_target_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := public.is_platform_admin();
  v_actor_role text := public.group_role(p_group_id);
  v_target_role text;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if p_role not in ('student', 'editor', 'sef_de_grupa', 'sef_de_serie') then
    raise exception 'Invalid role.';
  end if;

  select role into v_target_role
  from public.group_memberships
  where group_id = p_group_id and user_id = p_target_user_id;

  if v_target_role is null then
    raise exception 'Member not found in this group.';
  end if;

  if not v_is_admin then
    if v_actor_role not in ('sef_de_grupa', 'sef_de_serie') then
      raise exception 'Only Șef de grupă, Șef de serie, or Admin can change roles.';
    end if;
    if p_role not in ('student', 'editor') or v_target_role not in ('student', 'editor') then
      raise exception 'Only Platform Admin can assign or modify Șef de grupă / Șef de serie roles.';
    end if;
  end if;

  update public.group_memberships
  set role = p_role
  where group_id = p_group_id and user_id = p_target_user_id;
end;
$$;

create or replace function public.remove_group_member(
  p_group_id uuid,
  p_target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := public.is_platform_admin();
  v_actor_role text := public.group_role(p_group_id);
  v_target_role text;
  v_fallback_group uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select role into v_target_role
  from public.group_memberships
  where group_id = p_group_id and user_id = p_target_user_id;

  if v_target_role is null then
    return;
  end if;

  if p_target_user_id <> v_uid then
    if not v_is_admin then
      if v_actor_role not in ('sef_de_grupa', 'sef_de_serie') then
        raise exception 'Permission denied.';
      end if;
      if v_target_role in ('sef_de_grupa', 'sef_de_serie') then
        raise exception 'Only Platform Admin can remove a Șef de grupă or Șef de serie.';
      end if;
    end if;
  end if;

  delete from public.group_memberships
  where group_id = p_group_id and user_id = p_target_user_id;

  select gm.group_id into v_fallback_group
  from public.group_memberships gm
  where gm.user_id = p_target_user_id
  order by gm.joined_at asc
  limit 1;

  update public.profiles
  set active_group_id = v_fallback_group
  where id = p_target_user_id and active_group_id = p_group_id;
end;
$$;

create or replace function public.switch_active_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if not exists (select 1 from public.groups where id = p_group_id) then
    raise exception 'Group not found.';
  end if;
  if not public.is_group_member(p_group_id) then
    raise exception 'You are not a member of this group.';
  end if;

  update public.profiles
  set active_group_id = p_group_id
  where id = v_uid;
end;
$$;

-- Series-wide exam broadcast (Șef de serie / Admin)
create or replace function public.broadcast_series_exam(p_source_exam_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_exam public.exams;
  v_subject public.subjects;
  v_semester public.semesters;
  v_group public.groups;
  v_source_room public.rooms;
  v_sync_subject uuid;
  v_sync_exam uuid;
  v_target record;
  v_target_subject_id uuid;
  v_target_room_id uuid;
  v_target_exam_id uuid;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_exam from public.exams where id = p_source_exam_id and deleted_at is null;
  if not found then
    raise exception 'Exam not found.';
  end if;

  select * into v_subject from public.subjects where id = v_exam.subject_id and deleted_at is null;
  if not found or v_subject.is_personal then
    raise exception 'Only shared subjects can be broadcast to the series.';
  end if;

  select * into v_semester from public.semesters where id = v_subject.semester_id;
  select * into v_group from public.groups where id = v_semester.group_id;

  if not public.can_broadcast_series(v_group.id) then
    raise exception 'Only Șef de serie or Platform Admin can broadcast series-wide exams.';
  end if;

  v_sync_subject := coalesce(v_subject.series_sync_key, gen_random_uuid());
  v_sync_exam := coalesce(v_exam.series_sync_key, gen_random_uuid());

  if v_subject.series_sync_key is null then
    update public.subjects set series_sync_key = v_sync_subject where id = v_subject.id;
  end if;
  if v_exam.series_sync_key is null then
    update public.exams set series_sync_key = v_sync_exam where id = v_exam.id;
  end if;

  if v_exam.room_id is not null then
    select * into v_source_room from public.rooms where id = v_exam.room_id;
  end if;

  for v_target in
    select g.id as group_id, sem.id as semester_id
    from public.groups g
    join public.semesters sem on sem.group_id = g.id and sem.is_active = true
    where lower(trim(g.faculty)) = lower(trim(v_group.faculty))
      and lower(trim(g.series)) = lower(trim(v_group.series))
      and g.id <> v_group.id
  loop
    -- Match or create subject in target group
    select s.id into v_target_subject_id
    from public.subjects s
    where s.semester_id = v_target.semester_id
      and s.is_personal = false
      and s.deleted_at is null
      and (s.series_sync_key = v_sync_subject or lower(trim(s.name)) = lower(trim(v_subject.name)))
    limit 1;

    if v_target_subject_id is null then
      insert into public.subjects (
        semester_id, owner_id, is_personal, name, short_name, professor_name, professor_email,
        ects_credits, color, series_sync_key, created_by, updated_by
      ) values (
        v_target.semester_id, null, false, v_subject.name, v_subject.short_name, v_subject.professor_name,
        v_subject.professor_email, v_subject.ects_credits, v_subject.color, v_sync_subject, v_uid, v_uid
      )
      returning id into v_target_subject_id;
    else
      update public.subjects
      set series_sync_key = v_sync_subject, updated_by = v_uid
      where id = v_target_subject_id and series_sync_key is null;
    end if;

    -- Match or create room in target group
    v_target_room_id := null;
    if v_source_room.id is not null then
      select r.id into v_target_room_id
      from public.rooms r
      where r.group_id = v_target.group_id and lower(trim(r.code)) = lower(trim(v_source_room.code))
      limit 1;
      if v_target_room_id is null then
        insert into public.rooms (group_id, code, building, floor, address, notes, updated_by)
        values (v_target.group_id, v_source_room.code, v_source_room.building, v_source_room.floor, v_source_room.address, v_source_room.notes, v_uid)
        returning id into v_target_room_id;
      end if;
    end if;

    -- Upsert exam by series_sync_key
    select e.id into v_target_exam_id
    from public.exams e
    where e.subject_id = v_target_subject_id
      and e.series_sync_key = v_sync_exam
      and e.deleted_at is null
    limit 1;

    if v_target_exam_id is null then
      insert into public.exams (
        subject_id, exam_type, weight, min_grade, exam_at, room_id, notes, series_sync_key, created_by, updated_by
      ) values (
        v_target_subject_id, v_exam.exam_type, v_exam.weight, v_exam.min_grade, v_exam.exam_at,
        v_target_room_id, v_exam.notes, v_sync_exam, v_uid, v_uid
      );
    else
      update public.exams
      set exam_type = v_exam.exam_type,
          weight = v_exam.weight,
          min_grade = v_exam.min_grade,
          exam_at = v_exam.exam_at,
          room_id = v_target_room_id,
          notes = v_exam.notes,
          updated_by = v_uid
      where id = v_target_exam_id;
    end if;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- Series-wide lecture broadcast (Șef de serie / Admin)
create or replace function public.broadcast_series_lecture(p_source_component_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_comp public.subject_components;
  v_subject public.subjects;
  v_semester public.semesters;
  v_group public.groups;
  v_sync_subject uuid;
  v_sync_comp uuid;
  v_slot record;
  v_sync_slot uuid;
  v_source_room public.rooms;
  v_target record;
  v_target_subject_id uuid;
  v_target_comp_id uuid;
  v_target_room_id uuid;
  v_target_slot_id uuid;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_comp from public.subject_components where id = p_source_component_id and deleted_at is null;
  if not found then
    raise exception 'Component not found.';
  end if;

  select * into v_subject from public.subjects where id = v_comp.subject_id and deleted_at is null;
  if not found or v_subject.is_personal then
    raise exception 'Only shared subjects can be broadcast to the series.';
  end if;

  select * into v_semester from public.semesters where id = v_subject.semester_id;
  select * into v_group from public.groups where id = v_semester.group_id;

  if not public.can_broadcast_series(v_group.id) then
    raise exception 'Only Șef de serie or Platform Admin can broadcast series-wide lectures.';
  end if;

  v_sync_subject := coalesce(v_subject.series_sync_key, gen_random_uuid());
  v_sync_comp := coalesce(v_comp.series_sync_key, gen_random_uuid());

  if v_subject.series_sync_key is null then
    update public.subjects set series_sync_key = v_sync_subject where id = v_subject.id;
  end if;
  if v_comp.series_sync_key is null then
    update public.subject_components set series_sync_key = v_sync_comp where id = v_comp.id;
  end if;

  for v_target in
    select g.id as group_id, sem.id as semester_id
    from public.groups g
    join public.semesters sem on sem.group_id = g.id and sem.is_active = true
    where lower(trim(g.faculty)) = lower(trim(v_group.faculty))
      and lower(trim(g.series)) = lower(trim(v_group.series))
      and g.id <> v_group.id
  loop
    select s.id into v_target_subject_id
    from public.subjects s
    where s.semester_id = v_target.semester_id
      and s.is_personal = false
      and s.deleted_at is null
      and (s.series_sync_key = v_sync_subject or lower(trim(s.name)) = lower(trim(v_subject.name)))
    limit 1;

    if v_target_subject_id is null then
      insert into public.subjects (
        semester_id, owner_id, is_personal, name, short_name, professor_name, professor_email,
        ects_credits, color, series_sync_key, created_by, updated_by
      ) values (
        v_target.semester_id, null, false, v_subject.name, v_subject.short_name, v_subject.professor_name,
        v_subject.professor_email, v_subject.ects_credits, v_subject.color, v_sync_subject, v_uid, v_uid
      )
      returning id into v_target_subject_id;
    else
      update public.subjects
      set series_sync_key = v_sync_subject, updated_by = v_uid
      where id = v_target_subject_id and series_sync_key is null;
    end if;

    -- Match or create component in target group
    select sc.id into v_target_comp_id
    from public.subject_components sc
    where sc.subject_id = v_target_subject_id
      and sc.deleted_at is null
      and (sc.series_sync_key = v_sync_comp or (sc.kind = v_comp.kind and coalesce(lower(trim(sc.label)), '') = coalesce(lower(trim(v_comp.label)), '')))
    limit 1;

    if v_target_comp_id is null then
      insert into public.subject_components (
        subject_id, kind, label, required_count, total_possible, bonus_threshold, bonus_note, series_sync_key, updated_by
      ) values (
        v_target_subject_id, v_comp.kind, v_comp.label, v_comp.required_count, v_comp.total_possible,
        v_comp.bonus_threshold, v_comp.bonus_note, v_sync_comp, v_uid
      )
      returning id into v_target_comp_id;
    else
      update public.subject_components
      set label = v_comp.label,
          required_count = v_comp.required_count,
          total_possible = v_comp.total_possible,
          bonus_threshold = v_comp.bonus_threshold,
          bonus_note = v_comp.bonus_note,
          series_sync_key = v_sync_comp,
          updated_by = v_uid
      where id = v_target_comp_id;
    end if;

    -- Sync active slots for this component
    for v_slot in
      select * from public.schedule_slots
      where component_id = v_comp.id and deleted_at is null
    loop
      v_sync_slot := coalesce(v_slot.series_sync_key, gen_random_uuid());
      if v_slot.series_sync_key is null then
        update public.schedule_slots set series_sync_key = v_sync_slot where id = v_slot.id;
      end if;

      v_target_room_id := null;
      if v_slot.room_id is not null then
        select * into v_source_room from public.rooms where id = v_slot.room_id;
        if found then
          select r.id into v_target_room_id
          from public.rooms r
          where r.group_id = v_target.group_id and lower(trim(r.code)) = lower(trim(v_source_room.code))
          limit 1;
          if v_target_room_id is null then
            insert into public.rooms (group_id, code, building, floor, address, notes, updated_by)
            values (v_target.group_id, v_source_room.code, v_source_room.building, v_source_room.floor, v_source_room.address, v_source_room.notes, v_uid)
            returning id into v_target_room_id;
          end if;
        end if;
      end if;

      select sl.id into v_target_slot_id
      from public.schedule_slots sl
      where sl.component_id = v_target_comp_id
        and sl.series_sync_key = v_sync_slot
        and sl.deleted_at is null
      limit 1;

      if v_target_slot_id is null then
        insert into public.schedule_slots (
          component_id, day_of_week, start_time, end_time, room_id, room_label_fallback,
          parity, valid_from, valid_until, series_sync_key, updated_by
        ) values (
          v_target_comp_id, v_slot.day_of_week, v_slot.start_time, v_slot.end_time, v_target_room_id,
          v_slot.room_label_fallback, v_slot.parity, v_slot.valid_from, v_slot.valid_until, v_sync_slot, v_uid
        );
      else
        update public.schedule_slots
        set day_of_week = v_slot.day_of_week,
            start_time = v_slot.start_time,
            end_time = v_slot.end_time,
            room_id = v_target_room_id,
            room_label_fallback = v_slot.room_label_fallback,
            parity = v_slot.parity,
            valid_from = v_slot.valid_from,
            valid_until = v_slot.valid_until,
            updated_by = v_uid
        where id = v_target_slot_id;
      end if;
    end loop;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ============================================================================
-- 9. Grants
-- ============================================================================

grant select, insert, update, delete on table
  public.groups,
  public.group_memberships,
  public.group_invites,
  public.group_join_requests,
  public.user_exam_grades,
  public.user_subject_prefs
to authenticated;

grant all privileges on table
  public.groups,
  public.group_memberships,
  public.group_invites,
  public.group_join_requests,
  public.user_exam_grades,
  public.user_subject_prefs
to service_role;

grant execute on function
  public.is_platform_admin(),
  public.group_role(uuid),
  public.is_group_member(uuid),
  public.can_edit_group(uuid),
  public.can_manage_group(uuid),
  public.can_broadcast_series(uuid),
  public.can_access_semester(uuid),
  public.can_edit_semester(uuid),
  public.can_access_subject(uuid),
  public.can_edit_subject(uuid),
  public.can_access_component(uuid),
  public.can_edit_component(uuid),
  public.can_access_exam(uuid),
  public.create_group(text, text, text),
  public.create_group_invite(uuid, integer, integer),
  public.revoke_group_invite(uuid),
  public.join_group_by_invite(text),
  public.browse_groups(text),
  public.request_join_group(uuid, text),
  public.review_join_request(uuid, boolean),
  public.list_group_members(uuid),
  public.list_group_join_requests(uuid),
  public.set_member_role(uuid, uuid, text),
  public.remove_group_member(uuid, uuid),
  public.switch_active_group(uuid),
  public.broadcast_series_exam(uuid),
  public.broadcast_series_lecture(uuid)
to authenticated;
