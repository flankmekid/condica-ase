"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck,
  CalendarPlus,
  Check,
  GraduationCap,
  MapPin,
  Minus,
  NotebookPen,
  Plus,
  X
} from "lucide-react";
import { DateInput } from "@/components/DateInput";
import { useGroup } from "@/components/GroupProvider";
import { InfoTip } from "@/components/InfoTip";
import { useI18n } from "@/components/LanguageProvider";
import { useMotion } from "@/components/MotionProvider";
import { useOnline } from "@/components/OfflineProvider";
import { AnimatedNumber } from "@/components/Reveal";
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
import { computeDayCombo, latestSessionLogsByComponent } from "@/lib/attendance";
import { saveSessionLog } from "@/lib/attendance-client";
import { getErrorMessage } from "@/lib/errors";
import { ATTENDANCE_STATUS_LABEL, EXCEPTION_TYPE_CLASS } from "@/lib/labels";
import { gsap, MOTION, playCheckinBurst, pulseElement, useGSAP } from "@/lib/motion";
import { getAuthenticatedUser, loadAttendanceLogs, loadScheduleContext, type ScheduleContext } from "@/lib/queries";
import { resolveOccurrences, weekParityForDate, type EffectiveOccurrence } from "@/lib/schedule";
import { isExamSessionMode } from "@/lib/semester";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useNow } from "@/lib/useNow";
import {
  addDays,
  bucharestDateTimeParts,
  diffCalendarDays,
  formatDateLong,
  formatDateMedium,
  formatDateShort,
  formatExamTime,
  todayInBucharest,
  weekNumberInSemester
} from "@/lib/time";
import type { AttendanceLogRow, ExamRow, RoomRow, SubjectRow } from "@/types/db";
import { semesterFormSchema } from "@/lib/validation";

const QUICK_LOGS = [
  { status: "present" as const, activeClass: "chip-active-safe", icon: Check },
  { status: "absent" as const, activeClass: "chip-active-danger", icon: X },
  { status: "no_sheet" as const, activeClass: "chip-active-warn", icon: Minus }
];

function FirstSemesterCard({ groupId, onCreated }: { groupId: string; onCreated: () => Promise<void> }) {
  const start = todayInBucharest();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(start);
  const [endDate, setEndDate] = useState(addDays(start, 120));
  const [examSessionStart, setExamSessionStart] = useState("");
  const [examSessionEnd, setExamSessionEnd] = useState("");
  const [parity, setParity] = useState<"odd" | "even">("odd");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = semesterFormSchema.safeParse({
      name,
      start_date: startDate,
      end_date: endDate,
      exam_session_start: examSessionStart,
      exam_session_end: examSessionEnd,
      first_week_parity: parity,
      is_active: true
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the semester details.");
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("semesters").insert({ ...parsed.data, group_id: groupId });
      if (error) {
        throw new Error(error.message);
      }
      notify("Semester created. The timetable is open.");
      await onCreated();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="tone-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-md border">
          <CalendarPlus size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-text">Start the first semester.</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-text-muted">
            The timetable needs an active semester before subjects, slots, and the odd/even week clock can begin.
          </p>
        </div>
      </div>
      <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <label htmlFor="first-semester-name" className="label">
            semester name
          </label>
          <input
            id="first-semester-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Semestrul I · 2026–2027"
            disabled={busy}
            required
          />
        </div>
        <div>
          <label htmlFor="first-semester-start" className="label">
            first day
          </label>
          <DateInput
            id="first-semester-start"
            value={startDate}
            onChange={setStartDate}
            disabled={busy}
            required
          />
        </div>
        <div>
          <label htmlFor="first-semester-end" className="label">
            last day
          </label>
          <DateInput
            id="first-semester-end"
            value={endDate}
            onChange={setEndDate}
            disabled={busy}
            required
          />
        </div>
        <div>
          <label htmlFor="first-semester-exam-start" className="label">
            exam session starts
          </label>
          <DateInput
            id="first-semester-exam-start"
            value={examSessionStart}
            onChange={setExamSessionStart}
            disabled={busy}
          />
        </div>
        <div>
          <label htmlFor="first-semester-exam-end" className="label">
            exam session ends
          </label>
          <DateInput
            id="first-semester-exam-end"
            value={examSessionEnd}
            onChange={setExamSessionEnd}
            disabled={busy}
          />
        </div>
        <div>
          <label htmlFor="first-semester-parity" className="label">
            first week is
          </label>
          <select
            id="first-semester-parity"
            className="select"
            value={parity}
            onChange={(event) => setParity(event.target.value === "even" ? "even" : "odd")}
            disabled={busy}
          >
            <option value="odd">odd week</option>
            <option value="even">even week</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className={buttonClass("primary", "md", "w-full sm:w-auto")} disabled={busy || !online}>
            {busy ? <Spinner /> : <Plus size={16} aria-hidden="true" />}
            Create active semester
          </button>
        </div>
        {formError ? (
          <div className="sm:col-span-2">
            <FormError message={formError} />
          </div>
        ) : null}
        {!online ? (
          <p className="hint sm:col-span-2">You are offline. Reconnect to create the semester.</p>
        ) : null}
      </form>
      <p className="hint mt-4">Breaks and later semesters live in settings.</p>
    </section>
  );
}

function OccurrenceCard({
  occurrence,
  today,
  existingLog,
  savingKey,
  online,
  juice,
  onQuickLog
}: {
  occurrence: EffectiveOccurrence;
  today: string;
  existingLog: AttendanceLogRow | null;
  savingKey: string | null;
  online: boolean;
  juice: { label: string; nonce: number } | null;
  onQuickLog: (occurrence: EffectiveOccurrence, status: "present" | "absent" | "no_sheet", existing: AttendanceLogRow | null) => void;
}) {
  const { copy } = useI18n();
  const { reducedMotion } = useMotion();
  const cardRef = useRef<HTMLElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const currentStatus = existingLog?.status ?? null;
  const componentName = occurrence.componentLabel?.trim() || copy.componentKind[occurrence.componentKind];
  const exceptionClass = occurrence.exceptionType ? EXCEPTION_TYPE_CLASS[occurrence.exceptionType] : "";
  const disabled = !online || savingKey !== null;

  useGSAP(
    () => {
      if (!juice) {
        return;
      }
      playCheckinBurst(cardRef.current, glowRef.current, popRef.current, reducedMotion);
    },
    { dependencies: [juice?.nonce, reducedMotion] }
  );

  return (
    <article
      ref={cardRef}
      data-today-card
      className={cn(
        "panel relative overflow-hidden p-4 sm:p-5",
        occurrence.isCancelled ? "occurrence-cancelled hatch-left" : ""
      )}
      style={occurrence.isCancelled ? undefined : { borderLeftColor: occurrence.subjectColor, borderLeftWidth: 3 }}
    >
      {juice ? (
        <>
          <span ref={glowRef} key={`${juice.nonce}-glow`} className="checkin-glow" aria-hidden="true" />
          <span ref={popRef} key={`${juice.nonce}-pop`} className="checkin-pop" aria-hidden="true">
            {juice.label}
          </span>
        </>
      ) : null}
      <div className="flex gap-3.5 sm:gap-4">
        <div className="w-[54px] shrink-0 font-mono tabular-nums sm:w-[66px]">
          <p className="text-[15px] font-medium leading-none text-text">{occurrence.startTime}</p>
          <p className="mt-2 text-[11px] leading-none text-text-muted">{occurrence.endTime}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold leading-tight tracking-[-0.025em] text-text">
                  {occurrence.subjectName}
                </h2>
                {occurrence.subjectIsPersonal ? <span className="tag tone-accent">personal</span> : null}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
                <span>{componentName}</span>
                <MetaSlash />
                <span>{occurrence.parity === "odd" ? copy.today.oddWeek : copy.today.evenWeek}</span>
              </div>
            </div>
            <span className="tag tone-muted shrink-0">
              <MapPin size={11} aria-hidden="true" />
              {occurrence.roomLabel}
            </span>
          </div>

          {occurrence.exceptionType || occurrence.isPersonalException ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {occurrence.exceptionType ? (
                <span className={cn("tag", exceptionClass)}>{copy.exceptionType[occurrence.exceptionType]}</span>
              ) : null}
              {occurrence.isPersonalException ? <span className="tag tone-accent">just for you</span> : null}
            </div>
          ) : null}

          {occurrence.exceptionReason ? (
            <p className="mt-3 border-l border-border pl-3 text-xs leading-5 text-text-muted">
              {occurrence.exceptionReason}
            </p>
          ) : null}

          {occurrence.isCancelled ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="meta">No attendance to log for this session.</span>
              <Link
                href={`/week`}
                className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-text-secondary hover:text-text"
              >
                {copy.today.viewWeek}
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">{copy.today.logLabel}</span>
                <Link
                  href={`/log?component=${occurrence.componentId}&date=${today}`}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                >
                  <NotebookPen size={13} aria-hidden="true" />
                  {copy.today.noteProof}
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:max-w-[360px]">
                {QUICK_LOGS.map((option) => {
                  const isActive = currentStatus === option.status;
                  const isSaving = savingKey === `${occurrence.key}:${option.status}`;
                  const Icon = option.icon;
                  const label = copy.attendanceStatus[option.status];
                  return (
                    <button
                      key={option.status}
                      type="button"
                      className={cn(
                        "chip min-h-11 w-full rounded-md px-2 text-xs whitespace-nowrap",
                        isActive ? option.activeClass : ""
                      )}
                      onClick={() => onQuickLog(occurrence, option.status, existingLog)}
                      disabled={disabled}
                      aria-pressed={isActive}
                      title={!online ? "Reconnect to log attendance" : undefined}
                    >
                      {isSaving ? (
                        <Spinner size={12} />
                      ) : isActive ? (
                        <Icon size={13} strokeWidth={2.5} aria-hidden="true" />
                      ) : null}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {occurrence.source === "makeup" ? (
            <p className="mt-3 font-mono text-[10px] leading-5 text-text-muted">
              make-up session added to the timetable
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

type TodayExamEntry = {
  exam: ExamRow;
  subject: SubjectRow;
  room: RoomRow | null;
  date: string;
  time: string;
  timestamp: number;
};

type TodayAgendaItem =
  | { kind: "class"; key: string; time: string; occurrence: EffectiveOccurrence }
  | { kind: "exam"; key: string; time: string; entry: TodayExamEntry };

function TodayExamCard({ entry }: { entry: TodayExamEntry }) {
  const { copy, formatExamTag: fmtTag } = useI18n();
  return (
    <article data-today-card className="exam-card relative overflow-hidden p-4 sm:p-5">
      <div className="flex gap-3.5 sm:gap-4">
        <div className="w-[54px] shrink-0 font-mono tabular-nums sm:w-[66px]">
          <p className="text-[15px] font-medium leading-none text-text">{entry.time}</p>
          <p className="mt-2 text-[11px] leading-none text-exam-ink">{copy.today.examOne}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold leading-tight tracking-[-0.025em] text-text">
                  {entry.subject.name}
                </h2>
                <span className="tag tag-square tone-exam">{fmtTag(entry.exam)}</span>
              </div>
              <p className="mt-1.5 font-mono text-[11px] leading-5 text-text-muted">
                {copy.today.examMeta} / {entry.time}
              </p>
            </div>
            <span className="tag tone-muted shrink-0">
              <MapPin size={11} aria-hidden="true" />
              {entry.room?.code || copy.exams.roomTbd}
            </span>
          </div>
          {entry.exam.notes ? (
            <p className="mt-3 border-l border-exam-border pl-3 text-xs leading-5 text-text-secondary">
              {entry.exam.notes}
            </p>
          ) : null}
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="meta">{copy.today.countedSeparately}</span>
            <Link
              href="/exams"
              className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-text-secondary hover:text-text"
            >
              {copy.today.openExams}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function TodayPage() {
  const { activeGroup, canEdit } = useGroup();
  const { copy, locale, formatExamTag: fmtTag } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [juice, setJuice] = useState<{ key: string; label: string; nonce: number } | null>(null);
  const now = useNow();
  const online = useOnline();
  const { notify } = useToast();
  const { reducedMotion } = useMotion();
  const gridRef = useRef<HTMLDivElement>(null);
  const comboBadgeRef = useRef<HTMLSpanElement>(null);
  const dayFcRef = useRef<HTMLSpanElement>(null);
  const prevComboRef = useRef<number | null>(null);
  const prevDayFcRef = useRef<boolean | null>(null);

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
      const [schedule, attendanceLogs] = await Promise.all([
        loadScheduleContext(supabase, user.id, groupId),
        loadAttendanceLogs(supabase, user.id)
      ]);
      setContext(schedule);
      setLogs(attendanceLogs);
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
  const semester = context?.semester ?? null;
  const activeBreak = useMemo(() => {
    if (!context || !today) {
      return null;
    }
    return context.breaks.find((item) => today >= item.start_date && today <= item.end_date) ?? null;
  }, [context, today]);

  const occurrences = useMemo(() => {
    if (!context || !context.semester || !userId || !today) {
      return [];
    }
    return resolveOccurrences({
      startDate: today,
      endDate: today,
      semester: context.semester,
      breaks: context.breaks,
      slots: context.slots,
      exceptions: context.exceptions,
      components: context.components,
      subjects: context.subjects,
      rooms: context.rooms,
      userId
    });
  }, [context, userId, today]);

  const sessionLogByComponent = useMemo(() => {
    if (!today) {
      return new Map<string, AttendanceLogRow>();
    }
    return latestSessionLogsByComponent(logs, today);
  }, [logs, today]);

  const dayCombo = useMemo(() => computeDayCombo(occurrences, logs), [occurrences, logs]);

  const examsToday = useMemo<TodayExamEntry[]>(() => {
    if (!context || !today) {
      return [];
    }
    const subjectById = new Map(context.subjects.map((subject) => [subject.id, subject]));
    const roomById = new Map(context.rooms.map((room) => [room.id, room]));
    const entries: TodayExamEntry[] = [];
    for (const exam of context.exams) {
      const parts = bucharestDateTimeParts(exam.exam_at);
      if (parts.date !== today) {
        continue;
      }
      const subject = subjectById.get(exam.subject_id);
      if (!subject) {
        continue;
      }
      entries.push({
        exam,
        subject,
        room: exam.room_id ? roomById.get(exam.room_id) ?? null : null,
        date: parts.date,
        time: parts.time || "--:--",
        timestamp: new Date(exam.exam_at).getTime()
      });
    }
    return entries.sort((left, right) => left.timestamp - right.timestamp);
  }, [context, today]);

  const agenda = useMemo<TodayAgendaItem[]>(() => {
    const items: TodayAgendaItem[] = [
      ...occurrences.map<TodayAgendaItem>((occurrence) => ({
        kind: "class",
        key: occurrence.key,
        time: occurrence.startTime,
        occurrence
      })),
      ...examsToday.map<TodayAgendaItem>((entry) => ({
        kind: "exam",
        key: `exam:${entry.exam.id}`,
        time: entry.time,
        entry
      }))
    ];
    return items.sort((left, right) => {
      const timeDifference = left.time.localeCompare(right.time);
      if (timeDifference !== 0) {
        return timeDifference;
      }
      if (left.kind !== right.kind) {
        return left.kind === "class" ? -1 : 1;
      }
      return left.key.localeCompare(right.key);
    });
  }, [occurrences, examsToday]);

  const nextExam = useMemo(() => {
    if (!context || !context.semester || !today) {
      return null;
    }
    const subjectById = new Map(context.subjects.map((subject) => [subject.id, subject]));
    const candidates: Array<{ exam: ExamRow; subject: SubjectRow; date: string; timestamp: number }> = [];
    for (const exam of context.exams) {
      const subject = subjectById.get(exam.subject_id);
      if (!subject) {
        continue;
      }
      const date = bucharestDateTimeParts(exam.exam_at).date;
      if (date >= today) {
        candidates.push({ exam, subject, date, timestamp: new Date(exam.exam_at).getTime() });
      }
    }
    candidates.sort((left, right) => left.timestamp - right.timestamp);
    const upcoming = candidates[0];
    if (!upcoming) {
      return null;
    }
    const days = diffCalendarDays(upcoming.date, today);
    if (days < 0 || days > 30) {
      return null;
    }
    const room = context.rooms.find((item) => item.id === upcoming.exam.room_id) ?? null;
    return { ...upcoming, days, room };
  }, [context, today]);

  useGSAP(
    () => {
      if (loading || !semester || !gridRef.current || reducedMotion) {
        return;
      }
      const cards = gridRef.current.querySelectorAll<HTMLElement>("[data-today-card]");
      const asides = gridRef.current.querySelectorAll<HTMLElement>("[data-today-aside]");
      if (cards.length > 0) {
        gsap.from(cards, {
          opacity: 0,
          y: 12,
          duration: MOTION.duration.editorial,
          ease: MOTION.ease.editorial,
          stagger: MOTION.stagger.list,
          clearProps: "opacity,transform"
        });
      }
      if (asides.length > 0) {
        gsap.from(asides, {
          opacity: 0,
          y: 12,
          duration: MOTION.duration.editorial,
          ease: MOTION.ease.editorial,
          stagger: MOTION.stagger.section,
          delay: 0.06,
          clearProps: "opacity,transform"
        });
      }
    },
    { scope: gridRef, dependencies: [loading, semester?.id, reducedMotion] }
  );

  useGSAP(
    () => {
      const prev = prevComboRef.current;
      prevComboRef.current = dayCombo.current;
      if (prev !== null && dayCombo.current > prev) {
        pulseElement(comboBadgeRef.current, { scale: 1.16, reduced: reducedMotion });
      }
    },
    { dependencies: [dayCombo.current, reducedMotion] }
  );

  useGSAP(
    () => {
      const prev = prevDayFcRef.current;
      prevDayFcRef.current = dayCombo.dayFc;
      if (prev === false && dayCombo.dayFc) {
        pulseElement(dayFcRef.current, { scale: 1.2, reduced: reducedMotion });
      }
    },
    { dependencies: [dayCombo.dayFc, reducedMotion] }
  );

  async function handleQuickLog(
    occurrence: EffectiveOccurrence,
    status: "present" | "absent" | "no_sheet",
    existing: AttendanceLogRow | null
  ) {
    if (!userId || !online || !today) {
      return;
    }
    if (status === "present" && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(15);
    }
    setSavingKey(`${occurrence.key}:${status}`);
    try {
      const supabase = getSupabaseBrowserClient();
      const sourceType =
        existing?.source_type ?? (occurrence.source === "makeup" ? "makeup" : "regular");
      const saved = await saveSessionLog(supabase, {
        id: existing?.id ?? crypto.randomUUID(),
        userId,
        componentId: occurrence.componentId,
        sessionDate: today,
        status,
        sourceType,
        slotId: occurrence.slotId ?? existing?.slot_id ?? null,
        exceptionId: occurrence.exceptionId ?? existing?.exception_id ?? null,
        guestGroupCode: existing?.guest_group_code ?? null,
        note: existing?.note ?? null
      });
      const nextLogs = [saved, ...logs.filter((log) => log.id !== saved.id)];
      setLogs(nextLogs);
      if (status === "present") {
        const combo = computeDayCombo(occurrences, nextLogs);
        setJuice({
          key: occurrence.key,
          label: combo.current > 1 ? `${combo.current}x` : "+1",
          nonce: Date.now()
        });
      }
      notify(`${occurrence.subjectName}: ${ATTENDANCE_STATUS_LABEL[status].toLowerCase()}.`);
    } catch (logError) {
      notify(getErrorMessage(logError), "error");
    } finally {
      setSavingKey(null);
    }
  }

  if (loading || !now) {
    return <PageLoader />;
  }

  if (error || !context) {
    return (
      <>
        <PageHeader index="01" label="today" title="Today" description="The page could not be loaded." />
        <EmptyState icon={AlertTriangle} title="Today is out of reach." description={error ?? "Try again in a moment."}>
          <button type="button" className={buttonClass("secondary")} onClick={() => void load()}>
            Try again
          </button>
        </EmptyState>
      </>
    );
  }

  const todayDate = todayInBucharest(now);
  const todayParity = semester ? weekParityForDate(semester, todayDate) : null;
  const weekNumber = semester ? weekNumberInSemester(semester.start_date, todayDate) : null;
  const examSessionActive = semester ? isExamSessionMode(semester, todayDate) : false;

  if (!semester || !userId) {
    return (
      <>
        <PageHeader
          index="01"
          label="today"
          title={formatDateLong(todayDate)}
          description={
            canEdit
              ? "No active semester yet. Create the first one to open the timetable."
              : "No active semester yet. Your Șef de grupă or an Editor will set up the semester soon."
          }
        />
        {canEdit && groupId ? (
          <FirstSemesterCard groupId={groupId} onCreated={() => load()} />
        ) : (
          <EmptyState
            icon={CalendarPlus}
            title="Waiting for the active semester."
            description="Once your Șef de grupă activates the semester and adds classes, your daily agenda will show up here automatically."
          />
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        index="01"
        label={copy.today.label}
        title={formatDateLong(todayDate, locale)}
        description={
          examSessionActive
            ? `${semester.name} / ${copy.today.examSessionTag}`
            : activeBreak
              ? `${semester.name} / ${activeBreak.label}`
              : semester.name
        }
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            {examSessionActive ? (
              <span className="tag tone-exam">{copy.today.examSessionTag}</span>
            ) : (
              <>
                {todayParity ? (
                  <span className="tag tone-accent">
                    {todayParity === "odd" ? copy.today.oddWeek : copy.today.evenWeek}
                  </span>
                ) : null}
                {weekNumber !== null && weekNumber >= 1 ? (
                  <span className="tag tone-muted">
                    {copy.today.weekWord} {weekNumber}
                  </span>
                ) : null}
              </>
            )}
          </div>
        }
      />

      <div ref={gridRef} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-heading">
              <span className="index">{copy.today.agenda}</span>
              <span className="slash" aria-hidden="true">
                /
              </span>
              <span>
                {occurrences.length} {occurrences.length === 1 ? copy.today.classOne : copy.today.classMany}
                {examsToday.length > 0
                  ? ` / ${examsToday.length} ${examsToday.length === 1 ? copy.today.examOne : copy.today.examMany}`
                  : ""}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {dayCombo.total > 0 ? (
                <span className="meta inline-flex items-center gap-1.5">
                  <span>
                    {dayCombo.logged}/{dayCombo.total} {copy.today.logged}
                  </span>
                  {dayCombo.current > 0 ? (
                    <InfoTip tip={copy.arcadeTips.combo}>
                      <span ref={comboBadgeRef} className="tag tag-square streak-pill">{dayCombo.current}x COMBO</span>
                    </InfoTip>
                  ) : null}
                </span>
              ) : null}
              {dayCombo.dayFc ? (
                <InfoTip tip={copy.arcadeTips.dayFc}>
                  <span ref={dayFcRef} className="tag rank-fc">{copy.today.dayFullCombo}</span>
                </InfoTip>
              ) : null}
              <Link
                href="/week"
                className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text"
              >
                {copy.today.openWeek}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {agenda.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title={examSessionActive ? "No classes or exams today." : "No sessions today."}
              description={
                activeBreak
                  ? `Today is inside ${activeBreak.label}. Make-ups and moved classes still appear here when they land.`
                  : examSessionActive
                    ? "Regular classes stop at the semester cutoff. Scheduled exams still appear here on their day."
                    : "The timetable is clear. Check the week to see what is coming."
              }
            >
              <Link href="/week" className={buttonClass("secondary")}>
                View the week
              </Link>
            </EmptyState>
          ) : (
            <div className="space-y-3">
              {agenda.map((item) =>
                item.kind === "exam" ? (
                  <TodayExamCard key={item.key} entry={item.entry} />
                ) : (
                  <OccurrenceCard
                    key={item.key}
                    occurrence={item.occurrence}
                    today={todayDate}
                    existingLog={sessionLogByComponent.get(item.occurrence.componentId) ?? null}
                    savingKey={savingKey}
                    online={online}
                    juice={juice?.key === item.key ? { label: juice.label, nonce: juice.nonce } : null}
                    onQuickLog={(occurrence, status, existing) =>
                      void handleQuickLog(occurrence, status, existing)
                    }
                  />
                )
              )}
            </div>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-8 xl:self-start">
          {nextExam ? (
            <section data-today-aside className="exam-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow text-exam-ink">{copy.today.nextExam}</p>
                  <h2 className="mt-2 text-lg font-semibold leading-tight tracking-[-0.025em] text-text">
                    {nextExam.subject.name}
                  </h2>
                  <span className="tag tag-square tone-exam mt-2">{fmtTag(nextExam.exam)}</span>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-4xl font-semibold leading-none tracking-[-0.05em] text-exam-ink">
                    <AnimatedNumber
                      value={nextExam.days}
                      format={(n) => String(Math.round(n)).padStart(2, "0")}
                    />
                  </p>
                  <p className="mt-1 text-[10px] text-text-muted">
                    {nextExam.days === 1 ? copy.exams.dayOne : copy.exams.dayMany}
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-exam-border pt-4 text-sm text-text-secondary">
                <p className="flex items-center gap-2">
                  <GraduationCap size={15} className="text-exam-ink" aria-hidden="true" />
                  {formatDateMedium(nextExam.date, locale)} / {formatExamTime(nextExam.exam.exam_at, locale)}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin size={15} className="text-exam-ink" aria-hidden="true" />
                  {nextExam.room?.code || nextExam.exam.notes || copy.exams.roomTbd}
                </p>
              </div>
              {nextExam.room?.code && nextExam.exam.notes ? (
                <p className="mt-3 line-clamp-2 text-xs leading-5 text-text-muted">{nextExam.exam.notes}</p>
              ) : null}
              <div className="mt-4">
                <span className="tag tone-exam">
                  {nextExam.days === 0
                    ? copy.exams.today
                    : nextExam.days === 1
                      ? copy.exams.tomorrow
                      : copy.exams.inDays(nextExam.days)}
                </span>
              </div>
            </section>
          ) : null}

          <section data-today-aside className="panel p-5">
            <p className="eyebrow">{copy.today.activeSemester}</p>
            <h2 className="mt-2 text-base font-semibold leading-snug tracking-[-0.02em] text-text">{semester.name}</h2>
            <p className="mt-1 font-mono text-[11px] leading-5 text-text-muted">
              {formatDateShort(semester.start_date, locale)} — {formatDateShort(semester.end_date, locale)}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {examSessionActive ? (
                <span className="tag tone-exam">{copy.today.examSessionTag}</span>
              ) : activeBreak ? (
                <span className="tag tone-accent">
                  {copy.week.breakLabel} / {activeBreak.label}
                </span>
              ) : todayDate < semester.start_date ? (
                <span className="tag tone-muted">starts {formatDateShort(semester.start_date, locale)}</span>
              ) : (
                <>
                  <span className="tag tone-accent">
                    {todayParity === "odd" ? copy.today.oddWeek : copy.today.evenWeek}
                  </span>
                  {weekNumber !== null && weekNumber >= 1 ? (
                    <span className="tag tone-muted">
                      {copy.today.weekWord} {weekNumber}
                    </span>
                  ) : null}
                </>
              )}
            </div>
            <Link
              href="/week"
              className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-text"
            >
              {copy.today.thisWeeksGrid}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </section>

          <section data-today-aside className="panel-quiet p-5">
            <p className="eyebrow">{copy.today.shorthand}</p>
            <p className="mt-2 text-xs leading-5 text-text-muted">{copy.today.shorthandBody}</p>
          </section>
        </aside>
      </div>
    </>
  );
}
