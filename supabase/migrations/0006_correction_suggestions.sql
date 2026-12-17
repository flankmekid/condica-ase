-- Community correction suggestions for shared group academic data.
-- Non-editors can propose fixes (room changes, wrong exam dates, duplicates)
-- without gaining direct write access to shared tables.

create table if not exists public.correction_suggestions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  submitted_by uuid not null references auth.users (id) on delete cascade,
  entity_type text not null check (
    entity_type in ('schedule_slot', 'exam', 'subject', 'room', 'duplicate', 'other')
  ),
  entity_id uuid,
  target_label text not null check (char_length(trim(target_label)) between 1 and 160),
  summary text not null check (char_length(trim(summary)) between 3 and 500),
  source_url text check (source_url is null or char_length(trim(source_url)) <= 300),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text check (resolution_note is null or char_length(trim(resolution_note)) <= 300),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists correction_suggestions_group_status_idx
  on public.correction_suggestions (group_id, status, created_at desc);

alter table public.correction_suggestions enable row level security;

drop policy if exists "correction_suggestions_select_member" on public.correction_suggestions;
create policy "correction_suggestions_select_member"
  on public.correction_suggestions
  for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "correction_suggestions_insert_member" on public.correction_suggestions;
create policy "correction_suggestions_insert_member"
  on public.correction_suggestions
  for insert
  to authenticated
  with check (
    public.is_group_member(group_id)
    and submitted_by = auth.uid()
    and status = 'open'
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists "correction_suggestions_update_editor" on public.correction_suggestions;
create policy "correction_suggestions_update_editor"
  on public.correction_suggestions
  for update
  to authenticated
  using (public.can_edit_group(group_id))
  with check (public.can_edit_group(group_id));

drop policy if exists "correction_suggestions_delete_owner_open" on public.correction_suggestions;
create policy "correction_suggestions_delete_owner_open"
  on public.correction_suggestions
  for delete
  to authenticated
  using (
    (submitted_by = auth.uid() and status = 'open')
    or public.can_edit_group(group_id)
  );

grant select, insert, update, delete on public.correction_suggestions to authenticated;
