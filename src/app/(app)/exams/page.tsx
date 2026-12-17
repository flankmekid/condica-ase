"use client";

import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  CalendarClock,
  GraduationCap,
  MapPin,
  Pencil,
  Plus,
  Trash2
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ExamModal } from "@/components/exams/ExamModal";
import { GradeCalculatorDrawer } from "@/components/exams/GradeCalculatorDrawer";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import {
  buttonClass,
  cn,
  EmptyState,
  MetaSlash,
  PageHeader,
  PageLoader
} from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import {
  formatExamTag,
  formatGrade,
  summarizeBursaTarget,
  summarizeSubjectGrades,
  type GradeTone,
  type SubjectGradeSummary
} from "@/lib/exams";
import { getAuthenticatedUser, loadScheduleContext, type ScheduleContext } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useNow } from "@/lib/useNow";
import {
  bucharestDateTimeParts,
  diffCalendarDays,
  formatDateMedium,
  formatTimestamp,
  todayInBucharest
} from "@/lib/time";
import type { ExamRow, SubjectRow } from "@/types/db";

type ExamEntry = {
  exam: ExamRow;
  subject: SubjectRow;
  date: string;
  time: string;
  timestamp: number;
  days: number;
};

type ExamModalState = {
  exam: ExamRow | null;
};

const GRADE_TONE_CLASS: Record<GradeTone, string> = {
  safe: "text-status-safe-ink",
  min: "text-status-warn-ink",
  avg: "text-accent-ink",
  need: "text-text-secondary",
  danger: "text-status-danger-ink",
  graded: "text-text-secondary",
  warning: "text-text-muted"
};

export default function ExamsPage() {
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalState, setModalState] = useState<ExamModalState | null>(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ExamEntry | null>(null);
  const [removing, setRemoving] = useState(false);
  const now = useNow();
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const schedule = await loadScheduleContext(supabase, user.id);
      setContext(schedule);
      setUserId(user.id);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const today = now ? todayInBucharest(now) : "";
  const exams = useMemo<ExamEntry[]>(() => {
    if (!context || !today) {
      return [];
    }
    const subjectById = new Map(context.subjects.map((subject) => [subject.id, subject]));
    const entries: ExamEntry[] = [];
    for (const exam of context.exams) {
      const subject = subjectById.get(exam.subject_id);
      if (!subject) {
        continue;
      }
      const parts = bucharestDateTimeParts(exam.exam_at);
      entries.push({
        exam,
        subject,
        date: parts.date,
        time: parts.time,
        timestamp: new Date(exam.exam_at).getTime(),
        days: diffCalendarDays(parts.date, today)
      });
    }
    return entries.sort((left, right) => left.timestamp - right.timestamp);
  }, [context, today]);

  const upcomingExams = useMemo(() => exams.filter((exam) => exam.date >= today), [exams, today]);
  const pastExams = useMemo(() => exams.filter((exam) => exam.date < today).reverse(), [exams, today]);
  const summariesBySubject = useMemo(() => {
    const map = new Map<string, SubjectGradeSummary>();
    if (!context) {
      return map;
    }
    for (const subject of context.subjects) {
      map.set(
        subject.id,
        summarizeSubjectGrades(context.exams.filter((exam) => exam.subject_id === subject.id))
      );
    }
    return map;
  }, [context]);

  function openAdd() {
    if (!context || context.subjects.length === 0) {
      return;
    }
    setModalState({ exam: null });
  }

  function openEdit(exam: ExamRow) {
    setModalState({ exam });
  }

  async function handleRemoveExam() {
    if (!removeTarget || !userId) {
      return;
    }
    setRemoving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase
        .from("exams")
        .update({ deleted_at: new Date().toISOString(), updated_by: userId })
        .eq("id", removeTarget.exam.id);
      if (updateError) {
        throw new Error(updateError.message);
      }
      notify(`${removeTarget.subject.name}: exam removed from the calendar.`);
      setRemoveTarget(null);
      await load(true);
    } catch (removeError) {
      notify(getErrorMessage(removeError), "error");
    } finally {
      setRemoving(false);
    }
  }

  if (loading || !now) {
    return <PageLoader />;
  }

  if (error || !context) {
    return (
      <>
        <PageHeader index="04" label="exams" title="Sesiune" description="The exam calendar could not be loaded." />
        <EmptyState icon={AlertTriangle} title="Exams are out of reach." description={error ?? "Try again in a moment."}>
          <button type="button" className={buttonClass("secondary")} onClick={() => void load()}>
            Try again
          </button>
        </EmptyState>
      </>
    );
  }

  if (!context.semester) {
    return (
      <>
        <PageHeader
          index="04"
          label="exams"
          title="Sesiune"
          description="Exams live inside an active semester, alongside the subjects they belong to."
        />
        <EmptyState
          icon={GraduationCap}
          title="No active semester yet."
          description="Create and activate a semester in settings, then add subjects and their exam dates."
        >
          <Link href="/settings" className={buttonClass("secondary")}>
            Open settings
          </Link>
        </EmptyState>
      </>
    );
  }

  function renderExamCard(entry: ExamEntry, isPast: boolean) {
    const room = entry.exam.room_id
      ? context?.rooms.find((item) => item.id === entry.exam.room_id) ?? null
      : null;
    const summary =
      summariesBySubject.get(entry.subject.id) ?? summarizeSubjectGrades([entry.exam]);
    const bursa = entry.subject.bursa_enabled
      ? summarizeBursaTarget(summary, Number(entry.subject.bursa_target))
      : null;
    const toneClass =
      entry.days <= 2 ? "text-status-danger-ink" : entry.days <= 7 ? "text-status-warn-ink" : "text-status-track-ink";
    const showOwnObtained = entry.exam.obtained_grade !== null;
    const showSubjectPass = !(summary.finalized && showOwnObtained);
    const subjectExamCount = context?.exams.filter((exam) => exam.subject_id === entry.subject.id).length ?? 0;
    const showSubjectFinal = summary.finalized && subjectExamCount > 1 && summary.totalWeight > 0;
    const subjectAggregateLabel = summary.totalWeight === 100 ? "subject final" : "subject weighted";
    const minNotMetLabel =
      entry.exam.min_grade !== null &&
      entry.exam.obtained_grade !== null &&
      entry.exam.obtained_grade < entry.exam.min_grade
        ? `min ${formatGrade(entry.exam.min_grade)} not met`
        : null;
    const gradeLineParts: Array<{ key: string; node: ReactNode }> = [];
    if (entry.exam.obtained_grade !== null) {
      gradeLineParts.push({
        key: "obtained",
        node: <span className="text-text-secondary">obtained {formatGrade(entry.exam.obtained_grade)}</span>
      });
    }
    if (showSubjectPass) {
      gradeLineParts.push({
        key: "pass",
        node: <span className={GRADE_TONE_CLASS[summary.passTone]}>{summary.passPrimary}</span>
      });
      if (summary.passDetail) {
        gradeLineParts.push({
          key: "pass-detail",
          node: <span className="text-text-muted">{summary.passDetail}</span>
        });
      }
    }
    if (showSubjectFinal) {
      gradeLineParts.push({
        key: "subject-final",
        node: (
          <span className="text-text-secondary">
            {subjectAggregateLabel} {formatGrade(summary.bankedPoints)}
          </span>
        )
      });
    }
    if (bursa) {
      const bursaClass = bursa.secured
        ? "text-status-safe-ink"
        : !bursa.complete
          ? "text-text-muted"
          : bursa.possible
            ? "text-accent-ink"
            : "text-status-danger-ink";
      gradeLineParts.push({
        key: "bursa",
        node: <span className={bursaClass}>{bursa.message}</span>
      });
    }
    return (
      <article
        key={entry.exam.id}
        className={cn("panel p-4 sm:p-5", isPast ? "opacity-70" : "")}
        style={isPast ? undefined : { borderLeftColor: entry.subject.color, borderLeftWidth: 3 }}
      >
        <div className="flex gap-4 sm:gap-5">
          <div className="w-[64px] shrink-0 text-right font-mono tabular-nums">
            {isPast ? (
              <>
                <p className="text-2xl font-semibold leading-none tracking-[-0.05em] text-text-muted">
                  {String(Math.abs(entry.days)).padStart(2, "0")}
                </p>
                <p className="mt-2 text-[10px] leading-none text-text-muted">
                  {Math.abs(entry.days) === 1 ? "day ago" : "days ago"}
                </p>
              </>
            ) : (
              <>
                <p className={cn("text-4xl font-semibold leading-none tracking-[-0.06em]", toneClass)}>
                  {String(entry.days).padStart(2, "0")}
                </p>
                <p className="mt-2 text-[10px] leading-none text-text-muted">{entry.days === 1 ? "day" : "days"}</p>
              </>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="tag tag-square tone-accent">{formatExamTag(entry.exam)}</span>
                <h2 className="mt-2 text-lg font-semibold leading-tight tracking-[-0.025em] text-text">
                  {entry.subject.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
                  <span>{formatDateMedium(entry.date)}</span>
                  <MetaSlash />
                  <span>{entry.time}</span>
                  <MetaSlash />
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} aria-hidden="true" />
                    {room?.code || "room TBD"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5">
                  {gradeLineParts.map((part, index) => (
                    <Fragment key={part.key}>
                      {index > 0 ? (
                        <span className="text-text-muted" aria-hidden="true">
                          ·
                        </span>
                      ) : null}
                      {part.node}
                    </Fragment>
                  ))}
                  {summary.totalWeight !== 100 ? (
                    <span className={cn("tag", summary.totalWeight === 0 ? "tone-warn" : "tone-muted")}>
                      {summary.totalWeight}% allocated
                    </span>
                  ) : null}
                  {summary.missingWeightCount > 0 ? (
                    <span className="tag tone-warn">weight missing</span>
                  ) : null}
                  {minNotMetLabel ? <span className="tag tone-danger">{minNotMetLabel}</span> : null}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className={buttonClass("ghost", "sm", "btn-icon")}
                  onClick={() => openEdit(entry.exam)}
                  disabled={!online}
                  aria-label={`Edit exam for ${entry.subject.name}`}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={buttonClass("ghost", "sm", "btn-icon")}
                  onClick={() => setRemoveTarget(entry)}
                  disabled={!online}
                  aria-label={`Remove exam for ${entry.subject.name}`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 border-t border-border pt-4 text-sm leading-6 text-text-secondary">
              {room ? (
                <p>
                  {room.building ? `${room.building} · ` : ""}
                  {room.floor ? `floor ${room.floor}` : "floor not set"}
                  {room.address ? ` · ${room.address}` : ""}
                </p>
              ) : (
                <p className="text-text-muted">No room attached yet.</p>
              )}
              {room?.notes ? <p className="mt-1 text-xs leading-5 text-text-muted">{room.notes}</p> : null}
              {entry.exam.notes ? (
                <p className="mt-2 border-l border-border pl-3 text-sm leading-6 text-text-secondary">
                  {entry.exam.notes}
                </p>
              ) : null}
            </div>

            {!isPast ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "tag",
                    entry.days <= 2 ? "tone-danger" : entry.days <= 7 ? "tone-warn" : "tone-track"
                  )}
                >
                  {entry.days === 0 ? "today" : entry.days === 1 ? "tomorrow" : `in ${entry.days} days`}
                </span>
                <span className="meta">updated {formatTimestamp(entry.exam.updated_at)}</span>
              </div>
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <>
      <PageHeader
        index="04"
        label="exams"
        title="Sesiune"
        description="Every exam in one chronological line, with type, weight, passing math, and a credit-weighted projection."
        meta={
          upcomingExams.length > 0 ? (
            <span className="tag tone-accent">
              {upcomingExams[0].days === 0
                ? "next exam today"
                : upcomingExams[0].days === 1
                  ? "next exam tomorrow"
                  : `next exam in ${upcomingExams[0].days} days`}
            </span>
          ) : (
            <span className="tag tone-muted">nothing upcoming</span>
          )
        }
        actions={
          <>
            <button
              type="button"
              className={buttonClass("secondary")}
              onClick={() => setCalculatorOpen(true)}
            >
              <Calculator size={16} aria-hidden="true" />
              Grade calculator
            </button>
            <button
              type="button"
              className={buttonClass("primary")}
              onClick={openAdd}
              disabled={!online || context.subjects.length === 0}
              title={context.subjects.length === 0 ? "Add a subject first." : undefined}
            >
              <Plus size={16} aria-hidden="true" />
              Add exam
            </button>
          </>
        }
      />

      {!online ? <p className="hint mb-4">Offline. Exam edits are locked until the connection returns.</p> : null}

      {context.subjects.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No subjects to put on the calendar."
          description="Create a subject first, then come back and pin its exam dates, weights, and grading thresholds."
        >
          <Link href="/subjects" className={buttonClass("secondary")}>
            Go to subjects
          </Link>
        </EmptyState>
      ) : exams.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No exams scheduled yet."
          description="Add the first parțial, sesiune exam, verificare, or activitate and the countdown starts here."
        >
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={openAdd}
            disabled={!online || context.subjects.length === 0}
          >
            <Plus size={16} aria-hidden="true" />
            Add exam
          </button>
        </EmptyState>
      ) : (
        <div className="space-y-8">
          {upcomingExams.length > 0 ? (
            <section>
              <h2 className="section-heading mb-3">
                <span className="index">upcoming</span>
                <span className="slash" aria-hidden="true">
                  /
                </span>
                <span>
                  {upcomingExams.length} {upcomingExams.length === 1 ? "exam" : "exams"}
                </span>
              </h2>
              <div className="space-y-3">{upcomingExams.map((exam) => renderExamCard(exam, false))}</div>
            </section>
          ) : (
            <EmptyState
              icon={CalendarClock}
              title="Nothing upcoming."
              description="The next exam has not been scheduled yet. Add it whenever the date is announced."
            />
          )}

          {pastExams.length > 0 ? (
            <section>
              <h2 className="section-heading mb-3">
                <span className="index">past</span>
                <span className="slash" aria-hidden="true">
                  /
                </span>
                <span>
                  {pastExams.length} {pastExams.length === 1 ? "exam" : "exams"}
                </span>
              </h2>
              <div className="space-y-3">{pastExams.map((exam) => renderExamCard(exam, true))}</div>
            </section>
          ) : null}
        </div>
      )}

      {modalState && userId ? (
        <ExamModal
          exam={modalState.exam}
          subjects={context.subjects}
          rooms={context.rooms}
          userId={userId}
          onClose={() => setModalState(null)}
          onSaved={async () => {
            setModalState(null);
            await load(true);
          }}
        />
      ) : null}

      {calculatorOpen && userId ? (
        <GradeCalculatorDrawer
          subjects={context.subjects}
          exams={context.exams}
          userId={userId}
          onClose={() => setCalculatorOpen(false)}
          onChanged={() => load(true)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => {
          if (!removing) {
            setRemoveTarget(null);
          }
        }}
        onConfirm={handleRemoveExam}
        title="Remove this exam?"
        description={
          <p>
            The exam date, room, sitting note, weight, and grades for{" "}
            <strong className="text-text">{removeTarget?.subject.name}</strong> will be removed. The subject itself
            stays in place.
          </p>
        }
        confirmLabel="Remove exam"
        busy={removing}
      />
    </>
  );
}
