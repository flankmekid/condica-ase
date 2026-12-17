"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ExternalLink } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { cn } from "@/components/ui";
import {
  ACADEMIC_CALENDAR_SOURCE,
  ASE_ACADEMIC_CALENDAR_2026_2027,
  type AcademicCalendarCategory,
  type AcademicCalendarEvent
} from "@/lib/academic-calendar";
import { diffCalendarDays, formatDateShort, todayInBucharest } from "@/lib/time";

type FilterCategory = "all" | AcademicCalendarCategory;

const CATEGORY_TONE: Record<AcademicCalendarCategory, string> = {
  semester: "tone-accent",
  breaks: "tone-safe",
  exams: "tone-warn",
  finance: "tone-track",
  academic: "tone-muted"
};

function formatRange(event: AcademicCalendarEvent, locale: "ro-RO" | "en-GB"): string {
  const startYear = event.startDate.slice(0, 4);
  const endYear = event.endDate.slice(0, 4);
  if (event.startDate === event.endDate) {
    return `${formatDateShort(event.startDate, locale)} ${startYear}`;
  }
  if (startYear === endYear) {
    return `${formatDateShort(event.startDate, locale)} — ${formatDateShort(event.endDate, locale)} ${endYear}`;
  }
  return `${formatDateShort(event.startDate, locale)} ${startYear} — ${formatDateShort(event.endDate, locale)} ${endYear}`;
}

export function SettingsAcademicCalendar() {
  const { mode, locale } = useI18n();
  const isEn = mode === "en";
  const today = useMemo(() => todayInBucharest(), []);
  const [category, setCategory] = useState<FilterCategory>("all");
  const [upcomingOnly, setUpcomingOnly] = useState(true);

  const labels = useMemo(
    () =>
      isEn
        ? {
            title: `ASE Student Calendar · ${ACADEMIC_CALENDAR_SOURCE.year}`,
            description: `Key dates extracted from ${ACADEMIC_CALENDAR_SOURCE.decision} (vacations, exam sessions, scholarships, tuition, electives, Erasmus).`,
            upcomingOnly: "Upcoming & active",
            showAll: "Full year",
            activeNow: "active now",
            today: "today",
            inDays: (d: number) => `in ${d}d`,
            passed: "past",
            empty: "No events match this filter.",
            categories: {
              all: "All",
              semester: "Semesters",
              breaks: "Breaks",
              exams: "Exams",
              finance: "Scholarships & fees",
              academic: "Academic & Erasmus"
            } as Record<FilterCategory, string>
          }
        : {
            title: `Calendarul Studentului ASE · ${ACADEMIC_CALENDAR_SOURCE.year}`,
            description: `Repere oficiale din ${ACADEMIC_CALENDAR_SOURCE.decision}: vacanțe, sesiuni, verificări, burse, taxe, opționale și mobilități Erasmus.`,
            upcomingOnly: "Viitoare & în curs",
            showAll: "Tot anul",
            activeNow: "în curs",
            today: "azi",
            inDays: (d: number) => `în ${d}z`,
            passed: "trecut",
            empty: "Nu există evenimente pentru filtrul selectat.",
            categories: {
              all: "Toate",
              semester: "Semestre",
              breaks: "Vacanțe & libere",
              exams: "Examene",
              finance: "Burse & taxe",
              academic: "Academic & Erasmus"
            } as Record<FilterCategory, string>
          },
    [isEn]
  );

  const filtered = useMemo(() => {
    return ASE_ACADEMIC_CALENDAR_2026_2027.filter((event) => {
      if (category !== "all" && event.category !== category) {
        return false;
      }
      if (upcomingOnly && event.endDate < today) {
        return false;
      }
      return true;
    });
  }, [category, upcomingOnly, today]);

  const filterKeys: FilterCategory[] = ["all", "breaks", "exams", "finance", "semester", "academic"];

  return (
    <SettingsSection icon={CalendarDays} title={labels.title} description={labels.description}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Academic calendar categories">
          {filterKeys.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={category === key}
              onClick={() => setCategory(key)}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                category === key
                  ? "border-accent bg-accent-soft text-text"
                  : "border-border bg-bg text-text-muted hover:text-text"
              )}
            >
              {labels.categories[key]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setUpcomingOnly((prev) => !prev)}
          className="rounded-md border border-border bg-bg px-2.5 py-1.5 font-mono text-[11px] text-text-secondary transition-colors hover:border-accent hover:text-text"
        >
          {upcomingOnly ? labels.upcomingOnly : labels.showAll}
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="hint mt-4">{labels.empty}</p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-md border border-border bg-bg">
          {filtered.map((event) => {
            const isPast = event.endDate < today;
            const isActive = event.startDate <= today && today <= event.endDate;
            const daysAway = diffCalendarDays(event.startDate, today);
            const title = isEn ? event.titleEn : event.titleRo;
            const detail = isEn ? event.detailEn : event.detailRo;
            const portalHref = event.portal
              ? event.portal.includes("@")
                ? `mailto:${event.portal}`
                : `https://${event.portal}`
              : null;

            return (
              <li
                key={event.id}
                className={cn(
                  "flex flex-col gap-1.5 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4",
                  isPast && "opacity-60"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("tag", CATEGORY_TONE[event.category])}>
                      {labels.categories[event.category]}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-text-muted">
                      {formatRange(event, locale)}
                    </span>
                    {isActive ? (
                      <span className="tag tone-safe">{labels.activeNow}</span>
                    ) : !isPast && daysAway === 0 ? (
                      <span className="tag tone-accent">{labels.today}</span>
                    ) : !isPast && daysAway > 0 && daysAway <= 45 ? (
                      <span className="font-mono text-[10px] tabular-nums text-accent">
                        {labels.inDays(daysAway)}
                      </span>
                    ) : isPast ? (
                      <span className="font-mono text-[10px] text-text-muted">{labels.passed}</span>
                    ) : null}
                  </div>

                  <p className="mt-1 text-sm font-medium leading-5 text-text">{title}</p>
                  {detail ? <p className="mt-0.5 text-xs leading-5 text-text-muted">{detail}</p> : null}
                </div>

                {event.portal && portalHref ? (
                  <a
                    href={portalHref}
                    target={portalHref.startsWith("mailto:") ? undefined : "_blank"}
                    rel={portalHref.startsWith("mailto:") ? undefined : "noreferrer"}
                    className="inline-flex shrink-0 items-center gap-1 self-start rounded-md border border-border px-2 py-1 font-mono text-[10px] text-text-secondary transition-colors hover:border-accent hover:text-text"
                  >
                    {event.portal}
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </SettingsSection>
  );
}
