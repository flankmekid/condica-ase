import type { GroupRole, GroupRow } from "@/types/db";

export const GROUP_ROLES: GroupRole[] = ["student", "editor", "sef_de_grupa", "sef_de_serie"];

export const GROUP_ROLE_LABEL: Record<GroupRole, string> = {
  student: "Student",
  editor: "Editor",
  sef_de_grupa: "Șef de grupă",
  sef_de_serie: "Șef de serie"
};

export const GROUP_ROLE_TONE: Record<GroupRole, string> = {
  student: "tone-muted",
  editor: "tone-track",
  sef_de_grupa: "tone-accent",
  sef_de_serie: "tone-warn"
};

export function cleanSeriesShort(series: string): string {
  return series.trim().replace(/^seria\s+/i, "").trim();
}

export function cleanGroupCode(groupCode: string): string {
  return groupCode.trim().replace(/^grupa\s+/i, "").trim();
}

export function formatGroupFull(group: Pick<GroupRow, "faculty" | "series" | "group_code">): string {
  const faculty = group.faculty.trim();
  const series = group.series.trim();
  const code = cleanGroupCode(group.group_code);
  return [faculty, series, code].filter(Boolean).join(" / ");
}

export function formatGroupCompact(group: Pick<GroupRow, "series" | "group_code">): string {
  const shortSeries = cleanSeriesShort(group.series);
  const code = cleanGroupCode(group.group_code);
  if (shortSeries && shortSeries.length <= 4) {
    return `${shortSeries} / ${code}`;
  }
  return code;
}

export function normalizeLegacyGroupLabel(raw: string): string {
  const parts = raw
    .split(/::|·|\//)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(/^grupa\s+/i, ""));
  return parts.join(" / ") || "CSIE / Seria F / 1025";
}

export function canEditTimetable(role: GroupRole | null, isAdmin: boolean): boolean {
  if (isAdmin) {
    return true;
  }
  return role === "editor" || role === "sef_de_grupa" || role === "sef_de_serie";
}

export function canManageGroup(role: GroupRole | null, isAdmin: boolean): boolean {
  if (isAdmin) {
    return true;
  }
  return role === "sef_de_grupa" || role === "sef_de_serie";
}

export function canBroadcastSeries(role: GroupRole | null, isAdmin: boolean): boolean {
  if (isAdmin) {
    return true;
  }
  return role === "sef_de_serie";
}

export function assignableRolesFor(
  actorRole: GroupRole | null,
  isAdmin: boolean,
  targetCurrentRole: GroupRole
): GroupRole[] {
  if (isAdmin) {
    return GROUP_ROLES;
  }
  if (actorRole === "sef_de_grupa" || actorRole === "sef_de_serie") {
    if (targetCurrentRole === "student" || targetCurrentRole === "editor") {
      return ["student", "editor"];
    }
  }
  return [];
}
