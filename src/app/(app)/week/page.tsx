"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Flag,
  GraduationCap,
  History,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  Trash2
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Drawer } from "@/components/Drawer";
import { useGroup } from "@/components/GroupProvider";
import { InfoTip } from "@/components/InfoTip";
import { useI18n } from "@/components/LanguageProvider";
import { useMotion } from "@/components/MotionProvider";
import { useOnline } from "@/components/OfflineProvider";
import { ExceptionModal } from "@/components/schedule/ExceptionModal";
import { MakeupModal } from "@/components/schedule/MakeupModal";
import { MobileWeekNavigator } from "@/components/schedule/MobileWeekNavigator";
import { SlotModal } from "@/components/schedule/SlotModal";
import { detectDuplicateExamIds, WeekTimetableGrid } from "@/components/schedule/WeekTimetableGrid";
import { SuggestCorrectionModal } from "@/components/SuggestCorrectionModal";
import { useToast } from "@/components/ToastProvider";
import {
  buttonClass,
  cn,
  EmptyState,
  MetaSlash,
  PageHeader,
  PageLoader,
  ScopeBanner
} from "@/components/ui";
import { formatGroupFull } from "@/lib/groups";
import { getErrorMessage } from "@/lib/errors";
import { gsap, MOTION, useGSAP } from "@/lib/motion";
import { computeDayCombo, type DayComboSummary } from "@/lib/attendance";
import {
  EXCEPTION_TYPE_CLASS,
  EXCEPTION_TYPE_LABEL,
  WEEKDAY_OPTIONS
} from "@/lib/labels";
import {
  getAuthenticatedUser,
  loadAttendanceLogs,
  loadScheduleContext,
  type ScheduleContext
} from "@/lib/queries";
import {
  resolveOccurrences,
  weekParityForDate,
  type EffectiveOccurrence
} from "@/lib/schedule";
import {
  scopeOwnerId,
  type ExceptionMode,
  type OverrideScope
} from "@/lib/schedule-scope";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isExamSessionMode, isInExamSessionWindow } from "@/lib/semester";
import { useNow } from "@/lib/useNow";
import {
  addDays,
  bucharestDateTimeParts,
  formatDateLong,
  formatWeekRange,
  formatWeekdayLong,
  formatWeekdayShort,
  isoDayOfWeek,
  resolveWeekSelection,
  timeInBucharest,
  timeToMinutes,
  todayInBucharest,
  vacationBreakForWeek,
  weekNumberInSemester
} from "@/lib/time";
import type {
  AttendanceLogRow,
  ExamRow,
  RoomRow,
  ScheduleExceptionRow,
  ScheduleSlotRow,
  SubjectRow
} from "@/types/db";
import { softDeleteUpdateSchema } from "@/lib/validation";

type RemoveTarget = {
  exception: ScheduleExceptionRow;
  kind: "override" | "makeup";
};

type ExceptionActionState = {
  occurrence: EffectiveOccurrence;
  mode: ExceptionMode;
  scope: OverrideScope;
  existing: ScheduleExceptionRow | null;
};

type MakeupModalState = {
  exception: ScheduleExceptionRow | null;
  defaultDate: string;
};

type WeekExamEntry = {
  exam: ExamRow;
  subject: SubjectRow;
  room: RoomRow | null;
  date: string;
  time: string;
  timestamp: number;
};

function formatRoomAndComponent(roomLabel: string, componentName: string): string {
  const room = roomLabel.trim();
  const comp = componentName.trim();
  if (!comp) {
    return room;
  }
  if (!room) {
    return comp;
  }
  if (room.toLowerCase() === comp.toLowerCase()) {
    return room;
  }
  return `${room} / ${comp}`;
}

const WEEK_VIEW_STORAGE_KEY = "apocrypha-week-view";

export default function WeekPage() {
  const { activeGroup, canEdit, canBroadcast } = useGroup();
  const { mode, copy, locale, formatExamTag: fmtTag } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"timetable" | "agenda">("timetable");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [showCancelled, setShowCancelled] = useState(true);
  const [selectedOccurrence, setSelectedOccurrence] = useState<EffectiveOccurrence | null>(null);
  const [scope, setScope] = useState<OverrideScope>("group");
  const [slotModal, setSlotModal] = useState<{ slot: ScheduleSlotRow | null } | null>(null);
  const [makeupModal, setMakeupModal] = useState<MakeupModalState | null>(null);
  const [exceptionAction, setExceptionAction] = useState<ExceptionActionState | null>(null);
  const [deleteSlotTarget, setDeleteSlotTarget] = useState<ScheduleSlotRow | null>(null);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [suggestTarget, setSuggestTarget] = useState<{ entityId: string | null; label: string } | null>(null);
  const [deletingSlot, setDeletingSlot] = useState(false);
  const [removingException, setRemovingException] = useState(false);
  const now = useNow();
  const online = useOnline();
  const { notify } = useToast();
  const { reducedMotion } = useMotion();
  const desktopGridRef = useRef<HTMLDivElement>(null);
  const mobileDayRef = useRef<HTMLElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const weekDirRef = useRef<number>(0);
  const dayDirRef = useRef<number>(0);
  const weekMountedRef = useRef(false);
  const dayMountedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(WEEK_VIEW_STORAGE_KEY);
      if (saved === "agenda" || saved === "timetable") {
        setViewMode(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!addMenuOpen) return;
    function handleClick(event: MouseEvent) {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target as Node)) {
        setAddMenuOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAddMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [addMenuOpen]);

  function selectViewMode(next: "timetable" | "agenda") {
    setViewMode(next);
    try {
      window.localStorage.setItem(WEEK_VIEW_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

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
  const { weekStart, weekEnd, activeSelectedDay } = resolveWeekSelection(today, weekOffset, selectedDay);

  useGSAP(
    () => {
      if (loading || !context?.semester || !desktopGridRef.current || reducedMotion) {
        return;
      }
      if (!weekMountedRef.current) {
        weekMountedRef.current = true;
        const cols = desktopGridRef.current.querySelectorAll<HTMLElement>("[data-week-col]");
        if (cols.length > 0) {
          gsap.from(cols, {
            opacity: 0,
            y: 12,
            duration: MOTION.duration.editorial,
            ease: MOTION.ease.editorial,
            stagger: MOTION.stagger.tight,
            clearProps: "opacity,transform"
          });
        }
        return;
      }
      const dir = weekDirRef.current || 1;
      gsap.fromTo(
        desktopGridRef.current,
        { opacity: 0, x: dir * 24 },
        {
          opacity: 1,
          x: 0,
          duration: MOTION.duration.ui,
          ease: MOTION.ease.ui,
          clearProps: "opacity,transform"
        }
      );
    },
    { dependencies: [loading, context?.semester?.id, weekOffset, reducedMotion] }
  );

  useGSAP(
    () => {
      if (loading || !context?.semester || !mobileDayRef.current || reducedMotion) {
        return;
      }
      if (!dayMountedRef.current) {
        dayMountedRef.current = true;
        gsap.from(mobileDayRef.current, {
          opacity: 0,
          y: 10,
          duration: MOTION.duration.editorial,
          ease: MOTION.ease.editorial,
          clearProps: "opacity,transform"
        });
        return;
      }
      const dir = dayDirRef.current || weekDirRef.current || 1;
      gsap.fromTo(
        mobileDayRef.current,
        { opacity: 0, x: dir * 22 },
        {
          opacity: 1,
          x: 0,
          duration: MOTION.duration.ui,
          ease: MOTION.ease.ui,
          clearProps: "opacity,transform"
        }
      );
    },
    { dependencies: [loading, context?.semester?.id, activeSelectedDay, weekOffset, reducedMotion] }
  );
  const weekDates = useMemo(
    () => (weekStart ? Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)) : []),
    [weekStart]
  );

  const occurrences = useMemo(() => {
    if (!context?.semester || !userId || !weekStart || !weekEnd) {
      return [];
    }
    return resolveOccurrences({
      startDate: weekStart,
      endDate: weekEnd,
      semester: context.semester,
      breaks: context.breaks,
      slots: context.slots,
      exceptions: context.exceptions,
      components: context.components,
      subjects: context.subjects,
      rooms: context.rooms,
      userId
    });
  }, [context, userId, weekStart, weekEnd]);

  const examsByDate = useMemo(() => {
    const map = new Map<string, WeekExamEntry[]>();
    if (!context || !weekStart || !weekEnd) {
      return map;
    }
    const subjectById = new Map(context.subjects.map((subject) => [subject.id, subject]));
    const roomById = new Map(context.rooms.map((room) => [room.id, room]));
    for (const exam of context.exams) {
      const parts = bucharestDateTimeParts(exam.exam_at);
      if (parts.date < weekStart || parts.date > weekEnd) {
        continue;
      }
      const subject = subjectById.get(exam.subject_id);
      if (!subject) {
        continue;
      }
      const entry: WeekExamEntry = {
        exam,
        subject,
        room: exam.room_id ? roomById.get(exam.room_id) ?? null : null,
        date: parts.date,
        time: parts.time || "00:00",
        timestamp: new Date(exam.exam_at).getTime()
      };
      const list = map.get(parts.date);
      if (list) {
        list.push(entry);
      } else {
        map.set(parts.date, [entry]);
      }
    }
    for (const list of map.values()) {
      list.sort((left, right) => left.timestamp - right.timestamp);
    }
    return map;
  }, [context, weekStart, weekEnd]);

  const dayCombos = useMemo(() => {
    const map = new Map<string, DayComboSummary>();
    for (const date of weekDates) {
      map.set(
        date,
        computeDayCombo(
          occurrences.filter((occurrence) => occurrence.date === date),
          logs
        )
      );
    }
    return map;
  }, [weekDates, occurrences, logs]);

  if (loading || !now) {
    return <PageLoader />;
  }

  if (error || !context) {
    return (
      <>
        <PageHeader index="02" label="week" title="Week" description="The weekly timetable could not be loaded." />
        <EmptyState icon={AlertTriangle} title="The week is out of reach." description={error ?? "Try again in a moment."}>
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
          index="02"
          label="week"
          title="Week"
          description="The odd/even weekly grid lives inside an active semester."
        />
        <EmptyState
          icon={CalendarPlus}
          title="No active semester yet."
          description="Create and activate a semester in settings, then add recurring slots here."
        >
          <Link href="/settings" className={buttonClass("secondary")}>
            Open settings
          </Link>
        </EmptyState>
      </>
    );
  }

  const semester = context.semester;
  const vacationBreak = vacationBreakForWeek(weekStart, context.breaks);
  const weekNumber = weekNumberInSemester(semester.start_date, weekStart, context.breaks);
  const parity = weekParityForDate(semester, weekStart, context.breaks);
  const inExamWindow = isInExamSessionWindow(semester, activeSelectedDay);
  const isVacation = Boolean(vacationBreak && !inExamWindow);
  const examSessionActive = !isVacation && isExamSessionMode(semester, activeSelectedDay);
  const activeDayFc = dayCombos.get(activeSelectedDay)?.dayFc ?? false;
  const vacationWeekLabel = mode === "ro" ? "Săptămână de vacanță" : "Vacation week";
  const weekTitle = isVacation
    ? vacationWeekLabel
    : weekStart > semester.end_date
      ? copy.week.afterSemester
      : weekEnd < semester.start_date
        ? copy.week.beforeSemester
        : `${copy.week.weekPrefix} ${Math.max(1, weekNumber)}`;
  const displayedOccurrences = showCancelled ? occurrences : occurrences.filter((occurrence) => !occurrence.isCancelled);
  const canMutate = online && Boolean(userId);
  const hasComponents = context.components.length > 0;
  const editableComponents = canEdit
    ? context.components
    : context.components.filter((component) =>
        context.subjects.some((subject) => subject.id === component.subject_id && subject.is_personal)
      );
  const canAddRecurringSlot = editableComponents.length > 0;
  const occurrencesByDate = new Map<string, EffectiveOccurrence[]>();
  for (const occurrence of displayedOccurrences) {
    const list = occurrencesByDate.get(occurrence.date);
    if (list) {
      list.push(occurrence);
    } else {
      occurrencesByDate.set(occurrence.date, [occurrence]);
    }
  }
  const overlappingOccurrenceKeys = new Set<string>();
  for (const list of occurrencesByDate.values()) {
    const activeList = list.filter((occ) => !occ.isCancelled);
    for (let i = 0; i < activeList.length; i++) {
      const a = activeList[i];
      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);
      for (let j = i + 1; j < activeList.length; j++) {
        const b = activeList[j];
        const bStart = timeToMinutes(b.startTime);
        const bEnd = timeToMinutes(b.endTime);
        if (aStart < bEnd && bStart < aEnd) {
          overlappingOccurrenceKeys.add(a.key);
          overlappingOccurrenceKeys.add(b.key);
        }
      }
    }
  }
  const duplicateExamIds = detectDuplicateExamIds(
    Array.from(examsByDate.values()).flat()
  );
  const nowClock = now ? timeInBucharest(now) : "";

  function resetMobileScheduleScroll() {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      const scrollRegion = mobileDayRef.current?.closest("main");
      if (scrollRegion) scrollRegion.scrollTop = 0;
    }
  }

  function shiftWeek(step: number) {
    weekDirRef.current = step > 0 ? 1 : -1;
    dayDirRef.current = step > 0 ? 1 : -1;
    setWeekOffset((current) => current + step);
    setSelectedDay(null);
    setSelectedOccurrence(null);
    resetMobileScheduleScroll();
  }

  function goToCurrentWeek() {
    weekDirRef.current = weekOffset > 0 ? -1 : 1;
    dayDirRef.current = weekOffset > 0 ? -1 : 1;
    setWeekOffset(0);
    setSelectedDay(null);
    setSelectedOccurrence(null);
    resetMobileScheduleScroll();
  }

  function selectMobileDay(date: string) {
    dayDirRef.current = date > activeSelectedDay ? 1 : date < activeSelectedDay ? -1 : 0;
    setSelectedDay(date);
    resetMobileScheduleScroll();
  }

  function openOccurrence(occurrence: EffectiveOccurrence) {
    setSelectedOccurrence(occurrence);
    setScope(!canEdit || occurrence.isPersonalException || occurrence.subjectIsPersonal ? "personal" : "group");
  }

  function openSlotEditor(slot: ScheduleSlotRow | null) {
    setSlotModal({ slot });
    setSelectedOccurrence(null);
  }

  function openOneOff(mode: ExceptionMode) {
    if (!context || !selectedOccurrence || !selectedOccurrence.slotId) {
      return;
    }
    const ownerId = scopeOwnerId(scope, userId ?? "");
    const existing =
      context.exceptions.find(
        (exception) =>
          exception.slot_id === selectedOccurrence.slotId &&
          exception.target_date === selectedOccurrence.date &&
          exception.owner_id === ownerId
      ) ?? null;
    setExceptionAction({
      occurrence: selectedOccurrence,
      mode,
      scope,
      existing
    });
    setSelectedOccurrence(null);
  }

  function openNewMakeup() {
    setMakeupModal({ exception: null, defaultDate: activeSelectedDay });
  }

  function openMakeupEditor(exception: ScheduleExceptionRow) {
    setMakeupModal({ exception, defaultDate: exception.target_date });
    setSelectedOccurrence(null);
  }

  function requestRemoveException(exception: ScheduleExceptionRow, kind: "override" | "makeup") {
    setRemoveTarget({ exception, kind });
    setSelectedOccurrence(null);
  }

  async function handleDeleteSlot() {
    if (!deleteSlotTarget || !userId) {
      return;
    }
    const parsed = softDeleteUpdateSchema.safeParse({
      deleted_at: new Date().toISOString(),
      updated_by: userId
    });
    if (!parsed.success) {
      notify("The delete request was invalid.", "error");
      return;
    }
    setDeletingSlot(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: deleteError } = await supabase
        .from("schedule_slots")
        .update(parsed.data)
        .eq("id", deleteSlotTarget.id);
      if (deleteError) {
        throw new Error(deleteError.message);
      }
      notify("Base slot deleted. It can be restored from history.");
      setDeleteSlotTarget(null);
      await load(true);
    } catch (deleteError) {
      notify(getErrorMessage(deleteError), "error");
    } finally {
      setDeletingSlot(false);
    }
  }

  async function handleRemoveException() {
    if (!removeTarget || !userId) {
      return;
    }
    const parsed = softDeleteUpdateSchema.safeParse({
      deleted_at: new Date().toISOString(),
      updated_by: userId
    });
    if (!parsed.success) {
      notify("The delete request was invalid.", "error");
      return;
    }
    setRemovingException(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: deleteError } = await supabase
        .from("schedule_exceptions")
        .update(parsed.data)
        .eq("id", removeTarget.exception.id);
      if (deleteError) {
        throw new Error(deleteError.message);
      }
      notify(
        removeTarget.kind === "makeup"
          ? "Make-up removed. It can be restored from history."
          : "One-off override removed. It can be restored from history."
      );
      setRemoveTarget(null);
      await load(true);
    } catch (deleteError) {
      notify(getErrorMessage(deleteError), "error");
    } finally {
      setRemovingException(false);
    }
  }

  function renderOccurrenceButton(occurrence: EffectiveOccurrence) {
    const componentName = occurrence.componentLabel?.trim() || copy.componentKind[occurrence.componentKind];
    const metaLine = formatRoomAndComponent(occurrence.roomLabel, componentName);
    const hasOverlap = overlappingOccurrenceKeys.has(occurrence.key);
    return (
      <button
        key={occurrence.key}
        type="button"
        onClick={() => openOccurrence(occurrence)}
        className={cn(
          "w-full rounded-md border border-border bg-bg p-3.5 text-left lg:p-2.5 transition-colors hover:bg-surface-hover",
          occurrence.isCancelled ? "occurrence-cancelled hatch-left" : ""
        )}
        style={occurrence.isCancelled ? undefined : { borderLeftColor: occurrence.subjectColor, borderLeftWidth: 3 }}
        aria-label={`${occurrence.subjectName}, ${occurrence.startTime} to ${occurrence.endTime}, ${occurrence.roomLabel}${
          occurrence.isCancelled ? ", cancelled" : ""
        }${hasOverlap ? `, ${copy.week.overlapWarning}` : ""}`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <p className="font-mono text-[11px] leading-4 tabular-nums text-text-muted">
            {occurrence.startTime}–{occurrence.endTime}
          </p>
          {hasOverlap ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-status-warn-ink" title={copy.week.overlapWarning}>
              <AlertTriangle size={11} aria-hidden="true" />
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm font-semibold lg:line-clamp-2 lg:text-xs leading-snug text-text">{occurrence.subjectName}</p>
        <p className="mt-1 font-mono text-xs lg:truncate lg:text-[11px] leading-4 text-text-muted">{metaLine}</p>
        {occurrence.professorName &&
        occurrence.professorName.toLowerCase() !== componentName.toLowerCase() ? (
          <p className="mt-0.5 font-mono text-xs lg:truncate lg:text-[10px] leading-4 text-text-muted/80" title={occurrence.professorName}>
            {occurrence.professorName}
          </p>
        ) : null}
        {occurrence.exceptionType || occurrence.isPersonalException ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {occurrence.exceptionType ? (
              <span className={cn("tag", EXCEPTION_TYPE_CLASS[occurrence.exceptionType])}>
                {copy.exceptionType[occurrence.exceptionType]}
              </span>
            ) : null}
            {occurrence.isPersonalException ? (
              <span className="tag tone-accent">{copy.today.onlyYou}</span>
            ) : null}
          </div>
        ) : null}
      </button>
    );
  }

  function renderExamLink(entry: WeekExamEntry) {
    const isDup = duplicateExamIds.has(entry.exam.id);
    return (
      <Link
        key={`exam:${entry.exam.id}`}
        href="/exams"
        className="exam-card-compact block w-full p-3.5 lg:p-2.5 text-left transition-colors"
        aria-label={`${entry.subject.name} exam, ${entry.time}, ${fmtTag(entry.exam)}`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <p className="font-mono text-[11px] leading-4 tabular-nums text-exam-ink">{entry.time}</p>
          {isDup ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-status-warn-ink" title={copy.week.possibleDuplicate}>
              <Copy size={11} aria-hidden="true" />
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm font-semibold lg:line-clamp-2 lg:text-xs leading-snug text-text">{entry.subject.name}</p>
        <p className="mt-1 font-mono text-xs lg:truncate lg:text-[11px] leading-4 text-text-muted">
          {entry.room?.code || copy.exams.roomTbd} / {copy.today.examOne}
        </p>
        <span className="tag tag-square tone-exam mt-2">{fmtTag(entry.exam)}</span>
      </Link>
    );
  }

  function renderDayItems(date: string): ReactNode[] {
    const items: Array<{ key: string; time: string; node: ReactNode }> = [
      ...(occurrencesByDate.get(date) ?? []).map((occurrence) => ({
        key: occurrence.key,
        time: occurrence.startTime,
        node: renderOccurrenceButton(occurrence)
      })),
      ...(examsByDate.get(date) ?? []).map((entry) => ({
        key: `exam:${entry.exam.id}`,
        time: entry.time,
        node: renderExamLink(entry)
      }))
    ];
    return items
      .sort((left, right) => {
        const timeDifference = left.time.localeCompare(right.time);
        return timeDifference !== 0 ? timeDifference : left.key.localeCompare(right.key);
      })
      .map((item) => item.node);
  }

  const selected = selectedOccurrence;
  const selectedException = selected?.exceptionId
    ? context.exceptions.find((exception) => exception.id === selected.exceptionId) ?? null
    : null;
  const selectedSlot = selected?.slotId
    ? context.slots.find((slot) => slot.id === selected.slotId) ?? null
    : null;
  const selectedIsCrossDayMoved = Boolean(
    selected && selectedException?.exception_type === "moved" && selectedException.target_date !== selected.date
  );
  const selectedCanEditBase = Boolean(selected && (canEdit || selected.subjectIsPersonal));
  const selectedCanEditMakeup = Boolean(selected && (canEdit || selected.isPersonalException || selected.subjectIsPersonal));
  const selectedCanRemove = Boolean(
    selected &&
      selectedException &&
      (scope === "personal" ? selected.isPersonalException : !selected.isPersonalException && canEdit)
  );
  const selectedComponent = selected
    ? context.components.find((component) => component.id === selected.componentId) ?? null
    : null;
  const selectedBreak = selected
    ? context.breaks.find((item) => selected.date >= item.start_date && selected.date <= item.end_date) ?? null
    : null;
  const activeDayOccurrences = occurrencesByDate.get(activeSelectedDay) ?? [];
  const activeDayExams = examsByDate.get(activeSelectedDay) ?? [];

  return (
    <>
      <div className="hidden lg:block">
        <PageHeader
          index="02"
          label={copy.week.label}
          title={weekTitle}
          description={`${formatWeekRange(weekStart, weekEnd, locale)} / ${semester.name}`}
          compact
          meta={
            <div className="flex flex-wrap items-center gap-1.5">
              {isVacation ? (
                <>
                  <span className="tag tone-warn">{vacationWeekLabel.toLowerCase()}</span>
                  {vacationBreak ? <span className="tag tone-muted">{vacationBreak.label}</span> : null}
                </>
              ) : examSessionActive ? (
                <span className="tag tone-exam">{copy.today.examSessionTag}</span>
              ) : (
                <>
                  <span className="tag tone-accent">
                    {parity === "odd" ? copy.today.oddWeek : copy.today.evenWeek}
                  </span>
                  {weekNumber >= 1 ? (
                    <span className="tag tone-muted">
                      {copy.today.weekWord} {weekNumber}
                    </span>
                  ) : null}
                </>
              )}
            </div>
          }
        />
      </div>

      <div className="mb-3 lg:hidden">
        <div className="section-heading">
          <span className="index">02</span>
          <span>{copy.week.label}</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-semibold leading-[1.08] tracking-[-0.035em] text-text">{weekTitle}</h1>
      </div>

      {!online ? <p className="hint mb-3">Offline. Timetable edits are locked until the connection returns.</p> : null}

      <div className="mb-3 flex items-center gap-1.5 lg:flex-wrap">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 lg:hidden">
          {isVacation ? (
            vacationBreak ? <span className="tag tone-muted max-w-full whitespace-normal break-words">{vacationBreak.label}</span> : null
          ) : examSessionActive ? (
            <span className="tag tone-exam">{copy.today.examSessionTag}</span>
          ) : (
            <span className="tag tone-accent">{parity === "odd" ? copy.today.oddWeek : copy.today.evenWeek}</span>
          )}
        </div>
        <div className="hidden items-center gap-1 lg:flex">
          <button
            type="button"
            className={buttonClass("secondary", "sm", "btn-icon")}
            onClick={() => shiftWeek(-1)}
            aria-label={copy.week.previousWeek}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
            <button
            type="button"
            className={buttonClass("secondary", "sm")}
            onClick={goToCurrentWeek}
            disabled={weekOffset === 0}
          >
            {copy.week.thisWeek}
          </button>
          <button
            type="button"
            className={buttonClass("secondary", "sm", "btn-icon")}
            onClick={() => shiftWeek(1)}
            aria-label={copy.week.nextWeek}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:shrink lg:flex-wrap">
          <div className="segmented hidden xl:inline-flex" role="group" aria-label="Week view mode">
            <button
              type="button"
              className="segmented-item"
              aria-pressed={viewMode === "timetable"}
              onClick={() => selectViewMode("timetable")}
            >
              <Clock size={14} aria-hidden="true" />
              {copy.week.viewTimetable}
            </button>
            <button
              type="button"
              className="segmented-item"
              aria-pressed={viewMode === "agenda"}
              onClick={() => selectViewMode("agenda")}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              {copy.week.viewAgenda}
            </button>
          </div>
          <button
            type="button"
            className={cn(
              buttonClass("secondary", "sm", "max-lg:min-h-11 max-lg:min-w-11"),
              showCancelled ? "border-accent bg-accent-soft text-text" : "text-text-muted"
            )}
            onClick={() => setShowCancelled((current) => !current)}
            aria-pressed={showCancelled}
            aria-label={copy.week.showCancelled}
            title={copy.week.showCancelled}
          >
            <Eye size={15} aria-hidden="true" />
            <span className="hidden sm:inline">{copy.week.showCancelled}</span>
          </button>
          <div ref={addMenuRef} className="relative">
            <button
              type="button"
              className={buttonClass("primary", "sm", "max-lg:min-h-11")}
              onClick={() => setAddMenuOpen((current) => !current)}
              disabled={!canMutate}
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
            >
              <Plus size={15} aria-hidden="true" />
              <span>{copy.week.addMenu}</span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            {addMenuOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-full z-40 mt-1.5 w-52 rounded-lg border border-border bg-surface p-1.5"
              >
                {canAddRecurringSlot ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-xs font-medium text-text hover:bg-surface-hover"
                    onClick={() => {
                      setAddMenuOpen(false);
                      openSlotEditor(null);
                    }}
                  >
                    <Plus size={14} className="text-accent-ink" aria-hidden="true" />
                    {copy.week.addSlot}
                  </button>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  disabled={!hasComponents}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-xs font-medium text-text hover:bg-surface-hover disabled:opacity-45"
                  onClick={() => {
                    setAddMenuOpen(false);
                    openNewMakeup();
                  }}
                >
                  <CalendarPlus size={14} className="text-status-safe-ink" aria-hidden="true" />
                  {copy.week.addMakeup}
                </button>
                <Link
                  href="/exams"
                  role="menuitem"
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-xs font-medium text-text hover:bg-surface-hover"
                  onClick={() => setAddMenuOpen(false)}
                >
                  <GraduationCap size={14} className="text-exam-ink" aria-hidden="true" />
                  {copy.week.addExam}
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {!hasComponents ? (
        <div className="mb-4">
          <EmptyState
            icon={CalendarPlus}
            title="The grid needs at least one component."
            description="Create a subject and a component first. Recurring slots attach to components, not directly to subjects."
          >
            <Link href="/subjects" className={buttonClass("secondary")}>
              Go to subjects
            </Link>
          </EmptyState>
        </div>
      ) : null}

      <div ref={desktopGridRef} className="hidden xl:block">
        {viewMode === "timetable" ? (
          <WeekTimetableGrid
            weekDates={weekDates}
            today={today}
            nowClock={nowClock}
            breaks={context.breaks}
            occurrencesByDate={occurrencesByDate}
            examsByDate={examsByDate}
            dayCombos={dayCombos}
            onSelectOccurrence={openOccurrence}
          />
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {weekDates.map((date) => {
              const dayBreak = context.breaks.find((item) => date >= item.start_date && date <= item.end_date) ?? null;
              const dayOccurrences = occurrencesByDate.get(date) ?? [];
              const dayExams = examsByDate.get(date) ?? [];
              const isDayFc = dayCombos.get(date)?.dayFc ?? false;
              const isToday = date === today;
              return (
                <section
                  key={date}
                  data-week-col
                  className="flex min-h-[15rem] min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface"
                  aria-label={formatWeekdayLong(date)}
                >
                  <div
                    className={cn(
                      "flex items-center justify-between gap-2 border-b border-border px-3 py-2.5",
                      isToday ? "bg-surface-hover" : ""
                    )}
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] leading-none text-text-muted">
                        {formatWeekdayShort(date, locale)}
                      </span>
                      <span className="font-mono text-sm font-medium leading-none tabular-nums text-text">
                        {date.slice(8, 10)}
                      </span>
                      {isDayFc ? (
                        <span className="day-fc-mark h-1.5 w-1.5 rounded-full" title={copy.today.dayFullCombo} aria-hidden="true" />
                      ) : null}
                    </div>
                    {isToday ? <span className="tag tone-accent">{copy.week.todayTag}</span> : null}
                  </div>
                  {dayBreak ? (
                    <p className="border-b border-border px-3 py-1.5 font-mono text-[10px] leading-4 text-text-muted">
                      {copy.week.breakLabel} / {dayBreak.label}
                    </p>
                  ) : null}
                  <div className="flex flex-1 flex-col gap-2 p-2">
                    {dayOccurrences.length === 0 && dayExams.length === 0 ? (
                      <p className="rounded-md border border-dashed border-border px-2 py-3 text-center font-mono text-[10px] leading-4 text-text-muted">
                        {dayBreak ? copy.week.paused : copy.week.noSessions}
                      </p>
                    ) : (
                      renderDayItems(date)
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <div className="xl:hidden">
        <div className="mb-3 hidden grid-cols-7 gap-1.5 lg:grid">
          {weekDates.map((date) => {
            const isSelected = date === activeSelectedDay;
            const isToday = date === today;
            const isDayFc = dayCombos.get(date)?.dayFc ?? false;
            return (
              <button
                key={date}
                type="button"
                onClick={() => selectMobileDay(date)}
                aria-pressed={isSelected}
                aria-label={formatDateLong(date)}
                className={cn(
                  "relative min-h-14 rounded-md border px-1 py-2 text-center transition-colors",
                  isSelected
                    ? "border-accent bg-accent-soft text-text"
                    : "border-border bg-surface text-text-muted hover:bg-surface-hover"
                )}
              >
                <span className="block font-mono text-[9px] leading-none">{formatWeekdayShort(date, locale)}</span>
                <span
                  className={cn(
                    "mt-1.5 block font-mono text-sm font-medium leading-none tabular-nums",
                    isToday && !isSelected ? "text-accent-ink" : ""
                  )}
                >
                  {date.slice(8, 10)}
                </span>
                {isDayFc ? (
                  <span
                    className="day-fc-mark absolute bottom-1 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full"
                    title="Day FC"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <section ref={mobileDayRef} id="week-day-schedule" className="panel overflow-hidden" aria-label={formatDateLong(activeSelectedDay, locale)}>
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <p className="eyebrow hidden lg:block">{formatWeekdayLong(activeSelectedDay, locale)}</p>
              <h2 className="text-sm font-medium leading-5 text-text lg:mt-1" aria-live="polite" aria-atomic="true">{formatDateLong(activeSelectedDay, locale)}</h2>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {activeDayFc ? (
                <InfoTip tip={copy.arcadeTips.dayFc} align="right">
                  <span className="tag rank-fc">{copy.today.dayFullCombo}</span>
                </InfoTip>
              ) : null}
              {activeSelectedDay === today ? <span className="tag tone-accent">{copy.week.todayTag}</span> : null}
            </div>
          </div>
          {(() => {
            const dayBreak =
              context.breaks.find(
                (item) => activeSelectedDay >= item.start_date && activeSelectedDay <= item.end_date
              ) ?? null;
            return dayBreak ? (
              <p className="border-b border-border px-4 py-2 font-mono text-[10px] leading-4 text-text-muted">
                break / {dayBreak.label}
              </p>
            ) : null;
          })()}
          <div className="space-y-2.5 p-3 lg:space-y-2">
            {activeDayOccurrences.length === 0 && activeDayExams.length === 0 ? (
              <p className="rounded-md border border-dashed border-border px-3 py-5 text-center font-mono text-[10px] leading-5 text-text-muted">
                {copy.week.noSessionsDay}
              </p>
            ) : (
              renderDayItems(activeSelectedDay)
            )}
          </div>
        </section>
      </div>

      <MobileWeekNavigator
        days={weekDates.map((date) => ({
          date,
          classes: (occurrencesByDate.get(date) ?? []).filter((occurrence) => !occurrence.isCancelled).length,
          exams: examsByDate.get(date)?.length ?? 0,
          fullCombo: dayCombos.get(date)?.dayFc ?? false
        }))}
        today={today}
        selectedDay={activeSelectedDay}
        onShiftWeek={shiftWeek}
        onCurrentWeek={goToCurrentWeek}
        onSelectDay={selectMobileDay}
      />

      {selected ? (
        <Drawer
          open
          onClose={() => setSelectedOccurrence(null)}
          eyebrow={formatDateLong(selected.date)}
          title={selected.subjectName}
        >
          <div className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                {selected.exceptionType ? (
                  <span className={cn("tag", EXCEPTION_TYPE_CLASS[selected.exceptionType])}>
                    {EXCEPTION_TYPE_LABEL[selected.exceptionType]}
                  </span>
                ) : null}
                {selected.isPersonalException ? <span className="tag tone-accent">just for you</span> : null}
                {selected.subjectIsPersonal ? <span className="tag tone-accent">personal subject</span> : null}
                {selected.source === "makeup" ? <span className="tag tone-safe">make-up</span> : null}
                {selected.isCancelled ? <span className="tag tone-danger">cancelled</span> : null}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs leading-5 text-text-secondary">
                <span className="tabular-nums">
                  {selected.startTime}–{selected.endTime}
                </span>
                <MetaSlash />
                <span>
                  {formatRoomAndComponent(
                    selected.roomLabel,
                    selectedComponent?.label?.trim() || copy.componentKind[selected.componentKind]
                  )}
                </span>
              </div>
              {selected.professorName ? (
                <p className="mt-1.5 font-mono text-xs leading-5 text-text-muted">{selected.professorName}</p>
              ) : null}
              {selectedBreak ? (
                <p className="mt-3 font-mono text-[10px] leading-5 text-text-muted">
                  inside {selectedBreak.label}; only one-off sessions appear here.
                </p>
              ) : null}
              {selected.exceptionReason ? (
                <p className="panel-quiet mt-4 p-3 text-sm leading-6 text-text-secondary">{selected.exceptionReason}</p>
              ) : null}
              <ScopeBanner
                className="mt-4"
                scope={selected.subjectIsPersonal || selected.isPersonalException ? "personal" : "group"}
                label={
                  selected.subjectIsPersonal || selected.isPersonalException
                    ? copy.subjects.personal
                    : activeGroup
                      ? formatGroupFull(activeGroup)
                      : copy.subjects.shared
                }
                detail={
                  selected.subjectIsPersonal || selected.isPersonalException
                    ? copy.today.onlyYou
                    : copy.subjects.shared
                }
              />
              {!selected.subjectIsPersonal ? (
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <Link
                    href={`/history?q=${encodeURIComponent(selected.subjectName)}`}
                    onClick={() => setSelectedOccurrence(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink hover:underline"
                  >
                    <History size={13} aria-hidden="true" />
                    {copy.week.viewHistory}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const label = `${selected.subjectName} · ${formatDateLong(selected.date, locale)} ${selected.startTime} (${selected.roomLabel})`;
                      setSuggestTarget({ entityId: selected.slotId, label });
                      setSelectedOccurrence(null);
                    }}
                    disabled={!online}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text disabled:opacity-45"
                  >
                    <Flag size={13} aria-hidden="true" />
                    {copy.history.suggestCorrection}
                  </button>
                </div>
              ) : null}
            </div>

            {selected.source === "makeup" && selectedException ? (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="label">make-up session</p>
                {selectedCanEditMakeup ? (
                  <>
                    <button
                      type="button"
                      className={buttonClass("secondary", "md", "w-full")}
                      onClick={() => openMakeupEditor(selectedException)}
                      disabled={!canMutate}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit make-up
                    </button>
                    <button
                      type="button"
                      className={buttonClass("danger", "md", "w-full")}
                      onClick={() => requestRemoveException(selectedException, "makeup")}
                      disabled={!canMutate}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove make-up
                    </button>
                  </>
                ) : (
                  <p className="hint">This is a group-wide make-up managed by an Editor or Șef de grupă.</p>
                )}
              </div>
            ) : selectedIsCrossDayMoved && selectedException ? (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="label">moved session</p>
                <p className="text-sm leading-6 text-text-muted">
                  This session normally belongs to {formatDateLong(selectedException.target_date)}. Remove the move to put
                  it back, or edit the base slot.
                </p>
                {selectedSlot && selectedCanEditBase ? (
                  <button
                    type="button"
                    className={buttonClass("secondary", "md", "w-full")}
                    onClick={() => openSlotEditor(selectedSlot)}
                    disabled={!canMutate}
                  >
                    <Pencil size={15} aria-hidden="true" />
                    Edit base slot
                  </button>
                ) : null}
                {selectedCanRemove ? (
                  <button
                    type="button"
                    className={buttonClass("danger", "md", "w-full")}
                    onClick={() => requestRemoveException(selectedException, "override")}
                    disabled={!canMutate}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove move
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="border-t border-border pt-4">
                  <p className="label">one-off updates apply to</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={scope === "group"}
                      onClick={() => setScope("group")}
                      disabled={selected.subjectIsPersonal || !canEdit}
                      className={cn(
                        "min-h-12 rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        scope === "group" && !selected.subjectIsPersonal && canEdit
                          ? "border-accent bg-accent-soft text-text"
                          : "border-border text-text-muted hover:bg-surface-hover"
                      )}
                    >
                      <span className="block text-sm font-medium">Group-wide</span>
                      <span className="mt-0.5 block text-xs leading-5 text-text-muted">
                        {!canEdit
                          ? "Editor / Șef de grupă only"
                          : selected.subjectIsPersonal
                            ? "Not available on personal subjects"
                            : "Everyone sees it"}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={scope === "personal"}
                      onClick={() => setScope("personal")}
                      className={cn(
                        "min-h-12 rounded-md border px-3 py-2.5 text-left transition-colors",
                        scope === "personal"
                          ? "border-accent bg-accent-soft text-text"
                          : "border-border text-text-muted hover:bg-surface-hover"
                      )}
                    >
                      <span className="block text-sm font-medium">Just for me</span>
                      <span className="mt-0.5 block text-xs leading-5 text-text-muted">Personal overlay</span>
                    </button>
                  </div>
                  <p className="hint">
                    {selected.subjectIsPersonal
                      ? "Personal subjects can only have personal overrides."
                      : "One-off actions only affect this date. Personal overlays win over group changes."}
                  </p>
                </div>

                <div className="space-y-2 border-t border-border pt-4">
                  <p className="label">this date only</p>
                  {selectedCanEditBase ? (
                    <button
                      type="button"
                      className={buttonClass("secondary", "md", "w-full")}
                      onClick={() => selectedSlot && openSlotEditor(selectedSlot)}
                      disabled={!canMutate || !selectedSlot}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit base slot
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={buttonClass("secondary", "md", "w-full")}
                    onClick={() => openOneOff("room_change")}
                    disabled={!canMutate || !selectedSlot}
                  >
                    <MapPin size={15} aria-hidden="true" />
                    Change room (this day only)
                  </button>
                  <button
                    type="button"
                    className={buttonClass("secondary", "md", "w-full")}
                    onClick={() => openOneOff("moved")}
                    disabled={!canMutate || !selectedSlot}
                  >
                    <CalendarClock size={15} aria-hidden="true" />
                    Move (this day only)
                  </button>
                  <button
                    type="button"
                    className={buttonClass("danger", "md", "w-full")}
                    onClick={() => openOneOff("cancelled")}
                    disabled={!canMutate || !selectedSlot || selected.isCancelled}
                  >
                    <Ban size={15} aria-hidden="true" />
                    Cancel (this day only)
                  </button>
                  {selectedCanRemove && selectedException ? (
                    <button
                      type="button"
                      className={buttonClass("ghost", "md", "w-full")}
                      onClick={() => requestRemoveException(selectedException, "override")}
                      disabled={!canMutate}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove this override
                    </button>
                  ) : null}
                  {!online ? (
                    <p className="hint">Reconnect to edit the timetable.</p>
                  ) : !selectedSlot ? (
                    <p className="hint">This occurrence has no base slot to override.</p>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </Drawer>
      ) : null}

      {slotModal && userId && groupId ? (
        <SlotModal
          slot={slotModal.slot}
          components={editableComponents}
          subjects={context.subjects}
          rooms={context.rooms}
          groupId={groupId}
          canEditGroup={canEdit}
          canBroadcast={canBroadcast}
          seriesName={activeGroup?.series}
          userId={userId}
          defaultDay={isoDayOfWeek(activeSelectedDay)}
          onClose={() => setSlotModal(null)}
          onSaved={async () => {
            setSlotModal(null);
            await load(true);
          }}
          onDeleteRequest={
            slotModal.slot
              ? (slot) => {
                  setSlotModal(null);
                  setDeleteSlotTarget(slot);
                }
              : undefined
          }
        />
      ) : null}

      {makeupModal && userId ? (
        <MakeupModal
          components={context.components}
          subjects={context.subjects}
          rooms={context.rooms}
          canEditGroup={canEdit}
          userId={userId}
          existing={makeupModal.exception}
          defaultDate={makeupModal.defaultDate}
          onClose={() => setMakeupModal(null)}
          onSaved={async () => {
            setMakeupModal(null);
            setSelectedOccurrence(null);
            await load(true);
          }}
        />
      ) : null}

      {exceptionAction && userId ? (
        <ExceptionModal
          occurrence={exceptionAction.occurrence}
          mode={exceptionAction.mode}
          scope={exceptionAction.scope}
          existing={exceptionAction.existing}
          rooms={context.rooms}
          userId={userId}
          onClose={() => setExceptionAction(null)}
          onSaved={async () => {
            setExceptionAction(null);
            await load(true);
          }}
        />
      ) : null}

      {suggestTarget && groupId && userId ? (
        <SuggestCorrectionModal
          groupId={groupId}
          groupLabel={activeGroup ? formatGroupFull(activeGroup) : copy.subjects.shared}
          userId={userId}
          initialEntityType="schedule_slot"
          initialEntityId={suggestTarget.entityId}
          initialTargetLabel={suggestTarget.label}
          onClose={() => setSuggestTarget(null)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteSlotTarget)}
        onClose={() => {
          if (!deletingSlot) {
            setDeleteSlotTarget(null);
          }
        }}
        onConfirm={handleDeleteSlot}
        title="Delete this base slot?"
        description={
          deleteSlotTarget ? (
            <p>
              <strong className="text-text">
                {WEEKDAY_OPTIONS.find((option) => option.value === deleteSlotTarget.day_of_week)?.label ?? "Weekly"}{" "}
                {deleteSlotTarget.start_time.slice(0, 5)}–{deleteSlotTarget.end_time.slice(0, 5)}
              </strong>{" "}
              will disappear from every matching week. It is a soft delete and can be restored from history.
            </p>
          ) : null
        }
        confirmLabel="Delete base slot"
        busy={deletingSlot}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => {
          if (!removingException) {
            setRemoveTarget(null);
          }
        }}
        onConfirm={handleRemoveException}
        title={removeTarget?.kind === "makeup" ? "Remove this make-up?" : "Remove this one-off override?"}
        description={
          removeTarget ? (
            <p>
              <strong className="text-text">{formatDateLong(removeTarget.exception.target_date)}</strong> will return to
              the base timetable. The {removeTarget.kind === "makeup" ? "make-up" : "override"} is soft-deleted and stays
              recoverable from history.
            </p>
          ) : null
        }
        confirmLabel={removeTarget?.kind === "makeup" ? "Remove make-up" : "Remove override"}
        busy={removingException}
      />
    </>
  );
}
