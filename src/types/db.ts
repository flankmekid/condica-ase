export type WeekParity = "odd" | "even";
export type ScheduleParity = "all" | WeekParity;
export type ComponentKind = "lecture" | "seminar" | "lab" | "sport" | "other";
export type ExceptionType = "room_change" | "moved" | "cancelled" | "makeup";
export type AttendanceStatus = "present" | "absent" | "no_sheet" | "manual";
export type AttendanceSource = "regular" | "guest_group" | "makeup" | "manual_adjust";
export type ExamType = "partial" | "sesiune" | "verificare" | "activitate";
export type ResourceTag = "Moodle" | "Drive" | "WhatsApp" | "Discord" | "Slides" | "Other";
export type GroupRole = "student" | "editor" | "sef_de_grupa" | "sef_de_serie";
export type JoinRequestStatus = "pending" | "approved" | "rejected";
export type ChangeEntityType =
  | "subjects"
  | "subject_components"
  | "schedule_slots"
  | "schedule_exceptions"
  | "resource_links";
export type ChangeAction = "insert" | "update" | "soft_delete" | "restore" | "delete";
export type PanicStatus = "safe" | "on_track" | "critical" | "deficit" | "optional";
export type SuggestionEntityType = "schedule_slot" | "exam" | "subject" | "room" | "duplicate" | "other";
export type SuggestionStatus = "open" | "resolved" | "dismissed";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type TableDefinition<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type AllowedEmailRow = {
  email: string;
  label: string | null;
  added_at: string;
};

export type AllowedEmailInsert = {
  email: string;
  label?: string | null;
  added_at?: string;
};

export type GroupRow = {
  id: string;
  faculty: string;
  series: string;
  group_code: string;
  code: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type GroupInsert = {
  id?: string;
  faculty: string;
  series: string;
  group_code: string;
  code: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type GroupUpdate = Partial<GroupInsert>;

export type GroupMembershipRow = {
  group_id: string;
  user_id: string;
  role: GroupRole;
  joined_at: string;
};

export type GroupMembershipInsert = {
  group_id: string;
  user_id: string;
  role?: GroupRole;
  joined_at?: string;
};

export type GroupInviteRow = {
  id: string;
  group_id: string;
  code: string;
  max_uses: number | null;
  uses_count: number;
  expires_at: string | null;
  revoked_at: string | null;
  created_by: string | null;
  created_at: string;
};

export type GroupInviteInsert = {
  id?: string;
  group_id: string;
  code: string;
  max_uses?: number | null;
  uses_count?: number;
  expires_at?: string | null;
  revoked_at?: string | null;
  created_by?: string | null;
  created_at?: string;
};

export type GroupJoinRequestRow = {
  id: string;
  group_id: string;
  user_id: string;
  status: JoinRequestStatus;
  note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type GroupJoinRequestInsert = {
  id?: string;
  group_id: string;
  user_id: string;
  status?: JoinRequestStatus;
  note?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
};

export type UserExamGradeRow = {
  user_id: string;
  exam_id: string;
  obtained_grade: number;
  updated_at: string;
};

export type UserExamGradeInsert = {
  user_id: string;
  exam_id: string;
  obtained_grade: number;
  updated_at?: string;
};

export type UserSubjectPrefRow = {
  user_id: string;
  subject_id: string;
  bursa_enabled: boolean;
  bursa_target: number;
  updated_at: string;
};

export type UserSubjectPrefInsert = {
  user_id: string;
  subject_id: string;
  bursa_enabled?: boolean;
  bursa_target?: number;
  updated_at?: string;
};

export type BrowseGroupRow = {
  id: string;
  faculty: string;
  series: string;
  group_code: string;
  code: string;
  member_count: number;
  my_role: GroupRole | null;
  my_request_status: JoinRequestStatus | null;
};

export type GroupMemberDetailRow = {
  user_id: string;
  display_name: string;
  email: string;
  avatar_path?: string | null;
  role: GroupRole;
  is_admin: boolean;
  joined_at: string;
};

export type GroupJoinRequestDetailRow = {
  id: string;
  group_id: string;
  user_id: string;
  display_name: string;
  email: string;
  avatar_path?: string | null;
  note: string | null;
  status: JoinRequestStatus;
  created_at: string;
};

export type SemesterRow = {
  id: string;
  group_id: string;
  name: string;
  start_date: string;
  end_date: string;
  exam_session_start: string | null;
  exam_session_end: string | null;
  first_week_parity: WeekParity;
  is_active: boolean;
  created_at: string;
};

export type SemesterInsert = {
  id?: string;
  group_id: string;
  name: string;
  start_date: string;
  end_date: string;
  exam_session_start?: string | null;
  exam_session_end?: string | null;
  first_week_parity?: WeekParity;
  is_active?: boolean;
  created_at?: string;
};

export type SemesterBreakRow = {
  id: string;
  semester_id: string;
  label: string;
  start_date: string;
  end_date: string;
  created_at: string;
};

export type SemesterBreakInsert = {
  id?: string;
  semester_id: string;
  label: string;
  start_date: string;
  end_date: string;
  created_at?: string;
};

export type ProfileRow = {
  id: string;
  display_name: string;
  avatar_path?: string | null;
  is_admin: boolean;
  active_group_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileInsert = {
  id: string;
  display_name: string;
  avatar_path?: string | null;
  is_admin?: boolean;
  active_group_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = {
  id?: string;
  display_name?: string;
  avatar_path?: string | null;
  active_group_id?: string | null;
  updated_at?: string;
};

export type RoomRow = {
  id: string;
  group_id: string;
  code: string;
  building: string | null;
  floor: string | null;
  address: string | null;
  notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type RoomInsert = {
  id?: string;
  group_id: string;
  code: string;
  building?: string | null;
  floor?: string | null;
  address?: string | null;
  notes?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type SubjectRow = {
  id: string;
  semester_id: string;
  owner_id: string | null;
  is_personal: boolean;
  name: string;
  short_name: string | null;
  professor_name: string | null;
  professor_email: string | null;
  exam_at: string | null;
  exam_room_id: string | null;
  exam_notes: string | null;
  default_room_id: string | null;
  series_sync_key: string | null;
  ects_credits: number | null;
  bursa_enabled: boolean;
  bursa_target: number;
  color: string;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type SubjectInsert = {
  id?: string;
  semester_id: string;
  owner_id?: string | null;
  is_personal?: boolean;
  name: string;
  short_name?: string | null;
  professor_name?: string | null;
  professor_email?: string | null;
  exam_at?: string | null;
  exam_room_id?: string | null;
  exam_notes?: string | null;
  default_room_id?: string | null;
  series_sync_key?: string | null;
  ects_credits?: number | null;
  bursa_enabled?: boolean;
  bursa_target?: number;
  color?: string;
  deleted_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type SubjectUpdate = Partial<SubjectInsert>;

export type ExamRow = {
  id: string;
  subject_id: string;
  exam_type: ExamType;
  weight: number | null;
  min_grade: number | null;
  obtained_grade: number | null;
  exam_at: string;
  room_id: string | null;
  notes: string | null;
  series_sync_key: string | null;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ExamInsert = {
  id?: string;
  subject_id: string;
  exam_type?: ExamType;
  weight?: number | null;
  min_grade?: number | null;
  obtained_grade?: number | null;
  exam_at: string;
  room_id?: string | null;
  notes?: string | null;
  series_sync_key?: string | null;
  deleted_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ExamUpdate = Partial<ExamInsert>;

export type SubjectComponentRow = {
  id: string;
  subject_id: string;
  kind: ComponentKind;
  label: string | null;
  required_count: number;
  total_possible: number;
  bonus_threshold: number | null;
  bonus_note: string | null;
  default_room_id: string | null;
  series_sync_key: string | null;
  deleted_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type SubjectComponentInsert = {
  id?: string;
  subject_id: string;
  kind: ComponentKind;
  label?: string | null;
  required_count?: number;
  total_possible?: number;
  bonus_threshold?: number | null;
  bonus_note?: string | null;
  default_room_id?: string | null;
  series_sync_key?: string | null;
  deleted_at?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type SubjectComponentUpdate = Partial<SubjectComponentInsert>;

export type ScheduleSlotRow = {
  id: string;
  component_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room_id: string | null;
  room_label_fallback: string | null;
  parity: ScheduleParity;
  valid_from: string | null;
  valid_until: string | null;
  series_sync_key: string | null;
  deleted_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ScheduleSlotInsert = {
  id?: string;
  component_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room_id?: string | null;
  room_label_fallback?: string | null;
  parity?: ScheduleParity;
  valid_from?: string | null;
  valid_until?: string | null;
  series_sync_key?: string | null;
  deleted_at?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ScheduleSlotUpdate = Partial<ScheduleSlotInsert>;

export type ScheduleExceptionRow = {
  id: string;
  slot_id: string | null;
  component_id: string;
  owner_id: string | null;
  target_date: string;
  exception_type: ExceptionType;
  new_date: string | null;
  new_start_time: string | null;
  new_end_time: string | null;
  new_room_id: string | null;
  new_room_label_fallback: string | null;
  reason: string | null;
  deleted_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ScheduleExceptionInsert = {
  id?: string;
  slot_id?: string | null;
  component_id: string;
  owner_id?: string | null;
  target_date: string;
  exception_type: ExceptionType;
  new_date?: string | null;
  new_start_time?: string | null;
  new_end_time?: string | null;
  new_room_id?: string | null;
  new_room_label_fallback?: string | null;
  reason?: string | null;
  deleted_at?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ScheduleExceptionUpdate = Partial<ScheduleExceptionInsert>;

export type AttendanceLogRow = {
  id: string;
  user_id: string;
  component_id: string;
  slot_id: string | null;
  exception_id: string | null;
  session_date: string;
  status: AttendanceStatus;
  delta: number;
  source_type: AttendanceSource;
  guest_group_code: string | null;
  proof_path: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type AttendanceLogInsert = {
  id?: string;
  user_id: string;
  component_id: string;
  slot_id?: string | null;
  exception_id?: string | null;
  session_date: string;
  status: AttendanceStatus;
  delta?: number;
  source_type?: AttendanceSource;
  guest_group_code?: string | null;
  proof_path?: string | null;
  note?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AttendanceLogUpdate = Partial<AttendanceLogInsert>;

export type ResourceLinkRow = {
  id: string;
  subject_id: string;
  title: string;
  url: string;
  tag: ResourceTag;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ResourceLinkInsert = {
  id?: string;
  subject_id: string;
  title: string;
  url: string;
  tag?: ResourceTag;
  deleted_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ResourceLinkUpdate = Partial<ResourceLinkInsert>;

export type ChangeLogRow = {
  id: string;
  group_id: string | null;
  entity_type: ChangeEntityType;
  entity_id: string;
  action: ChangeAction;
  before_json: Json | null;
  after_json: Json | null;
  actor_id: string | null;
  created_at: string;
};

export type ChangeLogInsert = {
  id?: string;
  group_id?: string | null;
  entity_type: ChangeEntityType;
  entity_id: string;
  action: ChangeAction;
  before_json?: Json | null;
  after_json?: Json | null;
  actor_id?: string | null;
  created_at?: string;
};

export type ReminderTokenRow = {
  user_id: string;
  token_hash: string;
  last_used_at: string | null;
  created_at: string;
};

export type ReminderTokenInsert = {
  user_id: string;
  token_hash: string;
  last_used_at?: string | null;
  created_at?: string;
};

export function defineTable<Row, Insert, Update>(): TableDefinition<Row, Insert, Update> {
  return {} as TableDefinition<Row, Insert, Update>;
}

export type CorrectionSuggestionRow = {
  id: string;
  group_id: string;
  submitted_by: string;
  entity_type: SuggestionEntityType;
  entity_id: string | null;
  target_label: string;
  summary: string;
  source_url: string | null;
  status: SuggestionStatus;
  resolution_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CorrectionSuggestionInsert = {
  id?: string;
  group_id: string;
  submitted_by: string;
  entity_type: SuggestionEntityType;
  entity_id?: string | null;
  target_label: string;
  summary: string;
  source_url?: string | null;
  status?: SuggestionStatus;
  resolution_note?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type CorrectionSuggestionUpdate = Partial<CorrectionSuggestionInsert>;

export type Database = {
  public: {
    Tables: {
      allowed_emails: TableDefinition<AllowedEmailRow, AllowedEmailInsert, Partial<AllowedEmailInsert>>;
      groups: TableDefinition<GroupRow, GroupInsert, GroupUpdate>;
      group_memberships: TableDefinition<GroupMembershipRow, GroupMembershipInsert, Partial<GroupMembershipInsert>>;
      group_invites: TableDefinition<GroupInviteRow, GroupInviteInsert, Partial<GroupInviteInsert>>;
      group_join_requests: TableDefinition<GroupJoinRequestRow, GroupJoinRequestInsert, Partial<GroupJoinRequestInsert>>;
      user_exam_grades: TableDefinition<UserExamGradeRow, UserExamGradeInsert, Partial<UserExamGradeInsert>>;
      user_subject_prefs: TableDefinition<UserSubjectPrefRow, UserSubjectPrefInsert, Partial<UserSubjectPrefInsert>>;
      semesters: TableDefinition<SemesterRow, SemesterInsert, Partial<SemesterInsert>>;
      semester_breaks: TableDefinition<SemesterBreakRow, SemesterBreakInsert, Partial<SemesterBreakInsert>>;
      profiles: TableDefinition<ProfileRow, ProfileInsert, ProfileUpdate>;
      rooms: TableDefinition<RoomRow, RoomInsert, Partial<RoomInsert>>;
      subjects: TableDefinition<SubjectRow, SubjectInsert, SubjectUpdate>;
      exams: TableDefinition<ExamRow, ExamInsert, ExamUpdate>;
      subject_components: TableDefinition<SubjectComponentRow, SubjectComponentInsert, SubjectComponentUpdate>;
      schedule_slots: TableDefinition<ScheduleSlotRow, ScheduleSlotInsert, ScheduleSlotUpdate>;
      schedule_exceptions: TableDefinition<ScheduleExceptionRow, ScheduleExceptionInsert, ScheduleExceptionUpdate>;
      attendance_logs: TableDefinition<AttendanceLogRow, AttendanceLogInsert, AttendanceLogUpdate>;
      resource_links: TableDefinition<ResourceLinkRow, ResourceLinkInsert, ResourceLinkUpdate>;
      change_log: TableDefinition<ChangeLogRow, ChangeLogInsert, Partial<ChangeLogInsert>>;
      correction_suggestions: TableDefinition<
        CorrectionSuggestionRow,
        CorrectionSuggestionInsert,
        CorrectionSuggestionUpdate
      >;
      reminder_tokens: TableDefinition<ReminderTokenRow, ReminderTokenInsert, Partial<ReminderTokenInsert>>;
      reminder_dispatches: TableDefinition<
        {
          id: string;
          user_id: string;
          component_id: string;
          session_date: string;
          sent_at: string;
        },
        {
          id?: string;
          user_id: string;
          component_id: string;
          session_date: string;
          sent_at?: string;
        },
        {
          user_id?: string;
          component_id?: string;
          session_date?: string;
          sent_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      create_group: {
        Args: { p_faculty: string; p_series: string; p_group_code: string };
        Returns: GroupRow;
      };
      create_group_invite: {
        Args: { p_group_id: string; p_max_uses?: number | null; p_expires_in_hours?: number | null };
        Returns: GroupInviteRow;
      };
      revoke_group_invite: {
        Args: { p_invite_id: string };
        Returns: undefined;
      };
      join_group_by_invite: {
        Args: { p_code: string };
        Returns: GroupRow;
      };
      browse_groups: {
        Args: { p_query?: string | null };
        Returns: BrowseGroupRow[];
      };
      request_join_group: {
        Args: { p_group_id: string; p_note?: string | null };
        Returns: GroupJoinRequestRow;
      };
      review_join_request: {
        Args: { p_request_id: string; p_approve: boolean };
        Returns: undefined;
      };
      list_group_members: {
        Args: { p_group_id: string };
        Returns: GroupMemberDetailRow[];
      };
      list_group_join_requests: {
        Args: { p_group_id: string };
        Returns: GroupJoinRequestDetailRow[];
      };
      set_member_role: {
        Args: { p_group_id: string; p_target_user_id: string; p_role: GroupRole };
        Returns: undefined;
      };
      remove_group_member: {
        Args: { p_group_id: string; p_target_user_id: string };
        Returns: undefined;
      };
      switch_active_group: {
        Args: { p_group_id: string };
        Returns: undefined;
      };
      broadcast_series_exam: {
        Args: { p_source_exam_id: string };
        Returns: number;
      };
      broadcast_series_lecture: {
        Args: { p_source_component_id: string };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
