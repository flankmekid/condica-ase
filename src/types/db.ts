export type WeekParity = "odd" | "even";
export type ScheduleParity = "all" | WeekParity;
export type ComponentKind = "lecture" | "seminar" | "lab" | "sport" | "other";
export type ExceptionType = "room_change" | "moved" | "cancelled" | "makeup";
export type AttendanceStatus = "present" | "absent" | "no_sheet" | "manual";
export type AttendanceSource = "regular" | "guest_group" | "makeup" | "manual_adjust";
export type ExamType = "partial" | "sesiune" | "verificare" | "activitate";
export type ResourceTag = "Moodle" | "Drive" | "WhatsApp" | "Discord" | "Slides" | "Other";
export type ChangeEntityType =
  | "subjects"
  | "subject_components"
  | "schedule_slots"
  | "schedule_exceptions"
  | "resource_links";
export type ChangeAction = "insert" | "update" | "soft_delete" | "restore" | "delete";
export type PanicStatus = "safe" | "on_track" | "critical" | "deficit" | "optional";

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
}

export type AllowedEmailInsert = {
  email: string;
  label?: string | null;
  added_at?: string;
};

export type SemesterRow = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  exam_session_start: string | null;
  exam_session_end: string | null;
  first_week_parity: WeekParity;
  is_active: boolean;
  created_at: string;
}

export type SemesterInsert = {
  id?: string;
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
}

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
  created_at: string;
  updated_at: string;
}

export type ProfileInsert = {
  id: string;
  display_name: string;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = {
  id?: string;
  display_name?: string;
  updated_at?: string;
};

export type RoomRow = {
  id: string;
  code: string;
  building: string | null;
  floor: string | null;
  address: string | null;
  notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type RoomInsert = {
  id?: string;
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
  ects_credits: number | null;
  bursa_enabled: boolean;
  bursa_target: number;
  color: string;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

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
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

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
  deleted_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type SubjectComponentInsert = {
  id?: string;
  subject_id: string;
  kind: ComponentKind;
  label?: string | null;
  required_count?: number;
  total_possible?: number;
  bonus_threshold?: number | null;
  bonus_note?: string | null;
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
  deleted_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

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
}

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
}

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
}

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
  entity_type: ChangeEntityType;
  entity_id: string;
  action: ChangeAction;
  before_json: Json | null;
  after_json: Json | null;
  actor_id: string | null;
  created_at: string;
}

export type ChangeLogInsert = {
  id?: string;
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
}

export type ReminderTokenInsert = {
  user_id: string;
  token_hash: string;
  last_used_at?: string | null;
  created_at?: string;
};

export function defineTable<Row, Insert, Update>(): TableDefinition<Row, Insert, Update> {
  return {} as TableDefinition<Row, Insert, Update>;
}

export type Database = {
  public: {
    Tables: {
      allowed_emails: TableDefinition<AllowedEmailRow, AllowedEmailInsert, Partial<AllowedEmailInsert>>;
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
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
