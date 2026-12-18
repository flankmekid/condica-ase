"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { MobileRouteFooter } from "@/components/MobileRouteFooter";
import { cn } from "@/components/ui";
import { formatDateLong, formatDateShort, formatWeekdayShort, formatWeekRange } from "@/lib/time";

type DaySummary = {
  date: string;
  classes: number;
  exams: number;
  fullCombo: boolean;
};

export function MobileWeekNavigator({
  days,
  today,
  selectedDay,
  onShiftWeek,
  onCurrentWeek,
  onSelectDay
}: {
  days: DaySummary[];
  today: string;
  selectedDay: string;
  onShiftWeek: (step: number) => void;
  onCurrentWeek: () => void;
  onSelectDay: (date: string) => void;
}) {
  const { copy, locale } = useI18n();
  if (!days.length) return null;

  const start = days[0].date;
  const end = days[days.length - 1].date;
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const startLabel = formatDateShort(start, locale);
  const endLabel = formatDateShort(end, locale);
  const dateRange = `${startLabel}${sameYear ? "" : ` ${start.slice(0, 4)}`} – ${endLabel}${sameYear ? "" : ` ${end.slice(0, 4)}`}`;
  const arrowClass = "flex min-h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-secondary hover:bg-surface-hover focus-visible:outline-offset-[-2px]";

  return (
    <MobileRouteFooter>
      <nav className="week-temporal-nav border-t border-border bg-surface lg:hidden" aria-label={copy.week.temporalNavigation}>
        <div className="mx-auto max-w-2xl">
          <div className="flex min-w-0 items-center gap-0.5 border-b border-border">
            <button type="button" className={arrowClass} onClick={() => onShiftWeek(-1)} aria-label={copy.week.previousWeek}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1 text-center font-mono text-xs font-medium leading-tight text-text">
              <span className="sr-only">{sameYear ? formatWeekRange(start, end, locale) : dateRange}</span>
              <span className="block" aria-hidden="true">{dateRange}</span>
            </div>
            <button type="button" className={arrowClass} onClick={() => onShiftWeek(1)} aria-label={copy.week.nextWeek}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="min-h-11 min-w-11 max-w-[6rem] shrink-0 rounded-md px-2 text-xs font-semibold leading-tight text-accent-ink hover:bg-surface-hover focus-visible:outline-offset-[-2px]"
              onClick={onCurrentWeek}
            >
              {copy.week.thisWeek}
            </button>
          </div>
          <div className="grid grid-cols-7" role="group" aria-label={copy.week.selectDay}>
            {days.map(({ date, classes, exams, fullCombo }, index) => {
              const isSelected = date === selectedDay;
              const isToday = date === today;
              const description = [
                formatDateLong(date, locale),
                `${classes} ${classes === 1 ? copy.today.classOne : copy.today.classMany}`,
                `${exams} ${exams === 1 ? copy.today.examOne : copy.today.examMany}`,
                fullCombo ? copy.today.dayFullCombo : null
              ].filter(Boolean).join(", ");
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={description}
                  aria-current={isToday ? "date" : undefined}
                  aria-pressed={isSelected}
                  aria-controls="week-day-schedule"
                  title={description}
                  onClick={() => onSelectDay(date)}
                  onKeyDown={(event) => {
                    const targetIndex = event.key === "ArrowLeft" ? Math.max(0, index - 1)
                      : event.key === "ArrowRight" ? Math.min(days.length - 1, index + 1)
                        : event.key === "Home" ? 0
                          : event.key === "End" ? days.length - 1 : null;
                    if (targetIndex === null) return;
                    event.preventDefault();
                    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button");
                    buttons?.[targetIndex]?.focus();
                    onSelectDay(days[targetIndex].date);
                  }}
                  className={cn(
                    "week-temporal-day flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border py-1 text-center transition-colors focus-visible:outline-offset-[-2px]",
                    isSelected ? "border-accent bg-accent-soft text-text" : "border-transparent text-text-secondary hover:bg-surface-hover"
                  )}
                >
                  <span className="font-mono text-[10px] leading-none">{formatWeekdayShort(date, locale)}</span>
                  <span className={cn("font-mono text-sm font-medium leading-4 tabular-nums", isToday && "text-accent-ink underline decoration-2 underline-offset-2")}>
                    {date.slice(8, 10)}
                  </span>
                  <span className="flex h-1.5 items-center justify-center gap-1" aria-hidden="true">
                    {classes > 0 ? <span className="h-1 w-1 rounded-full bg-text-muted" /> : null}
                    {exams > 0 ? <span className="h-1.5 w-1.5 rotate-45 rounded-[1px] bg-exam-ink" /> : null}
                    {fullCombo ? <span className="day-fc-mark h-0.5 w-2 rounded-full" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </MobileRouteFooter>
  );
}
