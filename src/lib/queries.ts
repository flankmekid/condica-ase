import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  AttendanceLogRow,
  Database,
  ExamRow,
  ProfileRow,
  ResourceLinkRow,
  RoomRow,
  ScheduleExceptionRow,
  ScheduleSlotRow,
  SemesterBreakRow,
  SemesterRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";
import { ensureNoError } from "@/lib/errors";

export interface ScheduleContext {
  semester: SemesterRow | null;
  breaks: SemesterBreakRow[];
  subjects: SubjectRow[];
  components: SubjectComponentRow[];
  exams: ExamRow[];
  slots: ScheduleSlotRow[];
  exceptions: ScheduleExceptionRow[];
  rooms: RoomRow[];
}

const emptyContext: ScheduleContext = {
  semester: null,
  breaks: [],
  subjects: [],
  components: [],
  exams: [],
  slots: [],
  exceptions: [],
  rooms: []
};

export async function getAuthenticatedUser(supabase: SupabaseClient<Database>): Promise<User> {
  const { data, error } = await supabase.auth.getUser();
  ensureNoError(error);
  if (!data.user) {
    throw new Error("Your session has expired. Sign in again.");
  }
  return data.user;
}

export async function loadActiveSemester(supabase: SupabaseClient<Database>): Promise<SemesterRow | null> {
  const { data, error } = await supabase.from("semesters").select("*").eq("is_active", true).limit(1).maybeSingle();
  ensureNoError(error);
  return data ?? null;
}

export async function loadSemesterBreaks(
  supabase: SupabaseClient<Database>,
  semesterId: string
): Promise<SemesterBreakRow[]> {
  const { data, error } = await supabase
    .from("semester_breaks")
    .select("*")
    .eq("semester_id", semesterId)
    .order("start_date");
  ensureNoError(error);
  return data ?? [];
}

export async function loadAllSemesters(supabase: SupabaseClient<Database>): Promise<SemesterRow[]> {
  const { data, error } = await supabase.from("semesters").select("*").order("start_date", { ascending: false });
  ensureNoError(error);
  return data ?? [];
}

export async function loadScheduleContext(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<ScheduleContext> {
  const semester = await loadActiveSemester(supabase);
  if (!semester) {
    return emptyContext;
  }

  const [breaksResult, sharedSubjectsResult, personalSubjectsResult, roomsResult] = await Promise.all([
    supabase.from("semester_breaks").select("*").eq("semester_id", semester.id).order("start_date"),
    supabase
      .from("subjects")
      .select("*")
      .eq("semester_id", semester.id)
      .eq("is_personal", false)
      .is("deleted_at", null)
      .order("name"),
    supabase
      .from("subjects")
      .select("*")
      .eq("semester_id", semester.id)
      .eq("is_personal", true)
      .eq("owner_id", userId)
      .is("deleted_at", null)
      .order("name"),
    supabase.from("rooms").select("*").order("code")
  ]);

  ensureNoError(breaksResult.error);
  ensureNoError(sharedSubjectsResult.error);
  ensureNoError(personalSubjectsResult.error);
  ensureNoError(roomsResult.error);

  const subjects = [...(sharedSubjectsResult.data ?? []), ...(personalSubjectsResult.data ?? [])].sort((left, right) =>
    left.name.localeCompare(right.name, "ro")
  );
  const subjectIds = subjects.map((subject) => subject.id);

  let components: SubjectComponentRow[] = [];
  let exams: ExamRow[] = [];
  if (subjectIds.length > 0) {
    const [componentsResult, examsResult] = await Promise.all([
      supabase
        .from("subject_components")
        .select("*")
        .in("subject_id", subjectIds)
        .is("deleted_at", null)
        .order("created_at"),
      supabase
        .from("exams")
        .select("*")
        .in("subject_id", subjectIds)
        .is("deleted_at", null)
        .order("exam_at")
    ]);
    ensureNoError(componentsResult.error);
    ensureNoError(examsResult.error);
    components = componentsResult.data ?? [];
    exams = examsResult.data ?? [];
  }

  const componentIds = components.map((component) => component.id);
  const [slots, exceptions] = await Promise.all([
    componentIds.length > 0
      ? supabase
          .from("schedule_slots")
          .select("*")
          .in("component_id", componentIds)
          .is("deleted_at", null)
          .order("day_of_week")
          .order("start_time")
      : Promise.resolve({ data: [] as ScheduleSlotRow[], error: null }),
    componentIds.length > 0
      ? supabase
          .from("schedule_exceptions")
          .select("*")
          .in("component_id", componentIds)
          .is("deleted_at", null)
          .or(`owner_id.is.null,owner_id.eq.${userId}`)
          .order("target_date")
      : Promise.resolve({ data: [] as ScheduleExceptionRow[], error: null })
  ]);

  ensureNoError(slots.error);
  ensureNoError(exceptions.error);

  return {
    semester,
    breaks: breaksResult.data ?? [],
    subjects,
    components,
    exams,
    slots: slots.data ?? [],
    exceptions: exceptions.data ?? [],
    rooms: roomsResult.data ?? []
  };
}

export async function loadAttendanceLogs(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<AttendanceLogRow[]> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .select("*")
    .eq("user_id", userId)
    .order("session_date", { ascending: false })
    .order("created_at", { ascending: false });
  ensureNoError(error);
  return data ?? [];
}

export async function loadResourceLinks(
  supabase: SupabaseClient<Database>,
  subjectIds: string[]
): Promise<ResourceLinkRow[]> {
  if (subjectIds.length === 0) {
    return [];
  }
  const { data, error } = await supabase
    .from("resource_links")
    .select("*")
    .in("subject_id", subjectIds)
    .is("deleted_at", null)
    .order("created_at");
  ensureNoError(error);
  return data ?? [];
}

export async function loadProfile(supabase: SupabaseClient<Database>, userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  ensureNoError(error);
  return data ?? null;
}

export async function loadRooms(supabase: SupabaseClient<Database>): Promise<RoomRow[]> {
  const { data, error } = await supabase.from("rooms").select("*").order("code");
  ensureNoError(error);
  return data ?? [];
}
