import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

const requiredText = (max: number, message: string) => z.string().trim().min(1, message).max(max);

const nullableText = (max: number) =>
  z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().trim().max(max).nullable().optional()
    )
    .transform((value) => value ?? null);

const nullableUuid = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.string().uuid("Select a valid option.").nullable()
);

const nullableDate = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z
    .string()
    .regex(dateRegex, "Use YYYY-MM-DD.")
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Enter a real calendar date.")
    .nullable()
);

const nullableTime = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z
    .string()
    .regex(timeRegex, "Use HH:mm.")
    .transform((value) => value.slice(0, 5))
    .nullable()
);

const requiredTime = z
  .string()
  .regex(timeRegex, "Use HH:mm.")
  .transform((value) => value.slice(0, 5));

const requiredDate = z
  .string()
  .regex(dateRegex, "Use YYYY-MM-DD.")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Enter a real calendar date.");

const nullableEmail = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().toLowerCase().email("Enter a valid email address.").nullable().optional()
  )
  .transform((value) => value ?? null);

const nullableGrade = z.preprocess(
  (value) => (value === "" || value === undefined || value === null ? null : value),
  z.coerce
    .number()
    .min(0, "Grades must be between 0 and 10.")
    .max(10, "Grades must be between 0 and 10.")
    .nullable()
);

const nullableWeight = z.preprocess(
  (value) => (value === "" || value === undefined || value === null ? null : value),
  z.coerce
    .number()
    .int("Weight must be a whole number.")
    .min(1, "Weight must be between 1 and 100.")
    .max(100, "Weight must be between 1 and 100.")
    .nullable()
);

const nullableCredits = z.preprocess(
  (value) => (value === "" || value === undefined || value === null ? null : value),
  z.coerce
    .number()
    .int("ECTS credits must be a whole number.")
    .min(0, "ECTS credits cannot be negative.")
    .max(60, "ECTS credits cannot exceed 60.")
    .nullable()
);

const bursaTarget = z.preprocess(
  (value) => (value === "" || value === undefined ? 9 : value),
  z.coerce
    .number()
    .min(0, "The bursă target must be between 0 and 10.")
    .max(10, "The bursă target must be between 0 and 10.")
);

export const allowedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .refine((value) => /^[^@\s]+@stud\.ase\.ro$/.test(value), "Only @stud.ase.ro addresses are allowed.");

export const allowedEmailEntrySchema = z.object({
  email: allowedEmailSchema,
  label: nullableText(80)
});

export const profileSchema = z.object({
  display_name: requiredText(80, "Add a display name.")
});

export const semesterFormSchema = z
  .object({
    name: requiredText(80, "Name the semester."),
    start_date: requiredDate,
    end_date: requiredDate,
    exam_session_start: nullableDate,
    exam_session_end: nullableDate,
    first_week_parity: z.enum(["odd", "even"]),
    is_active: z.boolean()
  })
  .refine((value) => value.end_date > value.start_date, {
    message: "The end date must be after the start date.",
    path: ["end_date"]
  })
  .superRefine((value, context) => {
    if ((value.exam_session_start && !value.exam_session_end) || (!value.exam_session_start && value.exam_session_end)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Set both exam session dates, or leave both blank.",
        path: ["exam_session_end"]
      });
    }
    if (value.exam_session_start && value.exam_session_end && value.exam_session_end < value.exam_session_start) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The exam session must end on or after it starts.",
        path: ["exam_session_end"]
      });
    }
  });

export const semesterBreakFormSchema = z
  .object({
    semester_id: z.string().uuid(),
    label: requiredText(80, "Name the break."),
    start_date: requiredDate,
    end_date: requiredDate
  })
  .refine((value) => value.end_date >= value.start_date, {
    message: "The break must end on or after it starts.",
    path: ["end_date"]
  });

export const semesterActiveSchema = z.object({
  is_active: z.boolean()
});

export const roomFormSchema = z.object({
  code: requiredText(20, "Add a room code.").transform((value) => value.toUpperCase()),
  building: nullableText(120),
  floor: nullableText(20),
  address: nullableText(200),
  notes: nullableText(500)
});

export const subjectFormSchema = z.object({
  semester_id: z.string().uuid(),
  is_personal: z.boolean(),
  name: requiredText(140, "Name the subject."),
  short_name: nullableText(24),
  professor_name: nullableText(120),
  professor_email: nullableEmail,
  default_room_id: nullableUuid.optional(),
  ects_credits: nullableCredits,
  bursa_enabled: z.boolean().optional(),
  bursa_target: bursaTarget.optional(),
  color: z.string().regex(hexColorRegex, "Use a six-digit hex colour.")
});

export const subjectBursaSchema = z.object({
  bursa_enabled: z.boolean(),
  bursa_target: bursaTarget
});

export const examFormSchema = z.object({
  subject_id: z.string().uuid(),
  exam_date: requiredDate,
  exam_time: requiredTime,
  exam_type: z.enum(["partial", "sesiune", "verificare", "activitate"]),
  weight: nullableWeight,
  min_grade: nullableGrade,
  obtained_grade: nullableGrade,
  exam_room_id: nullableUuid,
  exam_notes: nullableText(600)
});

export const createGroupSchema = z.object({
  faculty: requiredText(40, "Add a faculty (e.g. CSIE)."),
  series: requiredText(40, "Add a series (e.g. Seria F)."),
  group_code: requiredText(30, "Add a group number (e.g. 1025).")
});

export const joinInviteSchema = z.object({
  code: requiredText(40, "Enter an invite code.").transform((value) => value.toUpperCase())
});

export const joinRequestSchema = z.object({
  group_id: z.string().uuid(),
  note: nullableText(300)
});

export const personalGradeSchema = z.object({
  obtained_grade: nullableGrade
});

export const componentFormSchema = z.object({
  subject_id: z.string().uuid(),
  kind: z.enum(["lecture", "seminar", "lab", "sport", "other"]),
  label: nullableText(80),
  required_count: z.number().int().min(0).max(200),
  total_possible: z.number().int().min(0).max(200),
  bonus_threshold: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.coerce.number().int().min(0).max(200).nullable()
  ),
  bonus_note: nullableText(300),
  default_room_id: nullableUuid.optional()
});

export const slotFormSchema = z
  .object({
    component_id: z.string().uuid(),
    day_of_week: z.coerce.number().int().min(1).max(7),
    start_time: requiredTime,
    end_time: requiredTime,
    room_id: nullableUuid,
    room_label_fallback: nullableText(40),
    parity: z.enum(["all", "odd", "even"]),
    valid_from: nullableDate,
    valid_until: nullableDate
  })
  .refine((value) => value.end_time > value.start_time, {
    message: "The end time must be after the start time.",
    path: ["end_time"]
  })
  .refine((value) => !value.valid_from || !value.valid_until || value.valid_until >= value.valid_from, {
    message: "The validity end must be on or after its start.",
    path: ["valid_until"]
  });

export const exceptionFormSchema = z
  .object({
    slot_id: nullableUuid,
    component_id: z.string().uuid(),
    owner_id: nullableUuid,
    target_date: requiredDate,
    exception_type: z.enum(["room_change", "moved", "cancelled", "makeup"]),
    new_date: nullableDate,
    new_start_time: nullableTime,
    new_end_time: nullableTime,
    new_room_id: nullableUuid,
    new_room_label_fallback: nullableText(40),
    reason: nullableText(300)
  })
  .superRefine((value, context) => {
    if (value.exception_type !== "makeup" && !value.slot_id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A base slot is required for this override.",
        path: ["slot_id"]
      });
    }
    if (value.exception_type === "makeup" && (!value.new_start_time || !value.new_end_time)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Make-up sessions need a start and end time.",
        path: ["new_start_time"]
      });
    }
    if (value.new_start_time && value.new_end_time && value.new_end_time <= value.new_start_time) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The new end time must be after the new start time.",
        path: ["new_end_time"]
      });
    }
    if ((value.new_start_time && !value.new_end_time) || (!value.new_start_time && value.new_end_time)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Set both new times, or leave both blank.",
        path: ["new_end_time"]
      });
    }
    if (value.exception_type === "room_change" && !value.new_room_id && !value.new_room_label_fallback) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose a room or add a room label.",
        path: ["new_room_id"]
      });
    }
  });

export const resourceLinkFormSchema = z.object({
  subject_id: z.string().uuid(),
  title: requiredText(140, "Name the resource."),
  url: z
    .string()
    .trim()
    .url("Enter a full URL.")
    .refine((value) => /^https?:\/\//i.test(value), "Only http and https URLs are allowed."),
  tag: z.enum(["Moodle", "Drive", "WhatsApp", "Discord", "Slides", "Other"])
});

export const attendanceFormSchema = z.object({
  component_id: z.string().uuid(),
  session_date: requiredDate,
  status: z.enum(["present", "absent", "no_sheet"]),
  source_type: z.enum(["regular", "guest_group", "makeup"]),
  guest_group_code: nullableText(40),
  note: nullableText(500)
});

export const manualAdjustSchema = z.object({
  component_id: z.string().uuid(),
  session_date: requiredDate,
  delta: z.union([z.literal(1), z.literal(-1)])
});

export const sessionLogMutationSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  component_id: z.string().uuid(),
  slot_id: z.string().uuid().nullable(),
  exception_id: z.string().uuid().nullable(),
  session_date: requiredDate,
  status: z.enum(["present", "absent", "no_sheet"]),
  source_type: z.enum(["regular", "guest_group", "makeup", "manual_adjust"]),
  guest_group_code: nullableText(40),
  note: nullableText(500)
});

export const reminderTokenSchema = z.object({
  user_id: z.string().uuid(),
  token_hash: z.string().regex(/^[a-f0-9]{64}$/, "Token hash must be SHA-256 hex."),
  last_used_at: z.string().nullable()
});

export const softDeleteUpdateSchema = z.object({
  deleted_at: z.string().datetime({ offset: true }),
  updated_by: z.string().uuid()
});

export const subjectSnapshotSchema = z.object({
  semester_id: z.string().uuid(),
  owner_id: z.string().uuid().nullable(),
  is_personal: z.boolean(),
  name: z.string(),
  short_name: z.string().nullable(),
  professor_name: z.string().nullable(),
  professor_email: z.string().nullable(),
  exam_at: z.string().nullable(),
  exam_room_id: z.string().uuid().nullable(),
  exam_notes: z.string().nullable(),
  ects_credits: z.number().int().min(0).max(60).nullable().optional(),
  bursa_enabled: z.boolean().optional(),
  bursa_target: z.number().min(0).max(10).optional(),
  color: z.string(),
  deleted_at: z.string().nullable()
});

export const componentSnapshotSchema = z.object({
  subject_id: z.string().uuid(),
  kind: z.enum(["lecture", "seminar", "lab", "sport", "other"]),
  label: z.string().nullable(),
  required_count: z.number().int().min(0),
  total_possible: z.number().int().min(0),
  bonus_threshold: z.number().int().min(0).nullable(),
  bonus_note: z.string().nullable(),
  deleted_at: z.string().nullable()
});

export const slotSnapshotSchema = z.object({
  component_id: z.string().uuid(),
  day_of_week: z.number().int().min(1).max(7),
  start_time: requiredTime,
  end_time: requiredTime,
  room_id: z.string().uuid().nullable(),
  room_label_fallback: z.string().nullable(),
  parity: z.enum(["all", "odd", "even"]),
  valid_from: z.string().regex(dateRegex).nullable(),
  valid_until: z.string().regex(dateRegex).nullable(),
  deleted_at: z.string().nullable()
});

export const exceptionSnapshotSchema = z.object({
  slot_id: z.string().uuid().nullable(),
  component_id: z.string().uuid(),
  owner_id: z.string().uuid().nullable(),
  target_date: requiredDate,
  exception_type: z.enum(["room_change", "moved", "cancelled", "makeup"]),
  new_date: z.string().regex(dateRegex).nullable(),
  new_start_time: requiredTime.nullable(),
  new_end_time: requiredTime.nullable(),
  new_room_id: z.string().uuid().nullable(),
  new_room_label_fallback: z.string().nullable(),
  reason: z.string().nullable(),
  deleted_at: z.string().nullable()
});

export const resourceLinkSnapshotSchema = z.object({
  subject_id: z.string().uuid(),
  title: z.string(),
  url: z.string().url(),
  tag: z.enum(["Moodle", "Drive", "WhatsApp", "Discord", "Slides", "Other"]),
  deleted_at: z.string().nullable()
});

export const correctionSuggestionSchema = z.object({
  entity_type: z.enum(["schedule_slot", "exam", "subject", "room", "duplicate", "other"]),
  entity_id: nullableUuid.optional().transform((v) => v ?? null),
  target_label: requiredText(160, "Describe which class, exam, or room needs a fix."),
  summary: z
    .string()
    .trim()
    .min(3, "Add a short explanation of the correction (at least 3 characters).")
    .max(500, "Keep the correction under 500 characters."),
  source_url: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().trim().url("Enter a valid link (https://...) or leave empty.").max(300).nullable().optional()
    )
    .transform((value) => value ?? null)
});
