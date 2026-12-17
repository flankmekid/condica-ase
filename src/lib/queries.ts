import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  AttendanceLogRow,
  Database,
  ExamRow,
  GroupRole,
  GroupRow,
  ProfileRow,
  ResourceLinkRow,
  RoomRow,
  ScheduleExceptionRow,
  ScheduleSlotRow,
  SemesterBreakRow,
  SemesterRow,
  SubjectComponentRow,
  SubjectRow,
  UserExamGradeRow,
  UserSubjectPrefRow
} from "@/types/db";
import { ensureNoError } from "@/lib/errors";

export interface UserGroupMembership {
  group: GroupRow;
  role: GroupRole;
  joined_at: string;
}

export interface UserGroupState {
  user: User;
  profile: ProfileRow | null;
  memberships: UserGroupMembership[];
  activeGroup: GroupRow | null;
  activeRole: GroupRole | null;
  isAdmin: boolean;
}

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

export async function loadProfile(supabase: SupabaseClient<Database>, userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  ensureNoError(error);
  return data ?? null;
}

export async function loadUserGroupState(supabase: SupabaseClient<Database>): Promise<UserGroupState> {
  const user = await getAuthenticatedUser(supabase);
  const [profile, membershipsResult] = await Promise.all([
    loadProfile(supabase, user.id),
    supabase.from("group_memberships").select("*").eq("user_id", user.id).order("joined_at", { ascending: true })
  ]);
  ensureNoError(membershipsResult.error);

  const membershipRows = membershipsResult.data ?? [];
  const isAdmin = Boolean(profile?.is_admin);
  const groupIds = Array.from(
    new Set([
      ...membershipRows.map((row) => row.group_id),
      ...(profile?.active_group_id ? [profile.active_group_id] : [])
    ])
  );

  let groupsById = new Map<string, GroupRow>();
  if (groupIds.length > 0) {
    const { data: groupsData, error: groupsError } = await supabase
      .from("groups")
      .select("*")
      .in("id", groupIds);
    ensureNoError(groupsError);
    groupsById = new Map((groupsData ?? []).map((group) => [group.id, group]));
  }

  const memberships: UserGroupMembership[] = membershipRows
    .map((row) => {
      const group = groupsById.get(row.group_id);
      if (!group) {
        return null;
      }
      return {
        group,
        role: row.role,
        joined_at: row.joined_at
      };
    })
    .filter((item): item is UserGroupMembership => item !== null);

  let activeGroup: GroupRow | null = null;
  let activeRole: GroupRole | null = null;

  if (profile?.active_group_id) {
    const matchedMembership = memberships.find((item) => item.group.id === profile.active_group_id);
    if (matchedMembership) {
      activeGroup = matchedMembership.group;
      activeRole = matchedMembership.role;
    } else if (isAdmin && groupsById.has(profile.active_group_id)) {
      activeGroup = groupsById.get(profile.active_group_id) ?? null;
      activeRole = null;
    }
  }

  if (!activeGroup && memberships.length > 0) {
    activeGroup = memberships[0].group;
    activeRole = memberships[0].role;
  }

  return {
    user,
    profile,
    memberships,
    activeGroup,
    activeRole,
    isAdmin
  };
}

export async function loadActiveSemester(
  supabase: SupabaseClient<Database>,
  groupId: string
): Promise<SemesterRow | null> {
  const { data, error } = await supabase
    .from("semesters")
    .select("*")
    .eq("group_id", groupId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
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

export async function loadAllSemesters(
  supabase: SupabaseClient<Database>,
  groupId: string
): Promise<SemesterRow[]> {
  const { data, error } = await supabase
    .from("semesters")
    .select("*")
    .eq("group_id", groupId)
    .order("start_date", { ascending: false });
  ensureNoError(error);
  return data ?? [];
}

export async function loadRooms(supabase: SupabaseClient<Database>, groupId: string): Promise<RoomRow[]> {
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("group_id", groupId)
    .order("code");
  ensureNoError(error);
  return data ?? [];
}

export async function upsertGroupRoomByCode(
  supabase: SupabaseClient<Database>,
  input: {
    groupId: string;
    userId: string;
    code: string;
    building?: string | null;
    floor?: string | null;
    address?: string | null;
    notes?: string | null;
  }
): Promise<RoomRow> {
  const cleanCode = input.code.trim().toUpperCase();
  const { data: existingRooms, error: lookupError } = await supabase
    .from("rooms")
    .select("*")
    .eq("group_id", input.groupId);
  ensureNoError(lookupError);

  const match = (existingRooms ?? []).find((room) => room.code.trim().toUpperCase() === cleanCode);
  if (match) {
    const hasUpdates = Boolean(input.building?.trim() || input.floor?.trim() || input.address?.trim() || input.notes?.trim());
    if (!hasUpdates) {
      return match;
    }
    const { data: updated, error: updateError } = await supabase
      .from("rooms")
      .update({
        building: input.building?.trim() || match.building,
        floor: input.floor?.trim() || match.floor,
        address: input.address?.trim() || match.address,
        notes: input.notes?.trim() || match.notes,
        updated_by: input.userId
      })
      .eq("id", match.id)
      .select("*")
      .single();
    ensureNoError(updateError);
    if (!updated) {
      throw new Error("Could not update room.");
    }
    return updated;
  }

  const { data: created, error: insertError } = await supabase
    .from("rooms")
    .insert({
      group_id: input.groupId,
      code: cleanCode,
      building: input.building?.trim() || null,
      floor: input.floor?.trim() || null,
      address: input.address?.trim() || null,
      notes: input.notes?.trim() || null,
      updated_by: input.userId
    })
    .select("*")
    .single();
  ensureNoError(insertError);
  if (!created) {
    throw new Error("Could not create room.");
  }
  return created;
}

export async function loadScheduleContext(
  supabase: SupabaseClient<Database>,
  userId: string,
  groupId: string
): Promise<ScheduleContext> {
  const semester = await loadActiveSemester(supabase, groupId);
  if (!semester) {
    const rooms = await loadRooms(supabase, groupId);
    return { ...emptyContext, rooms };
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
    supabase.from("rooms").select("*").eq("group_id", groupId).order("code")
  ]);

  ensureNoError(breaksResult.error);
  ensureNoError(sharedSubjectsResult.error);
  ensureNoError(personalSubjectsResult.error);
  ensureNoError(roomsResult.error);

  const rawSubjects = [...(sharedSubjectsResult.data ?? []), ...(personalSubjectsResult.data ?? [])].sort(
    (left, right) => left.name.localeCompare(right.name, "ro")
  );
  const subjectIds = rawSubjects.map((subject) => subject.id);

  let components: SubjectComponentRow[] = [];
  let rawExams: ExamRow[] = [];
  let subjectPrefs: UserSubjectPrefRow[] = [];

  if (subjectIds.length > 0) {
    const [componentsResult, examsResult, prefsResult] = await Promise.all([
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
        .order("exam_at"),
      supabase
        .from("user_subject_prefs")
        .select("*")
        .eq("user_id", userId)
        .in("subject_id", subjectIds)
    ]);
    ensureNoError(componentsResult.error);
    ensureNoError(examsResult.error);
    ensureNoError(prefsResult.error);
    components = componentsResult.data ?? [];
    rawExams = examsResult.data ?? [];
    subjectPrefs = prefsResult.data ?? [];
  }

  const examIds = rawExams.map((exam) => exam.id);
  const componentIds = components.map((component) => component.id);

  const [slots, exceptions, gradesResult] = await Promise.all([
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
      : Promise.resolve({ data: [] as ScheduleExceptionRow[], error: null }),
    examIds.length > 0
      ? supabase
          .from("user_exam_grades")
          .select("*")
          .eq("user_id", userId)
          .in("exam_id", examIds)
      : Promise.resolve({ data: [] as UserExamGradeRow[], error: null })
  ]);

  ensureNoError(slots.error);
  ensureNoError(exceptions.error);
  ensureNoError(gradesResult.error);

  const prefBySubjectId = new Map(subjectPrefs.map((pref) => [pref.subject_id, pref]));
  const gradeByExamId = new Map((gradesResult.data ?? []).map((row) => [row.exam_id, row]));

  const subjects = rawSubjects.map((subject) => {
    const pref = prefBySubjectId.get(subject.id);
    return {
      ...subject,
      bursa_enabled: pref ? pref.bursa_enabled : false,
      bursa_target: pref ? Number(pref.bursa_target) : 9
    };
  });

  const exams = rawExams.map((exam) => {
    const grade = gradeByExamId.get(exam.id);
    return {
      ...exam,
      obtained_grade: grade ? Number(grade.obtained_grade) : null
    };
  });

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
