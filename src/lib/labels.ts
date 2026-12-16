import type {
  AttendanceSource,
  AttendanceStatus,
  ChangeAction,
  ChangeEntityType,
  ComponentKind,
  ExceptionType,
  PanicStatus,
  ResourceTag,
  ScheduleParity
} from "@/types/db";

export const COMPONENT_KINDS: ComponentKind[] = ["lecture", "seminar", "lab", "sport", "other"];

export const COMPONENT_KIND_LABEL: Record<ComponentKind, string> = {
  lecture: "lecture",
  seminar: "seminar",
  lab: "lab",
  sport: "sport",
  other: "other"
};

export const EXCEPTION_TYPE_LABEL: Record<ExceptionType, string> = {
  room_change: "room change",
  moved: "moved",
  cancelled: "cancelled",
  makeup: "makeup"
};

export const EXCEPTION_TYPE_CLASS: Record<ExceptionType, string> = {
  room_change: "tone-accent",
  moved: "tone-track",
  cancelled: "tone-danger",
  makeup: "tone-safe"
};

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Signed",
  absent: "Missed",
  no_sheet: "No sheet",
  manual: "Manual"
};

export const ATTENDANCE_SOURCE_LABEL: Record<AttendanceSource, string> = {
  regular: "regular",
  guest_group: "guest group",
  makeup: "makeup",
  manual_adjust: "manual adjust"
};

export const RESOURCE_TAGS: ResourceTag[] = ["Moodle", "Drive", "WhatsApp", "Discord", "Slides", "Other"];

export const RESOURCE_TAG_CLASS: Record<ResourceTag, string> = {
  Moodle: "tone-accent",
  Drive: "tone-track",
  WhatsApp: "tone-safe",
  Discord: "tone-accent",
  Slides: "tone-warn",
  Other: "tone-muted"
};

export const SLOT_PARITY_LABEL: Record<ScheduleParity, string> = {
  all: "every week",
  odd: "odd weeks",
  even: "even weeks"
};

export const WEEKDAY_OPTIONS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" }
];

export const CHANGE_ENTITY_LABEL: Record<ChangeEntityType, string> = {
  subjects: "subject",
  subject_components: "component",
  schedule_slots: "slot",
  schedule_exceptions: "override",
  resource_links: "resource link"
};

export const CHANGE_ACTION_LABEL: Record<ChangeAction, string> = {
  insert: "added",
  update: "updated",
  soft_delete: "deleted",
  restore: "restored",
  delete: "removed"
};

export const PANIC_STATUS_WORD: Record<PanicStatus, string> = {
  optional: "optional",
  safe: "safe",
  on_track: "on track",
  critical: "critical",
  deficit: "deficit"
};

export const PANIC_STATUS_CLASS: Record<PanicStatus, string> = {
  optional: "tone-muted",
  safe: "tone-safe",
  on_track: "tone-track",
  critical: "tone-warn",
  deficit: "tone-danger"
};

export const PANIC_STATUS_BAR: Record<PanicStatus, string> = {
  optional: "bg-text-muted",
  safe: "bg-status-safe",
  on_track: "bg-status-track",
  critical: "bg-status-warn",
  deficit: "bg-status-danger"
};

export const ATTENDANCE_STATUS_CLASS: Record<AttendanceStatus, string> = {
  present: "tone-safe",
  absent: "tone-danger",
  no_sheet: "tone-warn",
  manual: "tone-accent"
};

export const SUBJECT_COLOR_PRESETS = [
  { value: "#7f6ea6", label: "Violet" },
  { value: "#7f9ab8", label: "Track" },
  { value: "#7fa890", label: "Safe" },
  { value: "#c9a86a", label: "Warn" },
  { value: "#b86b7a", label: "Danger" },
  { value: "#a7a3b8", label: "Silver" }
];

export function componentDisplayName(component: { kind: ComponentKind; label: string | null }): string {
  return component.label?.trim() || COMPONENT_KIND_LABEL[component.kind];
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

export function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength - 1)}…`;
}
