create extension if not exists pgcrypto with schema extensions;

create table public.allowed_emails (
  email text primary key check (email = lower(trim(email))),
  label text,
  added_at timestamptz not null default now()
);

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_date date not null,
  end_date date not null,
  first_week_parity text not null check (first_week_parity in ('odd', 'even')) default 'odd',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);

create unique index semesters_single_active_idx on public.semesters (is_active) where is_active = true;

create table public.semester_breaks (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete cascade,
  label text not null,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  building text,
  floor text,
  address text,
  notes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  is_personal boolean not null default false,
  name text not null,
  short_name text,
  professor_name text,
  professor_email text,
  exam_at timestamptz,
  exam_room_id uuid references public.rooms(id) on delete set null,
  exam_notes text,
  color text not null default '#7f6ea6',
  deleted_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (is_personal = false and owner_id is null)
    or (is_personal = true and owner_id is not null)
  )
);

create index subjects_shared_idx on public.subjects (semester_id) where is_personal = false and deleted_at is null;
create index subjects_owner_idx on public.subjects (owner_id) where is_personal = true and deleted_at is null;

create table public.subject_components (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  kind text not null check (kind in ('lecture', 'seminar', 'lab', 'sport', 'other')),
  label text,
  required_count integer not null default 0 check (required_count >= 0),
  total_possible integer not null default 14 check (total_possible >= 0),
  bonus_threshold integer check (bonus_threshold is null or bonus_threshold >= 0),
  bonus_note text,
  deleted_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index subject_components_subject_idx on public.subject_components (subject_id) where deleted_at is null;

create table public.schedule_slots (
  id uuid primary key default gen_random_uuid(),
  component_id uuid not null references public.subject_components(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time time not null,
  end_time time not null,
  room_id uuid references public.rooms(id) on delete set null,
  room_label_fallback text,
  parity text not null check (parity in ('all', 'odd', 'even')) default 'all',
  valid_from date,
  valid_until date,
  deleted_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  check (valid_until is null or valid_from is null or valid_until >= valid_from)
);

create index schedule_slots_component_idx on public.schedule_slots (component_id) where deleted_at is null;

create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid references public.schedule_slots(id) on delete cascade,
  component_id uuid not null references public.subject_components(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  target_date date not null,
  exception_type text not null check (exception_type in ('room_change', 'moved', 'cancelled', 'makeup')),
  new_date date,
  new_start_time time,
  new_end_time time,
  new_room_id uuid references public.rooms(id) on delete set null,
  new_room_label_fallback text,
  reason text,
  deleted_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (exception_type = 'makeup' or slot_id is not null),
  check (new_end_time is null or new_start_time is null or new_end_time > new_start_time)
);

create index schedule_exceptions_component_date_idx on public.schedule_exceptions (component_id, target_date) where deleted_at is null;
create index schedule_exceptions_slot_date_idx on public.schedule_exceptions (slot_id, target_date) where deleted_at is null;

create table public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  component_id uuid not null references public.subject_components(id) on delete cascade,
  slot_id uuid references public.schedule_slots(id) on delete set null,
  exception_id uuid references public.schedule_exceptions(id) on delete set null,
  session_date date not null,
  status text not null check (status in ('present', 'absent', 'no_sheet', 'manual')),
  delta smallint not null default 1 check (delta in (-1, 0, 1)),
  source_type text not null check (source_type in ('regular', 'guest_group', 'makeup', 'manual_adjust')) default 'regular',
  guest_group_code text,
  proof_path text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index attendance_logs_user_comp_date_idx on public.attendance_logs (user_id, component_id, session_date desc);

create table public.resource_links (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  url text not null check (url ~* '^https?://'),
  tag text not null check (tag in ('Moodle', 'Drive', 'WhatsApp', 'Discord', 'Slides', 'Other')) default 'Other',
  deleted_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resource_links_subject_idx on public.resource_links (subject_id) where deleted_at is null;

create table public.change_log (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('subjects', 'subject_components', 'schedule_slots', 'schedule_exceptions', 'resource_links')),
  entity_id uuid not null,
  action text not null check (action in ('insert', 'update', 'soft_delete', 'restore', 'delete')),
  before_json jsonb,
  after_json jsonb,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index change_log_created_idx on public.change_log (created_at desc);

create table public.reminder_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reminder_dispatches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  component_id uuid not null references public.subject_components(id) on delete cascade,
  session_date date not null,
  sent_at timestamptz not null default now(),
  unique (user_id, component_id, session_date)
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger rooms_updated_at before update on public.rooms for each row execute function public.set_updated_at();
create trigger subjects_updated_at before update on public.subjects for each row execute function public.set_updated_at();
create trigger subject_components_updated_at before update on public.subject_components for each row execute function public.set_updated_at();
create trigger schedule_slots_updated_at before update on public.schedule_slots for each row execute function public.set_updated_at();
create trigger schedule_exceptions_updated_at before update on public.schedule_exceptions for each row execute function public.set_updated_at();
create trigger attendance_logs_updated_at before update on public.attendance_logs for each row execute function public.set_updated_at();
create trigger resource_links_updated_at before update on public.resource_links for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallback_name text;
begin
  fallback_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'student'), '@', 1)
  );
  insert into public.profiles (id, display_name)
  values (new.id, fallback_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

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
    where s.id = target_subject_id
      and (s.is_personal = false or s.owner_id = auth.uid())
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
  elsif tg_table_name in ('subject_components', 'resource_links') then
    select not s.is_personal into v_is_shared
    from public.subjects s
    where s.id = (v_row->>'subject_id')::uuid;
  elsif tg_table_name = 'schedule_slots' then
    select not s.is_personal into v_is_shared
    from public.subject_components sc
    join public.subjects s on s.id = sc.subject_id
    where sc.id = (v_row->>'component_id')::uuid;
  elsif tg_table_name = 'schedule_exceptions' then
    if (v_row->>'owner_id') is not null then
      return coalesce(new, old);
    end if;
    select not s.is_personal into v_is_shared
    from public.subject_components sc
    join public.subjects s on s.id = sc.subject_id
    where sc.id = (v_row->>'component_id')::uuid;
  end if;

  if coalesce(v_is_shared, false) then
    insert into public.change_log (entity_type, entity_id, action, before_json, after_json, actor_id)
    values (tg_table_name, v_entity_id, v_action, v_old, v_new, auth.uid());
  end if;

  return coalesce(new, old);
end;
$$;

create trigger subjects_audit after insert or update or delete on public.subjects for each row execute function public.log_wiki_change();
create trigger subject_components_audit after insert or update or delete on public.subject_components for each row execute function public.log_wiki_change();
create trigger schedule_slots_audit after insert or update or delete on public.schedule_slots for each row execute function public.log_wiki_change();
create trigger schedule_exceptions_audit after insert or update or delete on public.schedule_exceptions for each row execute function public.log_wiki_change();
create trigger resource_links_audit after insert or update or delete on public.resource_links for each row execute function public.log_wiki_change();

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
  if not exists (select 1 from public.allowed_emails ae where ae.email = user_email) then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'Your email is not on this group allowlist.'
      )
    );
  end if;
  return '{}'::jsonb;
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_restrict_ase_domain(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_ase_domain(jsonb) from authenticated, anon, public;

alter table public.allowed_emails enable row level security;
alter table public.semesters enable row level security;
alter table public.semester_breaks enable row level security;
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.subjects enable row level security;
alter table public.subject_components enable row level security;
alter table public.schedule_slots enable row level security;
alter table public.schedule_exceptions enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.resource_links enable row level security;
alter table public.change_log enable row level security;
alter table public.reminder_tokens enable row level security;
alter table public.reminder_dispatches enable row level security;

create policy allowed_emails_select on public.allowed_emails for select to authenticated using (true);
create policy allowed_emails_insert on public.allowed_emails for insert to authenticated with check (true);
create policy allowed_emails_delete on public.allowed_emails for delete to authenticated using (true);

create policy semesters_select on public.semesters for select to authenticated using (true);
create policy semesters_insert on public.semesters for insert to authenticated with check (true);
create policy semesters_update on public.semesters for update to authenticated using (true) with check (true);

create policy semester_breaks_select on public.semester_breaks for select to authenticated using (true);
create policy semester_breaks_insert on public.semester_breaks for insert to authenticated with check (true);
create policy semester_breaks_delete on public.semester_breaks for delete to authenticated using (true);

create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy rooms_select on public.rooms for select to authenticated using (true);
create policy rooms_insert on public.rooms for insert to authenticated with check (true);
create policy rooms_update on public.rooms for update to authenticated using (true) with check (true);

create policy subjects_select on public.subjects for select to authenticated
  using (is_personal = false or owner_id = auth.uid());
create policy subjects_insert on public.subjects for insert to authenticated
  with check (
    (is_personal = true and owner_id = auth.uid())
    or (is_personal = false and owner_id is null)
  );
create policy subjects_update on public.subjects for update to authenticated
  using (
    (is_personal = true and owner_id = auth.uid())
    or (is_personal = false and owner_id is null)
  )
  with check (
    (is_personal = true and owner_id = auth.uid())
    or (is_personal = false and owner_id is null)
  );

create policy subject_components_select on public.subject_components for select to authenticated
  using (public.can_access_subject(subject_id));
create policy subject_components_insert on public.subject_components for insert to authenticated
  with check (public.can_access_subject(subject_id));
create policy subject_components_update on public.subject_components for update to authenticated
  using (public.can_access_subject(subject_id)) with check (public.can_access_subject(subject_id));

create policy schedule_slots_select on public.schedule_slots for select to authenticated
  using (public.can_access_component(component_id));
create policy schedule_slots_insert on public.schedule_slots for insert to authenticated
  with check (public.can_access_component(component_id));
create policy schedule_slots_update on public.schedule_slots for update to authenticated
  using (public.can_access_component(component_id)) with check (public.can_access_component(component_id));

create policy schedule_exceptions_select on public.schedule_exceptions for select to authenticated
  using (public.can_access_component(component_id) and (owner_id is null or owner_id = auth.uid()));
create policy schedule_exceptions_insert on public.schedule_exceptions for insert to authenticated
  with check (public.can_access_component(component_id) and (owner_id is null or owner_id = auth.uid()));
create policy schedule_exceptions_update on public.schedule_exceptions for update to authenticated
  using (public.can_access_component(component_id) and (owner_id is null or owner_id = auth.uid()))
  with check (public.can_access_component(component_id) and (owner_id is null or owner_id = auth.uid()));

create policy attendance_logs_all on public.attendance_logs for all to authenticated
  using (user_id = auth.uid() and public.can_access_component(component_id))
  with check (user_id = auth.uid() and public.can_access_component(component_id));

create policy resource_links_select on public.resource_links for select to authenticated
  using (public.can_access_subject(subject_id));
create policy resource_links_insert on public.resource_links for insert to authenticated
  with check (public.can_access_subject(subject_id));
create policy resource_links_update on public.resource_links for update to authenticated
  using (public.can_access_subject(subject_id)) with check (public.can_access_subject(subject_id));

create policy change_log_select on public.change_log for select to authenticated using (true);

create policy reminder_tokens_all on public.reminder_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reminder_dispatches_select on public.reminder_dispatches for select to authenticated
  using (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attendance-proofs', 'attendance-proofs', false, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'attendance-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy proofs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'attendance-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy proofs_update on storage.objects for update to authenticated
  using (bucket_id = 'attendance-proofs' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'attendance-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy proofs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attendance-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
