"use client";

import Link from "next/link";
import { AlertTriangle, Copy, MapPin } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { cn } from "@/components/ui";
import type { DayComboSummary } from "@/lib/attendance";
import { EXCEPTION_TYPE_CLASS } from "@/lib/labels";
import type { EffectiveOccurrence } from "@/lib/schedule";
import {
  formatWeekdayLong,
  formatWeekdayShort,
  minutesToTime,
  timeToMinutes
} from "@/lib/time";
import type { ExamRow, RoomRow, SemesterBreakRow, SubjectRow } from "@/types/db";

export type WeekTimetableExamEntry = {
  exam: ExamRow;
  subject: SubjectRow;
  room: RoomRow | null;
  date: string;
  time: string;
  timestamp: number;
};

const DEFAULT_START_MIN = 7 * 60 + 30; // 07:30
const DEFAULT_END_MIN = 21 * 60; // 21:00
const SLOT_DURATION_MIN = 90; // 1h 30m class
const BREAK_DURATION_MIN = 10; // 10m break
const SLOT_STRIDE_MIN = SLOT_DURATION_MIN + BREAK_DURATION_MIN; // 100m
const PX_PER_MIN = 1.2; // 108px per 90m class, 12px per 10m break

type AseSlotBand = {
  startMin: number;
  endMin: number;
  breakEndMin: number;
};

function buildAseSlots(startBound: number, endBound: number): AseSlotBand[] {
  const slots: AseSlotBand[] = [];
  let cursor = DEFAULT_START_MIN;
  while (cursor - SLOT_STRIDE_MIN >= startBound) {
    cursor -= SLOT_STRIDE_MIN;
  }
  while (cursor < endBound) {
    const endMin = Math.min(endBound, cursor + SLOT_DURATION_MIN);
    const breakEndMin = Math.min(endBound, endMin + BREAK_DURATION_MIN);
    if (endMin - cursor >= 30) {
      slots.push({ startMin: cursor, endMin, breakEndMin });
    }
    cursor += SLOT_STRIDE_MIN;
  }
  return slots;
}

type PositionedOccurrence = {
  occurrence: EffectiveOccurrence;
  startMin: number;
  endMin: number;
  lane: number;
  laneCount: number;
  hasOverlap: boolean;
  isPossibleDuplicate: boolean;
};

function layoutDayOccurrences(occurrences: EffectiveOccurrence[]): PositionedOccurrence[] {
  const sorted = occurrences
    .map((occurrence) => ({
      occurrence,
      startMin: timeToMinutes(occurrence.startTime),
      endMin: Math.max(timeToMinutes(occurrence.startTime) + 30, timeToMinutes(occurrence.endTime))
    }))
    .sort((a, b) => (a.startMin !== b.startMin ? a.startMin - b.startMin : a.endMin - b.endMin));

  const dupCounts = new Map<string, number>();
  for (const item of sorted) {
    if (item.occurrence.isCancelled) continue;
    const key = `${item.occurrence.componentId}:${item.occurrence.startTime}`;
    dupCounts.set(key, (dupCounts.get(key) ?? 0) + 1);
  }

  const result: PositionedOccurrence[] = [];
  let cluster: typeof sorted = [];
  let clusterEnd = -1;

  function flushCluster() {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const assigned: Array<{ item: (typeof sorted)[number]; lane: number }> = [];

    for (const item of cluster) {
      let laneIndex = laneEnds.findIndex((end) => end <= item.startMin);
      if (laneIndex === -1) {
        laneIndex = laneEnds.length;
        laneEnds.push(item.endMin);
      } else {
        laneEnds[laneIndex] = item.endMin;
      }
      assigned.push({ item, lane: laneIndex });
    }

    const activeCount = cluster.filter((c) => !c.occurrence.isCancelled).length;
    const laneCount = Math.max(1, laneEnds.length);

    for (const { item, lane } of assigned) {
      const overlapsAnotherActive =
        !item.occurrence.isCancelled &&
        activeCount > 1 &&
        cluster.some(
          (other) =>
            other !== item &&
            !other.occurrence.isCancelled &&
            other.startMin < item.endMin &&
            item.startMin < other.endMin
        );
      const dupKey = `${item.occurrence.componentId}:${item.occurrence.startTime}`;
      result.push({
        occurrence: item.occurrence,
        startMin: item.startMin,
        endMin: item.endMin,
        lane,
        laneCount,
        hasOverlap: overlapsAnotherActive,
        isPossibleDuplicate: !item.occurrence.isCancelled && (dupCounts.get(dupKey) ?? 0) > 1
      });
    }
    cluster = [];
    clusterEnd = -1;
  }

  for (const item of sorted) {
    if (cluster.length === 0 || item.startMin < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    } else {
      flushCluster();
      cluster = [item];
      clusterEnd = item.endMin;
    }
  }
  flushCluster();
  return result;
}

export function detectDuplicateExamIds(exams: WeekTimetableExamEntry[]): Set<string> {
  const counts = new Map<string, string[]>();
  for (const entry of exams) {
    const key = `${entry.date}:${entry.exam.subject_id}:${entry.exam.exam_type}:${entry.time}`;
    const list = counts.get(key);
    if (list) list.push(entry.exam.id);
    else counts.set(key, [entry.exam.id]);
  }
  const dups = new Set<string>();
  for (const ids of counts.values()) {
    if (ids.length > 1) {
      for (const id of ids) dups.add(id);
    }
  }
  return dups;
}

export function WeekTimetableGrid({
  weekDates,
  today,
  nowClock,
  breaks,
  occurrencesByDate,
  examsByDate,
  dayCombos,
  onSelectOccurrence
}: {
  weekDates: string[];
  today: string;
  nowClock: string;
  breaks: SemesterBreakRow[];
  occurrencesByDate: Map<string, EffectiveOccurrence[]>;
  examsByDate: Map<string, WeekTimetableExamEntry[]>;
  dayCombos: Map<string, DayComboSummary>;
  onSelectOccurrence: (occurrence: EffectiveOccurrence) => void;
}) {
  const { copy, locale, formatExamTag: fmtTag } = useI18n();

  const allOccurrences = weekDates.flatMap((date) => occurrencesByDate.get(date) ?? []);
  const allExams = weekDates.flatMap((date) => examsByDate.get(date) ?? []);
  const duplicateExamIds = detectDuplicateExamIds(allExams);

  let minMinutes = DEFAULT_START_MIN;
  let maxMinutes = DEFAULT_END_MIN;
  for (const occ of allOccurrences) {
    minMinutes = Math.min(minMinutes, timeToMinutes(occ.startTime));
    maxMinutes = Math.max(maxMinutes, timeToMinutes(occ.endTime));
  }
  for (const ex of allExams) {
    const m = timeToMinutes(ex.time);
    if (m > 0) {
      minMinutes = Math.min(minMinutes, m);
      maxMinutes = Math.max(maxMinutes, m + 30);
    }
  }

  const startMinBound =
    minMinutes < DEFAULT_START_MIN ? Math.max(6 * 60, Math.floor(minMinutes / 30) * 30) : DEFAULT_START_MIN;
  const endMinBound =
    maxMinutes > DEFAULT_END_MIN ? Math.min(23 * 60, Math.ceil(maxMinutes / 30) * 30) : DEFAULT_END_MIN;
  const totalHeight = Math.round((endMinBound - startMinBound) * PX_PER_MIN);
  const aseSlots = buildAseSlots(startMinBound, endMinBound);

  const weekendHasItems = weekDates.slice(5).some(
    (date) => (occurrencesByDate.get(date)?.length ?? 0) > 0 || (examsByDate.get(date)?.length ?? 0) > 0
  );
  const gridTemplate = weekendHasItems
    ? "64px repeat(7, minmax(0, 1fr))"
    : "64px repeat(5, minmax(0, 1fr)) minmax(76px, 0.34fr) minmax(76px, 0.34fr)";

  const nowMinutes = nowClock ? timeToMinutes(nowClock) : -1;
  const showNowLine = nowMinutes >= startMinBound && nowMinutes <= endMinBound;
  const nowTopPx = (nowMinutes - startMinBound) * PX_PER_MIN;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      {/* Header Row */}
      <div className="grid border-b border-border" style={{ gridTemplateColumns: gridTemplate }}>
        <div className="border-r border-border px-2 py-2.5 font-mono text-[10px] text-text-muted">GMT+2</div>
        {weekDates.map((date) => {
          const isToday = date === today;
          const isDayFc = dayCombos.get(date)?.dayFc ?? false;
          const dayBreak = breaks.find((item) => date >= item.start_date && date <= item.end_date) ?? null;
          const dayExams = examsByDate.get(date) ?? [];
          return (
            <div
              key={date}
              className={cn(
                "min-w-0 border-r border-border px-2.5 py-2 last:border-r-0",
                isToday ? "bg-surface-hover" : ""
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-[11px] uppercase leading-none text-text-muted">
                    {formatWeekdayShort(date, locale)}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-sm font-semibold leading-none tabular-nums",
                      isToday ? "text-accent-ink" : "text-text"
                    )}
                  >
                    {date.slice(8, 10)}
                  </span>
                  {isDayFc ? (
                    <span
                      className="day-fc-mark h-1.5 w-1.5 rounded-full"
                      title={copy.today.dayFullCombo}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                {isToday ? <span className="tag tone-accent text-[10px]">{copy.week.todayTag}</span> : null}
              </div>
              {dayBreak ? (
                <p className="mt-1 truncate font-mono text-[10px] text-text-muted">
                  {copy.week.breakLabel} · {dayBreak.label}
                </p>
              ) : null}
              {dayExams.length > 0 ? (
                <div className="mt-2 space-y-1">
                  {dayExams.map((entry) => {
                    const isDup = duplicateExamIds.has(entry.exam.id);
                    return (
                      <Link
                        key={`exam-top:${entry.exam.id}`}
                        href="/exams"
                        className="exam-card-compact block px-2 py-1.5 text-left transition-colors"
                        aria-label={`${entry.subject.name} exam at ${entry.time}, ${fmtTag(entry.exam)}`}
                      >
                        <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-exam-ink">
                          <span className="tabular-nums font-semibold">
                            {copy.week.examAt} · {entry.time}
                          </span>
                          {isDup ? (
                            <span title={copy.week.possibleDuplicate} className="inline-flex items-center text-status-warn-ink">
                              <Copy size={11} aria-hidden="true" />
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-text">{entry.subject.name}</p>
                        <p className="truncate font-mono text-[10px] text-text-muted">
                          {entry.room?.code || copy.exams.roomTbd} · {fmtTag(entry.exam)}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Time Grid Body */}
      <div className="grid" style={{ gridTemplateColumns: gridTemplate }}>
        {/* Time Axis (ASE 1h30 + 10m break slots, 07:30–21:00) */}
        <div className="relative border-r border-border bg-bg/40" style={{ height: totalHeight }}>
          {aseSlots.map((slot, index) => {
            const top = (slot.startMin - startMinBound) * PX_PER_MIN;
            const slotHeight = (slot.endMin - slot.startMin) * PX_PER_MIN;
            const breakHeight = (slot.breakEndMin - slot.endMin) * PX_PER_MIN;
            return (
              <div key={slot.startMin}>
                <div
                  className={cn(
                    "absolute inset-x-0 flex flex-col justify-between px-2 py-1.5 text-right font-mono tabular-nums",
                    index > 0 ? "border-t border-border/70" : ""
                  )}
                  style={{ top, height: slotHeight }}
                >
                  <span className="text-[11px] font-medium leading-none text-text-secondary">
                    {minutesToTime(slot.startMin)}
                  </span>
                  <span className="text-[10px] leading-none text-text-muted/75">
                    {minutesToTime(slot.endMin)}
                  </span>
                </div>
                {breakHeight > 0 ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/50 bg-bg/70"
                    style={{ top: top + slotHeight, height: breakHeight }}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            );
          })}
          <span
            className="pointer-events-none absolute bottom-1 right-2 font-mono text-[10px] leading-none tabular-nums text-text-muted/75"
          >
            {minutesToTime(endMinBound)}
          </span>
        </div>

        {/* Day Columns */}
        {weekDates.map((date) => {
          const isToday = date === today;
          const dayOccurrences = occurrencesByDate.get(date) ?? [];
          const positioned = layoutDayOccurrences(dayOccurrences);
          const dayExams = examsByDate.get(date) ?? [];

          return (
            <section
              key={date}
              aria-label={formatWeekdayLong(date, locale)}
              className={cn(
                "relative min-w-0 border-r border-border last:border-r-0",
                isToday ? "bg-accent-soft/20" : ""
              )}
              style={{ height: totalHeight }}
            >
              {/* ASE slot guide lines & 10-min break bands */}
              {aseSlots.map((slot, index) => {
                const top = (slot.startMin - startMinBound) * PX_PER_MIN;
                const slotHeight = (slot.endMin - slot.startMin) * PX_PER_MIN;
                const breakHeight = (slot.breakEndMin - slot.endMin) * PX_PER_MIN;
                return (
                  <div key={slot.startMin}>
                    {index > 0 ? (
                      <div
                        className="pointer-events-none absolute inset-x-0 border-t border-border/65"
                        style={{ top }}
                      />
                    ) : null}
                    {breakHeight > 0 ? (
                      <div
                        className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/45 bg-bg/35"
                        style={{ top: top + slotHeight, height: breakHeight }}
                      />
                    ) : null}
                  </div>
                );
              })}

              {/* Exam start-time pin markers (no invented duration) */}
              {dayExams.map((entry) => {
                const m = timeToMinutes(entry.time);
                if (m < startMinBound || m > endMinBound) return null;
                const top = (m - startMinBound) * PX_PER_MIN;
                return (
                  <div
                    key={`exam-pin:${entry.exam.id}`}
                    className="pointer-events-none absolute inset-x-1 z-20 flex items-center gap-1"
                    style={{ top }}
                    title={`${entry.time} · ${entry.subject.name} (${fmtTag(entry.exam)})`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full bg-exam" />
                    <span className="h-px flex-1 border-t border-dashed border-exam/70" />
                  </div>
                );
              })}

              {/* Current time line */}
              {isToday && showNowLine ? (
                <div
                  className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
                  style={{ top: nowTopPx }}
                >
                  <span className="-ml-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
                  <span className="h-[1.5px] flex-1 bg-accent" />
                </div>
              ) : null}

              {/* Positioned Occurrences */}
              {positioned.map((item) => {
                const { occurrence, startMin, endMin, lane, laneCount, hasOverlap, isPossibleDuplicate } = item;
                const top = Math.max(0, (startMin - startMinBound) * PX_PER_MIN) + 1;
                const rawHeight = (endMin - startMin) * PX_PER_MIN - 2;
                const height = Math.max(54, rawHeight);
                const widthPct = 100 / laneCount;
                const leftPct = lane * widthPct;
                const componentName = occurrence.componentLabel?.trim() || copy.componentKind[occurrence.componentKind];

                return (
                  <button
                    key={occurrence.key}
                    type="button"
                    onClick={() => onSelectOccurrence(occurrence)}
                    className={cn(
                      "absolute z-10 flex flex-col justify-between overflow-hidden rounded-md border border-border bg-bg px-2.5 py-2 text-left transition-colors hover:z-20 hover:border-text-muted hover:bg-surface-hover focus-visible:z-30",
                      occurrence.isCancelled ? "occurrence-cancelled hatch-left" : ""
                    )}
                    style={{
                      top,
                      height,
                      left: `calc(${leftPct}% + 3px)`,
                      width: `calc(${widthPct}% - 6px)`,
                      ...(occurrence.isCancelled
                        ? undefined
                        : { borderLeftColor: occurrence.subjectColor, borderLeftWidth: 3 })
                    }}
                    aria-label={`${occurrence.subjectName}, ${occurrence.startTime} to ${occurrence.endTime}, ${occurrence.roomLabel}${
                      occurrence.isCancelled ? ", cancelled" : ""
                    }${hasOverlap ? `, ${copy.week.overlapWarning}` : ""}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-mono text-[10px] leading-tight tabular-nums text-text-muted">
                          {occurrence.startTime}–{occurrence.endTime}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {occurrence.exceptionType ? (
                            <span
                              className={cn(
                                "tag px-1.5 py-0 text-[9px] leading-4",
                                EXCEPTION_TYPE_CLASS[occurrence.exceptionType]
                              )}
                            >
                              {copy.exceptionType[occurrence.exceptionType]}
                            </span>
                          ) : null}
                          {hasOverlap || isPossibleDuplicate ? (
                            <span
                              className="shrink-0 text-status-warn-ink"
                              title={isPossibleDuplicate ? copy.week.possibleDuplicate : copy.week.overlapWarning}
                            >
                              <AlertTriangle size={11} aria-hidden="true" />
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <p
                        className="mt-1 line-clamp-2 text-xs font-semibold leading-[1.28] text-text"
                        title={occurrence.subjectName}
                      >
                        {occurrence.subjectName}
                      </p>
                    </div>
                    <div className="min-w-0 pt-1">
                      <div className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] leading-tight text-text-muted">
                        <span className="inline-flex shrink-0 items-center gap-0.5">
                          <MapPin size={9} aria-hidden="true" />
                          {occurrence.roomLabel}
                        </span>
                        <span className="truncate opacity-85">{componentName}</span>
                      </div>
                      {occurrence.professorName &&
                      occurrence.professorName.toLowerCase() !== componentName.toLowerCase() &&
                      height >= 84 ? (
                        <p
                          className="mt-0.5 truncate font-mono text-[10px] leading-tight text-text-muted/80"
                          title={occurrence.professorName}
                        >
                          {occurrence.professorName}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
