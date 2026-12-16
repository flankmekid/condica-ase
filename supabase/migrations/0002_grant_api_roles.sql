grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on table
  public.allowed_emails,
  public.semesters,
  public.semester_breaks,
  public.profiles,
  public.rooms,
  public.subjects,
  public.subject_components,
  public.schedule_slots,
  public.schedule_exceptions,
  public.attendance_logs,
  public.resource_links,
  public.change_log,
  public.reminder_tokens,
  public.reminder_dispatches
to authenticated;

grant all privileges on table
  public.allowed_emails,
  public.semesters,
  public.semester_breaks,
  public.profiles,
  public.rooms,
  public.subjects,
  public.subject_components,
  public.schedule_slots,
  public.schedule_exceptions,
  public.attendance_logs,
  public.resource_links,
  public.change_log,
  public.reminder_tokens,
  public.reminder_dispatches
to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on function public.can_access_subject(uuid) to authenticated;
grant execute on function public.can_access_component(uuid) to authenticated;
