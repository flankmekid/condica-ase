"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  CalendarCheck,
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  GraduationCap,
  History,
  MapPin,
  Minus,
  NotebookPen,
  Plus,
  X
} from "lucide-react";
import { DateInput } from "@/components/DateInput";
import { useGroup } from "@/components/GroupProvider";
import { InfoTip } from "@/components/InfoTip";
import { Modal } from "@/components/Modal";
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
import { computeDayCombo, isSessionStatus, latestSessionLogsByComponent } from "@/lib/attendance";
import { deleteAttendanceLog, saveSessionLog } from "@/lib/attendance-client";
import { getErrorMessage } from "@/lib/errors";
import { ATTENDANCE_STATUS_CLASS, EXCEPTION_TYPE_CLASS } from "@/lib/labels";
import { playCheckinBurst, pulseElement, useGSAP } from "@/lib/motion";
import { getAuthenticatedUser, loadAttendanceLogs, loadScheduleContext, type ScheduleContext } from "@/lib/queries";
import { resolveOccurrences, weekParityForDate, type EffectiveOccurrence } from "@/lib/schedule";
import { isExamSessionMode, isInExamSessionWindow } from "@/lib/semester";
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
  formatTimestamp,
  timeInBucharest,
  timeToMinutes,
  todayInBucharest,
  vacationBreakForWeek,
  weekNumberInSemester
} from "@/lib/time";
import type { AttendanceLogRow, ChangeLogRow, ExamRow, ProfileRow, RoomRow, SubjectRow } from "@/types/db";
import { semesterFormSchema } from "@/lib/validation";

type RecentChangeItem = {
  entry: ChangeLogRow;
  actor: string;
  headline: string;
};

function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(1, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) {
    return `${mins}m`;
  }
  if (mins === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${mins}m`;
}

function summarizeChangeHeadline(entry: ChangeLogRow): string {
  const after = entry.after_json && typeof entry.after_json === "object" && !Array.isArray(entry.after_json) ? entry.after_json : null;
  const before = entry.before_json && typeof entry.before_json === "object" && !Array.isArray(entry.before_json) ? entry.before_json : null;
  const record = entry.action === "insert" ? after : before ?? after;
  if (!record) return entry.entity_type.replaceAll("_", " ");
  if (typeof record.name === "string" && record.name) return record.name;
  if (typeof record.title === "string" && record.title) return record.title;
  if (typeof record.label === "string" && record.label) return record.label;
  if (typeof record.target_date === "string" && record.target_date) return record.target_date;
  return entry.entity_type.replaceAll("_", " ");
}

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

function RoomLocation({ room, fallback, onOpen }: {
  room?: RoomRow | null;
  fallback: string;
  onOpen: (room: RoomRow) => void;
}) {
  const { copy } = useI18n();
  if (!room) return <span className="text-sm text-text-secondary">{fallback}</span>;
  return (
    <button
      type="button"
      className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-1.5 rounded-md px-2 font-mono text-sm font-semibold text-accent-ink hover:bg-surface-hover"
      onClick={() => onOpen(room)}
      aria-haspopup="dialog"
      aria-label={`${copy.rooms.roomOne} ${room.code}`}
    >
      <MapPin size={15} aria-hidden="true" />
      {room.code}
    </button>
  );
}

function OccurrenceCard({
  occurrence,
  finished,
  highlight,
  room,
  onRoomOpen,
  today,
  existingLog,
  savingKey,
  online,
  juice,
  onQuickLog
}: {
  occurrence: EffectiveOccurrence;
  finished: boolean;
  highlight?: string;
  room?: RoomRow;
  onRoomOpen: (room: RoomRow) => void;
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
  const compact = finished && !!currentStatus && !occurrence.isCancelled;
  const summaryRef = useRef<HTMLElement>(null);
  const focusAfterSave = useRef(false);
  useEffect(() => {
    if (compact && focusAfterSave.current && document.activeElement === document.body) {
      summaryRef.current?.focus({ preventScroll: true });
    }
    if (!savingKey) focusAfterSave.current = false;
  }, [compact, savingKey]);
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

  const content = (
    <div className="p-4 sm:p-5">
      {highlight && <p className="mb-2 text-sm font-semibold text-accent-ink">{highlight}</p>}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 lg:flex lg:items-start lg:gap-4">
        <div className="flex items-baseline gap-1 font-mono tabular-nums lg:block lg:w-[66px] lg:shrink-0">
          <p className="text-base font-semibold leading-none text-text">{occurrence.startTime}</p>
          <p className="text-sm leading-none text-text-muted lg:mt-2"><span className="lg:hidden">– </span>{occurrence.endTime}</p>
        </div>
        <div className="min-w-0 flex-1 max-lg:contents">
          <div className="flex flex-wrap items-start justify-between gap-x-2.5 max-lg:contents">
            <div className="col-span-full row-start-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold leading-tight tracking-[-0.025em] text-text">
                  {occurrence.subjectName}
                </h2>
                {occurrence.subjectIsPersonal ? <span className="tag tone-accent">{copy.subjects.personal}</span> : null}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-text-muted">
                <span>{componentName}</span>
                {occurrence.professorName && occurrence.professorName.toLowerCase() !== componentName.toLowerCase() && (
                  <span className="lg:hidden">· {occurrence.professorName}</span>
                )}
                <span className="hidden lg:contents">
                  <MetaSlash />
                  <span>{occurrence.parity === "odd" ? copy.today.oddWeek : copy.today.evenWeek}</span>
                </span>
              </div>
            </div>
            <div className="col-start-2 row-start-1 flex min-w-0 flex-wrap items-center justify-end gap-2.5 lg:shrink-0">
              {occurrence.professorName &&
              occurrence.professorName.toLowerCase() !== componentName.toLowerCase() ? (
                <span
                  className="hidden max-w-[160px] truncate lg:block font-mono text-[11px] leading-4 text-text-muted"
                  title={occurrence.professorName}
                >
                  {occurrence.professorName}
                </span>
              ) : null}
              <RoomLocation room={room} fallback={occurrence.roomLabel} onOpen={onRoomOpen} />
            </div>
          </div>

          {occurrence.exceptionType || occurrence.isPersonalException ? (
            <div className="col-span-full mt-2 flex flex-wrap items-center gap-1.5">
              {occurrence.exceptionType ? (
                <span className={cn("tag", exceptionClass)}>{copy.exceptionType[occurrence.exceptionType]}</span>
              ) : null}
              {occurrence.isPersonalException ? <span className="tag tone-accent">{copy.today.onlyYou}</span> : null}
            </div>
          ) : null}

          {occurrence.exceptionReason ? (
            <p className="col-span-full mt-3 border-l border-border pl-3 text-xs leading-5 text-text-muted">
              {occurrence.exceptionReason}
            </p>
          ) : null}

          {occurrence.isCancelled ? (
            <div className="col-span-full mt-4 flex flex-wrap items-center gap-3">
              <span className="meta">{copy.today.cancelledLog}</span>
              <Link
                href={`/week`}
                className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-text-secondary hover:text-text"
              >
                {copy.today.viewWeek}
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="col-span-full lg:mt-4 lg:space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-text-secondary">
                  {finished && !currentStatus ? copy.today.notLogged : <span className="hidden lg:inline">{copy.today.logLabel}</span>}
                </span>
                <Link
                  href={`/log?component=${occurrence.componentId}&date=${today}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 lg:min-h-8 text-xs font-medium text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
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
                        "chip min-h-11 w-full rounded-md px-2 text-xs lg:whitespace-nowrap",
                        isActive ? option.activeClass : ""
                      )}
                      onClick={() => {
                        focusAfterSave.current = finished && !currentStatus;
                        onQuickLog(occurrence, option.status, existingLog);
                      }}
                      disabled={disabled}
                      aria-pressed={isActive}
                      title={!online ? copy.today.reconnect : undefined}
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
        </div>
      </div>
    </div>
  );

  return (
    <article
      ref={cardRef}
      data-today-card
      className={cn(
        "panel relative overflow-hidden",
        highlight && "ring-1 ring-accent",
        occurrence.isCancelled && "occurrence-cancelled hatch-left"
      )}
      style={occurrence.isCancelled ? undefined : { borderLeftColor: occurrence.subjectColor, borderLeftWidth: 3 }}
    >
      {juice && <>
        <span ref={glowRef} key={`${juice.nonce}-glow`} className="checkin-glow" aria-hidden="true" />
        <span ref={popRef} key={`${juice.nonce}-pop`} className="checkin-pop" aria-hidden="true">{juice.label}</span>
      </>}
      {compact && currentStatus ? (
        <details className="group">
          <summary ref={summaryRef} className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 hover:bg-surface-hover focus-visible:outline-offset-[-3px]">
            <span className="font-mono text-sm tabular-nums text-text-muted">{occurrence.startTime}</span>
            <span className="min-w-0 flex-1 basis-32 text-sm font-semibold lg:basis-0">{occurrence.subjectName} · {componentName}</span>
            <span className={cn("tag", ATTENDANCE_STATUS_CLASS[currentStatus])}>{copy.attendanceStatus[currentStatus]}</span>
            <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
          </summary>
          {content}
        </details>
      ) : content}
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

function TodayExamCard({ entry, highlight, onRoomOpen }: {
  entry: TodayExamEntry;
  highlight?: string;
  onRoomOpen: (room: RoomRow) => void;
}) {
  const { copy, formatExamTag: fmtTag } = useI18n();
  return (
    <article data-today-card className="exam-card relative overflow-hidden p-4 sm:p-5">
      {highlight && <p className="mb-2 text-sm font-semibold text-exam-ink">{highlight}</p>}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 lg:flex lg:items-start lg:gap-4">
        <div className="flex items-baseline gap-1 font-mono tabular-nums lg:block lg:w-[66px] lg:shrink-0">
          <p className="text-base font-semibold leading-none text-text">{entry.time}</p>
          <p className="text-xs leading-none text-exam-ink lg:mt-2">{copy.today.examOne}</p>
        </div>
        <div className="min-w-0 flex-1 max-lg:contents">
          <div className="flex items-start justify-between gap-2.5 max-lg:contents">
            <div className="col-span-full row-start-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold leading-tight tracking-[-0.025em] text-text">
                  {entry.subject.name}
                </h2>
                <span className="tag tag-square tone-exam">{fmtTag(entry.exam)}</span>
              </div>
            </div>
            <div className="col-start-2 row-start-1 justify-self-end lg:contents">
              <RoomLocation room={entry.room} fallback={copy.exams.roomTbd} onOpen={onRoomOpen} />
            </div>
          </div>
          {entry.exam.notes ? (
            <p className="col-span-full mt-1 border-l border-exam-border lg:mt-3 pl-3 text-xs leading-5 text-text-secondary">
              {entry.exam.notes}
            </p>
          ) : null}
          <div className="col-span-full lg:mt-1">
            <Link
              href="/exams"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-text-secondary hover:text-text"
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
  const { mode, copy, locale, formatExamTag: fmtTag } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [recentChanges, setRecentChanges] = useState<RecentChangeItem[]>([]);
  const openRoom = (room: RoomRow) => setSelectedRoomId(room.id);
  const [juice, setJuice] = useState<{ key: string; label: string; nonce: number } | null>(null);
  const now = useNow();
  const online = useOnline();
  const { notify } = useToast();
  const { reducedMotion } = useMotion();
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
      const [schedule, attendanceLogs, changesRes, profilesRes] = await Promise.all([
        loadScheduleContext(supabase, user.id, groupId),
        loadAttendanceLogs(supabase, user.id),
        supabase
          .from("change_log")
          .select("*")
          .eq("group_id", groupId)
          .order("created_at", { ascending: false })
          .limit(4),
        supabase.from("profiles").select("id,display_name")
      ]);
      setContext(schedule);
      setLogs(attendanceLogs);
      setUserId(user.id);
      if (!changesRes.error && changesRes.data) {
        const profileMap: Record<string, string> = {};
        for (const p of (profilesRes.data ?? []) as Pick<ProfileRow, "id" | "display_name">[]) {
          profileMap[p.id] = p.display_name;
        }
        setRecentChanges(
          changesRes.data.map((entry) => ({
            entry,
            actor: entry.actor_id ? profileMap[entry.actor_id] ?? "" : "",
            headline: summarizeChangeHeadline(entry)
          }))
        );
      }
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
  const clock = now ? timeInBucharest(now) : "";
  const timestamp = now?.getTime() ?? 0;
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

  const activeEvent = agenda.find(item =>
    item.kind === "class" && !item.occurrence.isCancelled && item.time <= clock && item.occurrence.endTime > clock
  );
  const nextEvent = agenda.find(item => item.kind === "exam"
    ? item.entry.timestamp >= timestamp
    : !item.occurrence.isCancelled && item.time > clock);
  const featured = activeEvent ?? nextEvent;
  const lookAhead = !featured && !!today;
  const nextClass = useMemo(() => {
    if (!lookAhead || !context?.semester || !userId) return null;
    const tomorrow = addDays(today, 1);
    const startDate = tomorrow < context.semester.start_date ? context.semester.start_date : tomorrow;
    if (startDate > context.semester.end_date) return null;
    return resolveOccurrences({
      ...context,
      semester: context.semester,
      startDate,
      endDate: context.semester.end_date,
      userId
    }).find(item => !item.isCancelled) ?? null;
  }, [lookAhead, context, userId, today]);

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
      const start = new Date(exam.exam_at).getTime();
      if (start >= timestamp) {
        candidates.push({ exam, subject, date, timestamp: start });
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
  }, [context, today, timestamp]);

  const upcomingSesiuneExams = useMemo(() => {
    if (!context || !today) {
      return [];
    }
    const subjectById = new Map(context.subjects.map((subject) => [subject.id, subject]));
    const roomById = new Map(context.rooms.map((room) => [room.id, room]));
    return context.exams
      .map((exam) => {
        const subject = subjectById.get(exam.subject_id);
        if (!subject) return null;
        const parts = bucharestDateTimeParts(exam.exam_at);
        const start = new Date(exam.exam_at).getTime();
        if (start < timestamp) return null;
        return {
          exam,
          subject,
          room: exam.room_id ? roomById.get(exam.room_id) ?? null : null,
          date: parts.date,
          time: parts.time || "--:--",
          days: diffCalendarDays(parts.date, today),
          timestamp: start
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.timestamp - b.timestamp)
      .slice(0, 4);
  }, [context, today, timestamp]);

  const unloggedPastClasses = useMemo(() => {
    if (!context?.semester || !userId || !today) {
      return [];
    }
    const yesterday = addDays(today, -1);
    const windowStart = addDays(today, -7);
    const startDate = windowStart < context.semester.start_date ? context.semester.start_date : windowStart;
    const endDate = yesterday > context.semester.end_date ? context.semester.end_date : yesterday;
    if (startDate > endDate) {
      return [];
    }
    const pastOccurrences = resolveOccurrences({
      startDate,
      endDate,
      semester: context.semester,
      breaks: context.breaks,
      slots: context.slots,
      exceptions: context.exceptions,
      components: context.components,
      subjects: context.subjects,
      rooms: context.rooms,
      userId
    });
    const loggedKeys = new Set(
      logs
        .filter((log) => isSessionStatus(log.status))
        .map((log) => `${log.component_id}:${log.session_date}`)
    );
    return pastOccurrences
      .filter((occ) => !occ.isCancelled && !loggedKeys.has(`${occ.componentId}:${occ.date}`))
      .sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.startTime.localeCompare(a.startTime)))
      .slice(0, 6);
  }, [context, userId, today, logs]);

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
    existing: AttendanceLogRow | null,
    targetDate?: string
  ) {
    const sessionDate = targetDate ?? today;
    if (!userId || !online || !sessionDate) {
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
        sessionDate,
        status,
        sourceType,
        slotId: occurrence.slotId ?? existing?.slot_id ?? null,
        exceptionId: occurrence.exceptionId ?? existing?.exception_id ?? null,
        guestGroupCode: existing?.guest_group_code ?? null,
        note: existing?.note ?? null
      });
      const nextLogs = [saved, ...logs.filter((log) => log.id !== saved.id)];
      setLogs(nextLogs);
      if (status === "present" && sessionDate === today) {
        const combo = computeDayCombo(occurrences, nextLogs);
        setJuice({
          key: occurrence.key,
          label: combo.current > 1 ? `${combo.current}x` : "+1",
          nonce: Date.now()
        });
      }
      const undoAction = {
        label: copy.today.undo,
        onClick: async () => {
          try {
            const client = getSupabaseBrowserClient();
            if (existing && isSessionStatus(existing.status)) {
              const restored = await saveSessionLog(client, {
                id: existing.id,
                userId,
                componentId: existing.component_id,
                sessionDate: existing.session_date,
                status: existing.status,
                sourceType: existing.source_type,
                slotId: existing.slot_id,
                exceptionId: existing.exception_id,
                guestGroupCode: existing.guest_group_code,
                note: existing.note
              });
              setLogs((current) => [restored, ...current.filter((log) => log.id !== restored.id)]);
            } else {
              await deleteAttendanceLog(client, userId, saved);
              setLogs((current) => current.filter((log) => log.id !== saved.id));
            }
            notify(copy.today.undone, "info");
          } catch (undoError) {
            notify(getErrorMessage(undoError), "error");
          }
        }
      };
      notify(`${occurrence.subjectName} · ${copy.attendanceStatus[status]}`, "success", undoAction);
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
  const todayVacationBreak = semester ? vacationBreakForWeek(todayDate, context.breaks) : null;
  const todayInExamWindow = semester ? isInExamSessionWindow(semester, todayDate) : false;
  const isTodayVacationWeek = Boolean(todayVacationBreak && !todayInExamWindow);
  const todayParity = semester ? weekParityForDate(semester, todayDate, context.breaks) : null;
  const weekNumber = semester ? weekNumberInSemester(semester.start_date, todayDate, context.breaks) : null;
  const examSessionActive = semester ? !isTodayVacationWeek && isExamSessionMode(semester, todayDate) : false;
  const vacationWeekBadge = mode === "ro" ? "săptămână de vacanță" : "vacation week";
  const orderedAgenda = agenda.filter(item => item !== activeEvent && item !== nextEvent);
  if (nextEvent) orderedAgenda.unshift(nextEvent);
  if (activeEvent) orderedAgenda.unshift(activeEvent);
  const nowMinutes = timeToMinutes(clock);
  const remainingClassesToday = occurrences.filter((occ) => !occ.isCancelled && occ.endTime > clock).length;
  const highlightFor = (item: TodayAgendaItem) => {
    if (item === activeEvent && item.kind === "class") {
      const minsLeft = timeToMinutes(item.occurrence.endTime) - nowMinutes;
      return minsLeft > 0
        ? `${copy.today.now} · ${copy.today.endsIn(formatDurationMinutes(minsLeft))}`
        : copy.today.now;
    }
    if (item === nextEvent) {
      const minsUntil = timeToMinutes(item.time) - nowMinutes;
      return minsUntil > 0
        ? `${copy.today.upNext} · ${copy.today.startsIn(formatDurationMinutes(minsUntil))}`
        : copy.today.upNext;
    }
    return undefined;
  };
  const selectedRoom = context.rooms.find(room => room.id === selectedRoomId);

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

  const weekInfo = (
    <div className="flex flex-wrap items-center gap-1.5">
      {isTodayVacationWeek ? (
        <span className="tag tone-warn">{vacationWeekBadge}</span>
      ) : examSessionActive ? (
        <span className="tag tone-exam">{copy.today.examSessionTag}</span>
      ) : (
        <>
          {todayParity ? (
            <span className="tag tone-accent max-lg:hidden">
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
  );

  const progress = (
    <>
      {dayCombo.total > 0 ? (
        <span className="meta inline-flex flex-wrap items-center gap-1.5">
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
        className="ml-auto inline-flex min-h-11 lg:ml-0 lg:min-h-9 items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text"
      >
        {copy.today.openWeek}
        <ArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </>
  );

  return (
    <>
      <PageHeader
        index="01"
        label={copy.today.label}
        compact
        title={formatDateLong(todayDate, locale)}
        description={
          examSessionActive
            ? `${semester.name} / ${copy.today.examSessionTag}`
            : activeBreak
              ? `${semester.name} / ${activeBreak.label}`
              : semester.name
        }
        meta={weekInfo}
        metaClassName="max-lg:hidden"
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="flex flex-col lg:contents">
            {nextClass && (
              <section className="panel mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.04em] text-accent-ink">{copy.today.nextClass}</p>
                  <h2 className="mt-1 text-lg font-semibold text-text">{nextClass.subjectName}</h2>
                  <p className="mt-1 font-mono text-xs text-text-secondary">
                    {formatDateMedium(nextClass.date, locale)} · {nextClass.startTime}–{nextClass.endTime}
                  </p>
                </div>
                <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 lg:shrink-0">
                  {nextClass.professorName ? (
                    <span
                      className="max-w-[160px] truncate font-mono text-[11px] leading-4 text-text-muted"
                      title={nextClass.professorName}
                    >
                      {nextClass.professorName}
                    </span>
                  ) : null}
                  <RoomLocation room={context.rooms.find(room => room.id === nextClass.roomId)} fallback={nextClass.roomLabel} onOpen={openRoom} />
                </div>
              </section>
            )}
            <div className="order-first mb-2 flex flex-wrap items-center gap-x-2 lg:order-none gap-y-1 lg:mb-3 lg:justify-between lg:gap-3">
              <div className="lg:hidden">{weekInfo}</div>
              <h2 className="section-heading max-lg:sr-only">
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
              <div className="contents lg:flex lg:flex-wrap lg:items-center lg:gap-x-2.5 lg:gap-y-1">
                {occurrences.length > 0 ? (
                  <span className="meta max-lg:hidden">
                    {remainingClassesToday > 0 ? copy.today.classesLeft(remainingClassesToday) : copy.today.allDone}
                  </span>
                ) : null}
                {progress}
              </div>
            </div>
          </div>

          {agenda.length === 0 ? (
            examSessionActive && upcomingSesiuneExams.length > 0 ? (
              <section className="panel p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="tag tone-exam">{copy.today.sesiuneDashboardTitle}</span>
                    <p className="mt-2.5 max-w-xl text-sm leading-6 text-text-secondary">
                      {copy.today.sesiuneDashboardDesc}
                    </p>
                  </div>
                  <Link href="/exams" className={buttonClass("secondary", "sm")}>
                    <Calculator size={14} aria-hidden="true" />
                    {copy.today.openCalculator}
                  </Link>
                </div>
                <div className="mt-4 space-y-2.5">
                  {upcomingSesiuneExams.map((item) => (
                    <div
                      key={item.exam.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-bg px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.subject.color }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-text">{item.subject.name}</span>
                          <span className="tag tag-square tone-exam">{fmtTag(item.exam)}</span>
                        </div>
                        <p className="mt-1 font-mono text-xs text-text-muted">
                          {formatDateMedium(item.date, locale)} · {item.time}
                          {item.room ? ` · ${item.room.code}` : ""}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "tag",
                          item.days <= 2 ? "tone-danger" : item.days <= 7 ? "tone-warn" : "tone-muted"
                        )}
                      >
                        {item.days === 0
                          ? copy.exams.today
                          : item.days === 1
                            ? copy.exams.tomorrow
                            : copy.exams.inDays(item.days)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <EmptyState
                icon={CalendarCheck}
                title={examSessionActive ? copy.today.noExamsToday : copy.today.noSessions}
                description={activeBreak ? copy.today.breakToday(activeBreak.label) : undefined}
              >
                <Link href="/week" className={buttonClass("secondary")}>
                  {copy.today.viewWeek}
                </Link>
              </EmptyState>
            )
          ) : (
            <div className="space-y-3">
              {orderedAgenda.map((item) =>
                item.kind === "exam" ? (
                  <TodayExamCard key={item.key} entry={item.entry} highlight={highlightFor(item)} onRoomOpen={openRoom} />
                ) : (
                  <OccurrenceCard
                    key={item.key}
                    occurrence={item.occurrence}
                    finished={item.occurrence.endTime <= clock}
                    highlight={highlightFor(item)}
                    room={context.rooms.find(room => room.id === item.occurrence.roomId)}
                    onRoomOpen={openRoom}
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

          {unloggedPastClasses.length > 0 ? (
            <section className="panel mt-6 overflow-hidden">
              <details className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 hover:bg-surface-hover">
                  <div className="flex items-center gap-2.5">
                    <Clock size={15} className="text-status-warn-ink" aria-hidden="true" />
                    <span className="text-sm font-semibold text-text">{copy.today.catchUpTitle}</span>
                    <span className="tag tone-warn">{copy.today.catchUpCount(unloggedPastClasses.length)}</span>
                  </div>
                  <ChevronDown size={16} className="text-text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="divide-y divide-border border-t border-border">
                  {unloggedPastClasses.map((occ) => (
                    <div key={occ.key} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text">{occ.subjectName}</p>
                        <p className="mt-0.5 font-mono text-xs text-text-muted">
                          {formatDateMedium(occ.date, locale)} · {occ.startTime}–{occ.endTime} ·{" "}
                          {occ.componentLabel?.trim() || copy.componentKind[occ.componentKind]}
                        </p>
                      </div>
                      <div className="grid shrink-0 grid-cols-3 gap-1.5 sm:w-[270px]">
                        {QUICK_LOGS.map((option) => {
                          const isSaving = savingKey === `${occ.key}:${option.status}`;
                          return (
                            <button
                              key={option.status}
                              type="button"
                              className="chip min-h-9 rounded-md px-2 py-1 text-xs lg:whitespace-nowrap"
                              disabled={!online || savingKey !== null}
                              onClick={() => void handleQuickLog(occ, option.status, null, occ.date)}
                            >
                              {isSaving ? <Spinner size={12} /> : null}
                              <span>{copy.attendanceStatus[option.status]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            </section>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-8 xl:self-start">
          {nextExam ? (
            <section className={cn("p-5", nextExam.days <= 2 ? "exam-card" : "panel")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={cn("eyebrow", nextExam.days <= 2 ? "text-exam-ink" : "text-text-muted")}>
                    {copy.today.nextExam}
                  </p>
                  <h2 className="mt-2 text-lg font-semibold leading-tight tracking-[-0.025em] text-text">
                    {nextExam.subject.name}
                  </h2>
                  <span className="tag tag-square tone-exam mt-2">{fmtTag(nextExam.exam)}</span>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p
                    className={cn(
                      "text-4xl font-semibold leading-none tracking-[-0.05em]",
                      nextExam.days <= 2
                        ? "text-status-danger-ink"
                        : nextExam.days <= 7
                          ? "text-status-warn-ink"
                          : "text-accent-ink"
                    )}
                  >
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
              <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm text-text-secondary">
                <p className="flex items-center gap-2">
                  <GraduationCap size={15} className="text-exam-ink" aria-hidden="true" />
                  {formatDateMedium(nextExam.date, locale)} / {formatExamTime(nextExam.exam.exam_at, locale)}
                </p>
                <RoomLocation room={nextExam.room} fallback={copy.exams.roomTbd} onOpen={openRoom} />
              </div>
              {nextExam.exam.notes ? (
                <p className="mt-3 line-clamp-2 text-xs leading-5 text-text-muted">{nextExam.exam.notes}</p>
              ) : null}
              <div className="mt-4 flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "tag",
                    nextExam.days <= 2 ? "tone-danger" : nextExam.days <= 7 ? "tone-warn" : "tone-muted"
                  )}
                >
                  {nextExam.days === 0
                    ? copy.exams.today
                    : nextExam.days === 1
                      ? copy.exams.tomorrow
                      : copy.exams.inDays(nextExam.days)}
                </span>
                <Link
                  href="/exams"
                  className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text"
                >
                  {copy.today.openExams}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </section>
          ) : null}

          <section className="panel p-5">
            <p className="eyebrow">{copy.today.activeSemester}</p>
            <h2 className="mt-2 text-base font-semibold leading-snug tracking-[-0.02em] text-text">{semester.name}</h2>
            <p className="mt-1 font-mono text-xs leading-5 text-text-muted">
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
                  <span className="tag tone-accent max-lg:hidden">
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
              className="mt-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-text"
            >
              {copy.today.thisWeeksGrid}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </section>

          {recentChanges.length > 0 ? (
            <section className="panel p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow inline-flex items-center gap-1.5">
                  <History size={12} aria-hidden="true" />
                  {copy.today.recentChangesTitle}
                </p>
                <Link href="/history" className="text-xs font-medium text-accent-ink hover:underline">
                  {copy.today.viewAllHistory}
                </Link>
              </div>
              <ul className="mt-3 space-y-2.5">
                {recentChanges.map(({ entry, actor, headline }) => (
                  <li key={entry.id} className="border-l-2 border-border pl-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] text-accent-ink">{copy.history.actions[entry.action]}</span>
                      <span className="font-mono text-[10px] text-text-muted">{copy.history.entities[entry.entity_type]}</span>
                    </div>
                    <p className="mt-0.5 truncate font-medium text-text">{headline}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-text-muted">
                      {actor || copy.history.system} · {formatTimestamp(entry.created_at, undefined, locale)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <details className="px-1 text-sm text-text-muted">
            <summary className="cursor-pointer py-2 text-xs font-medium hover:text-text">{copy.today.shorthand}</summary>
            <p className="pb-2 text-xs leading-5">{copy.today.shorthandBody}</p>
          </details>
        </aside>
      </div>
      {selectedRoom && (
        <Modal open onClose={() => setSelectedRoomId(null)} title={`${copy.rooms.roomOne} ${selectedRoom.code}`} size="sm">
          <div className="space-y-2 text-sm text-text-secondary">
            <p>{selectedRoom.building || copy.rooms.buildingUnset}</p>
            <p>{selectedRoom.floor ? `${copy.rooms.floor} ${selectedRoom.floor}` : copy.rooms.floorUnset}</p>
            {selectedRoom.address && <p>{selectedRoom.address}</p>}
            {selectedRoom.notes && <p>{selectedRoom.notes}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
