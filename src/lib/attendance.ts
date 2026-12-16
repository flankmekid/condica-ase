import type { AttendanceLogRow, PanicStatus, SubjectComponentRow } from "@/types/db";
import type { EffectiveOccurrence } from "@/lib/schedule";
import { timeInBucharest, todayInBucharest } from "@/lib/time";

export const SESSION_STATUSES = ["present", "absent", "no_sheet"] as const;

export interface AttendanceSummary {
  attended: number;
  requiredCount: number;
  totalPossible: number;
  remaining: number;
  needed: number;
  slack: number;
  status: PanicStatus;
  label: string;
  percent: number;
  bonusThreshold: number | null;
  bonusRemaining: number | null;
  bonusLabel: string | null;
  bonusAchieved: boolean;
}

export interface ComputeAttendanceArgs {
  component: SubjectComponentRow;
  occurrences: EffectiveOccurrence[];
  logs: AttendanceLogRow[];
  now?: Date;
}

export function computeAttendance(args: ComputeAttendanceArgs): AttendanceSummary {
  const { component, occurrences, logs } = args;
  const now = args.now ?? new Date();
  const today = todayInBucharest(now);
  const currentTime = timeInBucharest(now);

  const componentLogs = logs.filter((log) => log.component_id === component.id);
  const attended = Math.max(
    0,
    componentLogs
      .filter((log) => log.status === "present" || log.status === "manual")
      .reduce((total, log) => total + log.delta, 0)
  );

  const loggedSessionDates = new Set(
    componentLogs
      .filter((log) => log.status === "present" || log.status === "absent" || log.status === "no_sheet")
      .map((log) => log.session_date)
  );

  const remaining = occurrences.filter((occurrence) => {
    if (occurrence.componentId !== component.id || occurrence.isCancelled) {
      return false;
    }
    const isAfterNow =
      occurrence.date > today || (occurrence.date === today && occurrence.endTime > currentTime);
    return isAfterNow && !loggedSessionDates.has(occurrence.date);
  }).length;

  const requiredCount = component.required_count;
  const needed = Math.max(0, requiredCount - attended);
  const slack = remaining - needed;
  const bonusThreshold = component.bonus_threshold;

  let status: PanicStatus;
  let label: string;
  if (requiredCount === 0) {
    status = "optional";
    label = "No minimum";
  } else if (attended >= requiredCount) {
    status = "safe";
    label = "Required met";
  } else if (slack >= 2) {
    status = "on_track";
    label = `${slack} skips left`;
  } else if (slack >= 0) {
    status = "critical";
    label = slack === 1 ? "1 skip left" : `${slack} skips left`;
  } else {
    status = "deficit";
    label = `Short by ${Math.abs(slack)} — recovery needed`;
  }

  const bonusRemaining =
    bonusThreshold !== null && bonusThreshold !== undefined ? Math.max(0, bonusThreshold - attended) : null;
  const bonusAchieved = Boolean(bonusThreshold !== null && bonusThreshold !== undefined && attended >= bonusThreshold);
  const bonusLabel =
    bonusRemaining !== null && bonusRemaining > 0 ? `${bonusRemaining} left for bonus` : null;

  const percent =
    requiredCount > 0 ? Math.min(100, Math.round((attended / requiredCount) * 100)) : attended > 0 ? 100 : 0;

  return {
    attended,
    requiredCount,
    totalPossible: component.total_possible,
    remaining,
    needed,
    slack,
    status,
    label,
    percent,
    bonusThreshold: bonusThreshold ?? null,
    bonusRemaining,
    bonusLabel,
    bonusAchieved
  };
}

export function statusDelta(status: "present" | "absent" | "no_sheet"): number {
  return status === "present" ? 1 : 0;
}

export function isSessionStatus(value: string): value is "present" | "absent" | "no_sheet" {
  return value === "present" || value === "absent" || value === "no_sheet";
}
