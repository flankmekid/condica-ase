"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { cn } from "@/components/ui";
import { computeDayCombo, isSessionStatus } from "@/lib/attendance";
import type { EffectiveOccurrence } from "@/lib/schedule";
import { addDays, formatDateMedium, mondayOf } from "@/lib/time";
import type { AttendanceLogRow, SemesterRow } from "@/types/db";

type DayCellState =
  | "outside"
  | "future"
  | "no_classes"
  | "fc"
  | "attended"
  | "partial"
  | "missed"
  | "no_sheet"
  | "unlogged";

type DayCell = {
  date: string;
  state: DayCellState;
  scheduledCount: number;
  signed: number;
  missed: number;
  noSheet: number;
};

const CELL_CLASS: Record<DayCellState, string> = {
  outside: "opacity-0 pointer-events-none",
  future: "border-border/50 bg-bg/40",
  no_classes: "border-border/70 bg-bg",
  fc: "border-accent bg-accent/80",
  attended: "border-status-safe bg-status-safe/65",
  partial: "border-status-warn bg-status-warn/65",
  missed: "border-status-danger bg-status-danger/65",
  no_sheet: "border-status-track bg-status-track/55",
  unlogged: "border-dashed border-text-muted/60 bg-surface-hover/50"
};

export function AttendanceHeatmap({
  semester,
  occurrences,
  logs,
  today
}: {
  semester: SemesterRow;
  occurrences: EffectiveOccurrence[];
  logs: AttendanceLogRow[];
  today: string;
}) {
  const { copy, locale } = useI18n();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { weeks, cellsByDate } = useMemo(() => {
    const occByDate = new Map<string, EffectiveOccurrence[]>();
    for (const occ of occurrences) {
      if (occ.isCancelled) continue;
      const list = occByDate.get(occ.date);
      if (list) list.push(occ);
      else occByDate.set(occ.date, [occ]);
    }

    const logsByDate = new Map<string, AttendanceLogRow[]>();
    for (const log of logs) {
      if (!isSessionStatus(log.status)) continue;
      const list = logsByDate.get(log.session_date);
      if (list) list.push(log);
      else logsByDate.set(log.session_date, [log]);
    }

    const firstMonday = mondayOf(semester.start_date);
    const lastMonday = mondayOf(semester.end_date);
    const gridEnd = addDays(lastMonday, 6);

    const gridWeeks: DayCell[][] = [];
    const byDate = new Map<string, DayCell>();
    let cursor = firstMonday;

    while (cursor <= gridEnd && gridWeeks.length < 30) {
      const week: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const date = addDays(cursor, d);
        if (date < semester.start_date || date > semester.end_date) {
          week.push({ date, state: "outside", scheduledCount: 0, signed: 0, missed: 0, noSheet: 0 });
          continue;
        }
        const dayOccs = occByDate.get(date) ?? [];
        const dayLogs = logsByDate.get(date) ?? [];
        const combo = computeDayCombo(dayOccs, dayLogs);

        const signed = dayLogs.filter((l) => l.status === "present").length;
        const missed = dayLogs.filter((l) => l.status === "absent").length;
        const noSheet = dayLogs.filter((l) => l.status === "no_sheet").length;
        const scheduledCount = dayOccs.length;

        let state: DayCellState;
        if (combo.dayFc) {
          state = "fc";
        } else if (signed > 0 && missed === 0 && (date >= today || combo.pending === 0)) {
          state = "attended";
        } else if (signed > 0 && (missed > 0 || combo.pending > 0)) {
          state = "partial";
        } else if (missed > 0) {
          state = "missed";
        } else if (noSheet > 0) {
          state = "no_sheet";
        } else if (date > today) {
          state = "future";
        } else if (scheduledCount > 0) {
          state = "unlogged";
        } else {
          state = "no_classes";
        }

        const cell: DayCell = { date, state, scheduledCount, signed, missed, noSheet };
        week.push(cell);
        byDate.set(date, cell);
      }
      gridWeeks.push(week);
      cursor = addDays(cursor, 7);
    }

    return { weeks: gridWeeks, cellsByDate: byDate };
  }, [semester.start_date, semester.end_date, occurrences, logs, today]);

  const stateLabel: Record<DayCellState, string> = {
    outside: "",
    future: copy.attendance.heatmapLegendFuture,
    no_classes: copy.week.noSessions,
    fc: copy.attendance.heatmapLegendFc,
    attended: copy.attendance.heatmapLegendAttended,
    partial: copy.attendance.heatmapLegendPartial,
    missed: copy.attendance.heatmapLegendMissed,
    no_sheet: copy.attendance.heatmapLegendNoSheet,
    unlogged: copy.attendance.heatmapLegendUnlogged
  };

  const selectedCell = selectedDate ? cellsByDate.get(selectedDate) ?? null : null;

  return (
    <section className="panel mb-6 overflow-hidden">
      <details className="group" open>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 hover:bg-surface-hover sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-text">{copy.attendance.heatmapTitle}</h2>
            <p className="mt-0.5 text-xs text-text-muted">{copy.attendance.heatmapSubtitle}</p>
          </div>
          <ChevronDown size={16} className="shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>

        <div className="border-t border-border px-4 py-4 sm:px-5">
          <div className="overflow-x-auto pb-2">
            <div className="inline-flex gap-1.5">
              <div className="mr-1 grid grid-rows-7 gap-1.5 font-mono text-[10px] leading-none text-text-muted">
                {copy.datePicker.weekdaysShort.map((wd, idx) => (
                  <span key={`${wd}-${idx}`} className="flex h-3.5 items-center">
                    {idx % 2 === 0 ? wd : ""}
                  </span>
                ))}
              </div>
              {weeks.map((week, weekIdx) => (
                <div key={weekIdx} className="grid grid-rows-7 gap-1.5">
                  {week.map((cell) => {
                    const isSelected = selectedDate === cell.date;
                    const isToday = cell.date === today;
                    if (cell.state === "outside") {
                      return <span key={cell.date} className="h-3.5 w-3.5" aria-hidden="true" />;
                    }
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => setSelectedDate(cell.date)}
                        className={cn(
                          "h-3.5 w-3.5 rounded-[3px] border transition-transform hover:scale-110 focus-visible:scale-110",
                          CELL_CLASS[cell.state],
                          isToday ? "ring-1 ring-text ring-offset-1 ring-offset-surface" : "",
                          isSelected ? "ring-2 ring-accent ring-offset-1 ring-offset-surface" : ""
                        )}
                        aria-label={`${formatDateMedium(cell.date, locale)}: ${stateLabel[cell.state]}${
                          cell.signed > 0 ? `, ${cell.signed} signed` : ""
                        }${cell.missed > 0 ? `, ${cell.missed} missed` : ""}`}
                        title={`${formatDateMedium(cell.date, locale)} · ${stateLabel[cell.state]}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <p className="font-mono text-xs text-text-secondary">
              {selectedCell ? (
                <>
                  <span className="font-semibold text-text">{formatDateMedium(selectedCell.date, locale)}</span>
                  <span className="mx-1.5 text-text-muted">·</span>
                  <span>{stateLabel[selectedCell.state]}</span>
                  {selectedCell.signed > 0 ? (
                    <span className="ml-2 text-status-safe-ink">
                      {selectedCell.signed} {copy.attendanceStatus.present.toLowerCase()}
                    </span>
                  ) : null}
                  {selectedCell.missed > 0 ? (
                    <span className="ml-2 text-status-danger-ink">
                      {selectedCell.missed} {copy.attendanceStatus.absent.toLowerCase()}
                    </span>
                  ) : null}
                  {selectedCell.noSheet > 0 ? (
                    <span className="ml-2 text-status-track-ink">
                      {selectedCell.noSheet} {copy.attendanceStatus.no_sheet.toLowerCase()}
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="text-text-muted">{copy.attendance.heatmapEmpty}</span>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-text-muted">
              {(
                [
                  ["fc", copy.attendance.heatmapLegendFc],
                  ["attended", copy.attendance.heatmapLegendAttended],
                  ["partial", copy.attendance.heatmapLegendPartial],
                  ["missed", copy.attendance.heatmapLegendMissed],
                  ["unlogged", copy.attendance.heatmapLegendUnlogged]
                ] as const
              ).map(([state, label]) => (
                <span key={state} className="inline-flex items-center gap-1.5">
                  <span className={cn("h-2.5 w-2.5 rounded-[2px] border", CELL_CLASS[state])} aria-hidden="true" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}
