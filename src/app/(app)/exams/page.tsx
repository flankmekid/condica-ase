"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Calculator,
  CalendarClock,
  Flag,
  GraduationCap,
  Lock,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ExamModal } from "@/components/exams/ExamModal";
import { GradeCalculatorDrawer } from "@/components/exams/GradeCalculatorDrawer";
import { SuggestCorrectionModal } from "@/components/SuggestCorrectionModal";
import { formatGroupFull } from "@/lib/groups";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { AnimatedNumber, ScrollBatchContainer } from "@/components/Reveal";
import { useToast } from "@/components/ToastProvider";
import {
  buttonClass,
  cn,
  EmptyState,
  FormError,
  MetaSlash,
  PageHeader,
  PageLoader,
  Spinner
} from "@/components/ui";
import { personalGradeSchema } from "@/lib/validation";
import { getErrorMessage } from "@/lib/errors";
import {
  formatExamTag,
  formatGrade,
  subjectCreditWeight,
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

function MyGradeModal({
  entry,
  userId,
  onClose,
  onSaved
}: {
  entry: ExamEntry;
  userId: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [grade, setGrade] = useState(
    entry.exam.obtained_grade === null ? "" : String(entry.exam.obtained_grade)
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = personalGradeSchema.safeParse({ obtained_grade: grade });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Enter a grade between 0 and 10.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (parsed.data.obtained_grade !== null) {
        const { error } = await supabase.from("user_exam_grades").upsert(
          {
            user_id: userId,
            exam_id: entry.exam.id,
            obtained_grade: parsed.data.obtained_grade
          },
          { onConflict: "user_id,exam_id" }
        );
        if (error) {
          throw new Error(error.message);
        }
        notify(`${entry.subject.name}: saved grade ${parsed.data.obtained_grade.toFixed(2)}.`);
      } else {
        const { error } = await supabase
          .from("user_exam_grades")
          .delete()
          .eq("user_id", userId)
          .eq("exam_id", entry.exam.id);
        if (error) {
          throw new Error(error.message);
        }
        notify(`${entry.subject.name}: grade cleared.`);
      }
      await onSaved();
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      dismissible={!saving}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title="My grade"
      description={`${entry.subject.name} / ${formatExamTag(entry.exam)} — private to your account.`}
      size="sm"
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="my-grade-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner size={15} /> : null}
            Save grade
          </button>
        </>
      }
    >
      <form id="my-grade-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-3" noValidate>
        <div>
          <label htmlFor="my-grade-input" className="label">
            obtained grade (0–10)
          </label>
          <input
            id="my-grade-input"
            type="number"
            inputMode="decimal"
            min={0}
            max={10}
            step={0.01}
            className="input font-mono text-lg tabular-nums"
            value={grade}
            onChange={(event) => setGrade(event.target.value)}
            placeholder="Leave empty to clear"
            data-autofocus
            disabled={saving}
          />
          <p className="hint">Only you can see this grade. It feeds your pass math and Grade calculator.</p>
        </div>
        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}

function ExamNote({ text }: { text: string }) {
  const { mode } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 150 || text.split("\n").length > 3;
  return (
    <div className="mt-2 border-l border-exam-border pl-3 text-sm leading-6 text-text-secondary">
      <p className={cn("whitespace-pre-line lg:whitespace-normal", long && !expanded && "max-lg:line-clamp-3")}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className="min-h-11 text-xs font-medium text-accent-ink lg:hidden"
          aria-expanded={expanded}
          onClick={() => setExpanded(current => !current)}
        >
          {mode === "ro" ? (expanded ? "Mai puțin" : "Mai mult") : (expanded ? "Show less" : "Show more")}
        </button>
      )}
    </div>
  );
}

function ExamActionMenu({
  subjectName,
  online,
  editLabel,
  removeLabel,
  onEdit,
  onRemove
}: {
  subjectName: string;
  online: boolean;
  editLabel: string;
  removeLabel: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative lg:hidden">
      <button
        type="button"
        className={buttonClass("ghost", "sm", "btn-icon")}
        onClick={() => setOpen((current) => !current)}
        disabled={!online}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${subjectName}`}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 bottom-full z-40 mb-1 w-40 rounded-lg border border-border bg-surface p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
          >
            <Pencil size={13} aria-hidden="true" />
            {editLabel}
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs font-medium text-status-danger-ink hover:bg-surface-hover"
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
            {removeLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function ExamsPage() {
  const { activeGroup, canEdit, canBroadcast } = useGroup();
  const { copy, locale, formatExamTag: fmtTag } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalState, setModalState] = useState<ExamModalState | null>(null);
  const [gradeTarget, setGradeTarget] = useState<ExamEntry | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [suggestExamTarget, setSuggestExamTarget] = useState<{ entityId: string; label: string } | null>(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ExamEntry | null>(null);
  const [removing, setRemoving] = useState(false);
  const now = useNow();
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async (quiet = false) => {
    if (!groupId) {
      setLoading(false);
      return;
    }
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const schedule = await loadScheduleContext(supabase, user.id, groupId);
      setContext(schedule);
      setUserId(user.id);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, [groupId]);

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

  const timestamp = now?.getTime() ?? 0;
  const upcomingExams = useMemo(() => exams.filter((exam) => exam.timestamp >= timestamp), [exams, timestamp]);
  const pastExams = useMemo(() => exams.filter((exam) => exam.timestamp < timestamp).reverse(), [exams, timestamp]);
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

  const standing = useMemo(() => {
    if (!context) {
      return { recordedAvg: null as number | null, finalizedCount: 0, totalSubjectsWithExams: 0, atRiskCount: 0, bursaActive: 0, bursaSecured: 0 };
    }
    let weightedSum = 0;
    let totalCredits = 0;
    let finalizedCount = 0;
    let totalSubjectsWithExams = 0;
    let atRiskCount = 0;
    let bursaActive = 0;
    let bursaSecured = 0;
    for (const subject of context.subjects) {
      const summary = summariesBySubject.get(subject.id);
      if (!summary || !summary.hasExams) continue;
      totalSubjectsWithExams += 1;
      if (summary.passTone === "danger") {
        atRiskCount += 1;
      }
      if (summary.finalized && summary.totalWeight > 0) {
        finalizedCount += 1;
        const w = subjectCreditWeight(subject);
        weightedSum += summary.bankedPoints * w;
        totalCredits += w;
      }
      if (subject.bursa_enabled) {
        bursaActive += 1;
        const bursa = summarizeBursaTarget(summary, Number(subject.bursa_target));
        if (bursa.secured) {
          bursaSecured += 1;
        }
      }
    }
    return {
      recordedAvg: totalCredits > 0 ? weightedSum / totalCredits : null,
      finalizedCount,
      totalSubjectsWithExams,
      atRiskCount,
      bursaActive,
      bursaSecured
    };
  }, [context, summariesBySubject]);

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
        node: <span className="text-text-secondary">{copy.exams.obtained(formatGrade(entry.exam.obtained_grade))}</span>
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
    const hasRoomDetails = Boolean(room && (room.building || room.floor || room.address || room.notes));
    const hasBodyDetails = hasRoomDetails || Boolean(entry.exam.notes);
    const canModifyExam = canEdit || entry.subject.is_personal;

    const countdown = isPast ? (
      <span className="meta">
        {entry.days === 0 ? copy.exams.today : `${Math.abs(entry.days)} ${Math.abs(entry.days) === 1 ? copy.exams.dayAgo : copy.exams.daysAgo}`}
      </span>
    ) : (
      <span
        className={cn(
          "tag",
          entry.days <= 2 ? "tone-danger" : entry.days <= 7 ? "tone-warn" : "tone-exam"
        )}
      >
        {entry.days === 0
          ? copy.exams.today
          : entry.days === 1
            ? copy.exams.tomorrow
            : copy.exams.inDays(entry.days)}
      </span>
    );
    const isUrgent = !isPast && entry.days <= 2;
    const isSoon = !isPast && entry.days > 2 && entry.days <= 7;

    return (
      <article
        key={entry.exam.id}
        data-batch-item
        className={cn(
          isUrgent ? "exam-card" : "panel",
          "p-4 sm:p-5",
          isPast ? "opacity-75" : ""
        )}
        style={
          isUrgent
            ? undefined
            : {
                borderLeftColor: isSoon ? "var(--status-warn)" : entry.subject.color,
                borderLeftWidth: 3
              }
        }
      >
        <div className="lg:flex lg:gap-5">
          <div className="hidden w-[64px] shrink-0 text-right font-mono tabular-nums lg:block">
            {isPast ? (
                <>
                  <p className="text-lg font-semibold leading-none text-text-muted">
                    {entry.days === 0 ? entry.time : String(Math.abs(entry.days)).padStart(2, "0")}
                </p>
                <p className="mt-2 text-[10px] leading-none text-text-muted">
                    {entry.days === 0 ? copy.exams.today : Math.abs(entry.days) === 1 ? copy.exams.dayAgo : copy.exams.daysAgo}
                </p>
                </>
            ) : (
              <>
                <p className={cn("text-3xl font-semibold leading-none tracking-[-0.06em] sm:text-4xl", toneClass)}>
                  <AnimatedNumber
                    value={entry.days}
                    format={(n) => String(Math.round(n)).padStart(2, "0")}
                  />
                </p>
                <p className="mt-2 text-[10px] leading-none text-text-muted">
                  {entry.days === 1 ? copy.exams.dayOne : copy.exams.dayMany}
                </p>
              </>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col lg:block">
            <div className="contents lg:flex lg:items-start lg:justify-between lg:gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 lg:contents">
                  <span className="tag tag-square tone-exam">{fmtTag(entry.exam)}</span>
                  <div className="lg:hidden">{countdown}</div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.subject.color }}
                    aria-hidden="true"
                  />
                  <h2 className="min-w-0 text-lg font-semibold leading-tight tracking-[-0.025em] text-text">
                    {entry.subject.name}
                  </h2>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
                  <span>{formatDateMedium(entry.date, locale)}</span>
                  <MetaSlash />
                  <span>{entry.time}</span>
                  <MetaSlash />
                  {room ? (
                    <button
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className="inline-flex min-h-11 min-w-11 items-center gap-1 rounded px-1 font-mono lg:min-h-0 lg:min-w-0 font-semibold text-accent-ink hover:bg-surface-hover"
                      aria-haspopup="dialog"
                    >
                      <MapPin size={11} aria-hidden="true" />
                      {room.code}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} aria-hidden="true" />
                      {copy.exams.roomTbd}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5">
                  {gradeLineParts.map((part, index) => (
                    <Fragment key={part.key}>
                      {index > 0 ? (
                        <span className="text-text-muted" aria-hidden="true">
                          /
                        </span>
                      ) : null}
                      {part.node}
                    </Fragment>
                  ))}
                  {summary.totalWeight !== 100 ? (
                    <span className={cn("tag", summary.totalWeight === 0 ? "tone-warn" : "tone-muted")}>
                      {copy.exams.allocated(summary.totalWeight)}
                    </span>
                  ) : null}
                  {summary.missingWeightCount > 0 ? (
                    <span className="tag tone-warn">{copy.exams.weightMissing}</span>
                  ) : null}
                  {minNotMetLabel ? <span className="tag tone-danger">{minNotMetLabel}</span> : null}
                </div>
              </div>
              <div className="order-2 mt-3 flex shrink-0 flex-wrap items-center justify-end gap-1 lg:mt-0 lg:flex-nowrap">
                <button
                  type="button"
                  className={buttonClass("secondary", "sm", "mr-auto lg:mr-0")}
                  onClick={() => setGradeTarget(entry)}
                  disabled={!online}
                  aria-label={`${copy.exams.myGrade} · ${entry.subject.name}`}
                >
                  <Award size={13} aria-hidden="true" />
                  <span className="tabular-nums">
                    {entry.exam.obtained_grade !== null ? formatGrade(entry.exam.obtained_grade) : copy.exams.myGrade}
                  </span>
                </button>
                {!entry.subject.is_personal ? (
                  <button
                    type="button"
                    className={buttonClass("ghost", "sm", "btn-icon")}
                    onClick={() =>
                      setSuggestExamTarget({
                        entityId: entry.exam.id,
                        label: `${entry.subject.name} · ${fmtTag(entry.exam)} · ${formatDateMedium(entry.date, locale)} ${entry.time}`
                      })
                    }
                    disabled={!online}
                    title={copy.history.suggestCorrection}
                    aria-label={`${copy.history.suggestCorrection}: ${entry.subject.name}`}
                  >
                    <Flag size={14} aria-hidden="true" />
                  </button>
                ) : null}
                {canModifyExam ? (
                  <>
                    <div className="hidden items-center gap-1 lg:flex">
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
                    <ExamActionMenu
                      subjectName={entry.subject.name}
                      online={online}
                      editLabel={copy.exams.editExam}
                      removeLabel={copy.exams.removeExam}
                      onEdit={() => openEdit(entry.exam)}
                      onRemove={() => setRemoveTarget(entry)}
                    />
                  </>
                ) : null}
              </div>
            </div>

            {hasBodyDetails ? (
              <div className="mt-3 border-t border-exam-border pt-3 lg:mt-4 lg:pt-3.5 text-sm leading-6 text-text-secondary">
                {room && (room.building || room.floor || room.address) ? (
                  <p>
                    {[room.building, room.floor ? `${copy.exams.floor} ${room.floor}` : null, room.address]
                      .filter(Boolean)
                      .join(" / ")}
                  </p>
                ) : null}
                {room?.notes ? <p className="mt-1 text-xs leading-5 text-text-muted">{room.notes}</p> : null}
                {entry.exam.notes ? <ExamNote text={entry.exam.notes} /> : null}
              </div>
            ) : null}

            {!isPast ? (
              <div className="order-3 mt-2 flex flex-wrap items-center gap-2 lg:mt-3">
                <div className="hidden lg:contents">{countdown}</div>
                <span className="meta">
                  {copy.exams.updated} {formatTimestamp(entry.exam.updated_at, undefined, locale)}
                </span>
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
        label={copy.exams.label}
        title={copy.exams.title}
        meta={
          upcomingExams.length > 0 ? (
            <span className="tag tone-exam">
              {upcomingExams[0].days === 0
                ? copy.exams.nextExamToday
                : upcomingExams[0].days === 1
                  ? copy.exams.nextExamTomorrow
                  : copy.exams.nextExamInDays(upcomingExams[0].days)}
            </span>
          ) : (
            <span className="tag tone-muted">{copy.exams.nothingUpcoming}</span>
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
              {copy.exams.gradeCalculator}
            </button>
            {canEdit || context.subjects.some((subject) => subject.is_personal) ? (
              <button
                type="button"
                className={buttonClass("primary")}
                onClick={openAdd}
                disabled={!online || context.subjects.length === 0}
                title={context.subjects.length === 0 ? "Add a subject first." : undefined}
              >
                <Plus size={16} aria-hidden="true" />
                {copy.exams.addExam}
              </button>
            ) : null}
          </>
        }
      />

      {!online ? <p className="hint mb-4">Offline. Exam edits are locked until the connection returns.</p> : null}

      {exams.length > 0 ? (
        <section className="panel mb-6 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow inline-flex items-center gap-1.5">
                <Lock size={11} aria-hidden="true" />
                {copy.exams.standingEyebrow}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-2">
                <div>
                  <span className="font-mono text-3xl font-semibold tabular-nums text-text">
                    {standing.recordedAvg !== null ? standing.recordedAvg.toFixed(2) : "—"}
                  </span>
                  <span className="ml-2 font-mono text-xs text-text-muted">{copy.exams.recordedAvg}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="tag tone-muted">
                    {copy.exams.subjectsGraded(standing.finalizedCount, standing.totalSubjectsWithExams)}
                  </span>
                  {standing.bursaActive > 0 ? (
                    <span className="tag tone-accent">
                      {copy.exams.bursaStatus(standing.bursaSecured, standing.bursaActive)}
                    </span>
                  ) : null}
                  {standing.atRiskCount > 0 ? (
                    <span className="tag tone-danger">
                      {copy.exams.atRiskCount(standing.atRiskCount)}
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 font-mono text-[11px] text-text-muted">{copy.exams.privateStandingNote}</p>
            </div>
            <button
              type="button"
              className={buttonClass("secondary", "sm")}
              onClick={() => setCalculatorOpen(true)}
            >
              <Calculator size={15} aria-hidden="true" />
              {copy.exams.openSimulator}
            </button>
          </div>
        </section>
      ) : null}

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
        <ScrollBatchContainer className="space-y-8" deps={[upcomingExams.length, pastExams.length]}>
          {upcomingExams.length > 0 ? (
            <section>
              <h2 className="section-heading mb-3">
                <span className="index">{copy.exams.upcoming}</span>
                <span className="slash" aria-hidden="true">
                  /
                </span>
                <span>
                  {upcomingExams.length}{" "}
                  {upcomingExams.length === 1 ? copy.today.examOne : copy.today.examMany}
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
                <span className="index">{copy.exams.past}</span>
                <span className="slash" aria-hidden="true">
                  /
                </span>
                <span>
                  {pastExams.length} {pastExams.length === 1 ? copy.today.examOne : copy.today.examMany}
                </span>
              </h2>
              <div className="space-y-3">{pastExams.map((exam) => renderExamCard(exam, true))}</div>
            </section>
          ) : null}
        </ScrollBatchContainer>
      )}

      {modalState && userId && groupId ? (
        <ExamModal
          exam={modalState.exam}
          subjects={canEdit ? context.subjects : context.subjects.filter((subject) => subject.is_personal)}
          rooms={context.rooms}
          groupId={groupId}
          canEditGroup={canEdit}
          canBroadcast={canBroadcast}
          seriesName={activeGroup?.series}
          userId={userId}
          onClose={() => setModalState(null)}
          onSaved={async () => {
            setModalState(null);
            await load(true);
          }}
        />
      ) : null}

      {gradeTarget && userId ? (
        <MyGradeModal
          entry={gradeTarget}
          userId={userId}
          onClose={() => setGradeTarget(null)}
          onSaved={async () => {
            setGradeTarget(null);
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

      {suggestExamTarget && groupId && userId ? (
        <SuggestCorrectionModal
          groupId={groupId}
          groupLabel={activeGroup ? formatGroupFull(activeGroup) : copy.subjects.shared}
          userId={userId}
          initialEntityType="exam"
          initialEntityId={suggestExamTarget.entityId}
          initialTargetLabel={suggestExamTarget.label}
          onClose={() => setSuggestExamTarget(null)}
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

      {(() => {
        const selectedRoom = selectedRoomId ? context.rooms.find((room) => room.id === selectedRoomId) ?? null : null;
        return selectedRoom ? (
          <Modal
            open
            onClose={() => setSelectedRoomId(null)}
            title={`${copy.rooms.roomOne} ${selectedRoom.code}`}
            size="sm"
          >
            <div className="space-y-2 text-sm text-text-secondary">
              <p>{selectedRoom.building || copy.rooms.buildingUnset}</p>
              <p>{selectedRoom.floor ? `${copy.rooms.floor} ${selectedRoom.floor}` : copy.rooms.floorUnset}</p>
              {selectedRoom.address ? <p>{selectedRoom.address}</p> : null}
              {selectedRoom.notes ? <p>{selectedRoom.notes}</p> : null}
            </div>
          </Modal>
        ) : null;
      })()}
    </>
  );
}
