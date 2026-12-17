import type { AttendanceLogRow, PanicStatus, SubjectComponentRow } from "@/types/db";
import type { EffectiveOccurrence } from "@/lib/schedule";
import { timeInBucharest, timeToMinutes, todayInBucharest } from "@/lib/time";

export const SESSION_STATUSES = ["present", "absent", "no_sheet"] as const;

export type AttendanceRank = "FC" | "S" | "A" | "B" | "C" | "—";

export const RANK_LABEL: Record<AttendanceRank, string> = {
  FC: "FULL COMBO",
  S: "S",
  A: "A",
  B: "B",
  C: "C",
  "—": "UNRANKED"
};

export interface AttendanceSummary {
  attended: number;
  counted: number;
  requiredCount: number;
  totalPossible: number;
  remaining: number;
  needed: number;
  slack: number;
  status: PanicStatus;
  label: string;
  percent: number;
  ratioPercent: number;
  rank: AttendanceRank;
  streak: number;
  overdrive: boolean;
  bonusThreshold: number | null;
  bonusRemaining: number | null;
  bonusLabel: string | null;
  bonusAchieved: boolean;
}

export interface GlobalAttendanceSummary {
  attended: number;
  counted: number;
  rank: AttendanceRank;
  fcCount: number;
  bestStreak: number;
}

export interface SubjectAttendanceEntry {
  subjectId: string;
  summary: AttendanceSummary;
}

export interface ComputeAttendanceArgs {
  component: SubjectComponentRow;
  occurrences: EffectiveOccurrence[];
  logs: AttendanceLogRow[];
  now?: Date;
  subjectComponentIds?: string[];
}

export interface DayComboSummary {
  total: number;
  logged: number;
  current: number;
  signed: number;
  missed: number;
  pending: number;
  dayFc: boolean;
}

export function rankAttendance(attended: number, counted: number): AttendanceRank {
  if (counted <= 0) {
    return "—";
  }
  const ratio = Math.min(1, Math.max(0, attended / counted));
  if (ratio >= 1 - 1e-9) {
    return counted >= 3 ? "FC" : "S";
  }
  if (ratio >= 0.9) {
    return "S";
  }
  if (ratio >= 0.75) {
    return "A";
  }
  if (ratio >= 0.6) {
    return "B";
  }
  return "C";
}

export function summarizeGlobalAttendance(entries: SubjectAttendanceEntry[]): GlobalAttendanceSummary {
  let attended = 0;
  let counted = 0;
  let bestStreak = 0;
  const subjectTotals = new Map<string, { attended: number; counted: number }>();
  for (const { subjectId, summary } of entries) {
    attended += summary.attended;
    counted += summary.counted;
    if (summary.streak > bestStreak) {
      bestStreak = summary.streak;
    }
    const current = subjectTotals.get(subjectId) ?? { attended: 0, counted: 0 };
    current.attended += summary.attended;
    current.counted += summary.counted;
    subjectTotals.set(subjectId, current);
  }
  let fcCount = 0;
  for (const total of subjectTotals.values()) {
    if (rankAttendance(total.attended, total.counted) === "FC") {
      fcCount += 1;
    }
  }
  return {
    attended,
    counted,
    rank: rankAttendance(attended, counted),
    fcCount,
    bestStreak
  };
}

function chronological(left: AttendanceLogRow, right: AttendanceLogRow): number {
  if (left.session_date !== right.session_date) {
    return left.session_date < right.session_date ? -1 : 1;
  }
  if (left.created_at !== right.created_at) {
    return left.created_at < right.created_at ? -1 : 1;
  }
  return left.id.localeCompare(right.id);
}

export function offsetMissedLogIds(logs: AttendanceLogRow[], componentIds: string[]): Set<string> {
  const scoped = new Set(componentIds);
  const subjectLogs = logs.filter((log) => scoped.has(log.component_id));
  const makeups = subjectLogs
    .filter((log) => log.status === "present" && log.source_type === "makeup")
    .slice()
    .sort(chronological);
  const missed = subjectLogs
    .filter((log) => log.status === "absent")
    .slice()
    .sort(chronological);
  const offset = new Set<string>();
  for (const makeup of makeups) {
    const eligible = (candidate: AttendanceLogRow) =>
      !offset.has(candidate.id) && candidate.session_date <= makeup.session_date;
    const match =
      missed.find((candidate) => candidate.component_id === makeup.component_id && eligible(candidate)) ??
      missed.find(eligible);
    if (match) {
      offset.add(match.id);
    }
  }
  return offset;
}

export function computeAttendance(args: ComputeAttendanceArgs): AttendanceSummary {
  const { component, occurrences, logs } = args;
  const now = args.now ?? new Date();
  const today = todayInBucharest(now);
  const currentTime = timeInBucharest(now);
  const subjectComponentIds = args.subjectComponentIds ?? [component.id];
  const offsetMissed = offsetMissedLogIds(logs, subjectComponentIds);

  const componentLogs = logs.filter((log) => log.component_id === component.id);
  const effectiveLogs = componentLogs.filter((log) => !offsetMissed.has(log.id));

  let attended = 0;
  let counted = 0;
  for (const log of effectiveLogs) {
    if (log.status === "present") {
      attended += 1;
      counted += 1;
    } else if (log.status === "absent") {
      counted += 1;
    } else if (log.status === "manual") {
      attended += log.delta;
      counted += log.delta;
    }
  }
  attended = Math.max(0, attended);
  counted = Math.max(attended, Math.max(0, counted));

  let streak = 0;
  for (const log of effectiveLogs.slice().sort(chronological)) {
    if (log.status === "present") {
      streak += 1;
    } else if (log.status === "absent") {
      streak = 0;
    }
  }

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
  const ratioPercent = counted > 0 ? Math.floor((attended / counted) * 100) : 0;
  const bonusReached = bonusThreshold !== null && bonusThreshold > 0 && attended >= bonusThreshold;
  const overdrive = (requiredCount > 0 ? attended > requiredCount : attended > 0) || bonusReached;

  return {
    attended,
    counted,
    requiredCount,
    totalPossible: component.total_possible,
    remaining,
    needed,
    slack,
    status,
    label,
    percent,
    ratioPercent,
    rank: rankAttendance(attended, counted),
    streak,
    overdrive,
    bonusThreshold: bonusThreshold ?? null,
    bonusRemaining,
    bonusLabel,
    bonusAchieved
  };
}

export function latestSessionLogsByComponent(logs: AttendanceLogRow[], date: string): Map<string, AttendanceLogRow> {
  const map = new Map<string, AttendanceLogRow>();
  const ordered = logs
    .filter((log) => log.session_date === date && isSessionStatus(log.status))
    .slice()
    .sort((left, right) => right.created_at.localeCompare(left.created_at));
  for (const log of ordered) {
    if (!map.has(log.component_id)) {
      map.set(log.component_id, log);
    }
  }
  return map;
}

export function computeDayCombo(occurrences: EffectiveOccurrence[], logs: AttendanceLogRow[]): DayComboSummary {
  if (occurrences.length === 0) {
    return { total: 0, logged: 0, current: 0, signed: 0, missed: 0, pending: 0, dayFc: false };
  }
  const date = occurrences[0].date;
  const logByComponent = latestSessionLogsByComponent(logs, date);
  const ordered = occurrences
    .filter((occurrence) => occurrence.date === date)
    .slice()
    .sort((left, right) => {
      const timeDifference = timeToMinutes(left.startTime) - timeToMinutes(right.startTime);
      return timeDifference !== 0 ? timeDifference : left.subjectName.localeCompare(right.subjectName, "ro");
    });

  let total = 0;
  let logged = 0;
  let current = 0;
  let signed = 0;
  let missed = 0;
  let pending = 0;
  let effective = 0;

  for (const occurrence of ordered) {
    if (occurrence.isCancelled) {
      continue;
    }
    total += 1;
    const log = logByComponent.get(occurrence.componentId);
    if (!log) {
      pending += 1;
      continue;
    }
    logged += 1;
    if (log.status === "present") {
      current += 1;
      signed += 1;
      effective += 1;
    } else if (log.status === "absent") {
      current = 0;
      missed += 1;
      effective += 1;
    }
  }

  return {
    total,
    logged,
    current,
    signed,
    missed,
    pending,
    dayFc: effective > 0 && pending === 0 && signed === effective
  };
}

export function statusDelta(status: "present" | "absent" | "no_sheet"): number {
  return status === "present" ? 1 : 0;
}

export function isSessionStatus(value: string): value is "present" | "absent" | "no_sheet" {
  return value === "present" || value === "absent" || value === "no_sheet";
}
