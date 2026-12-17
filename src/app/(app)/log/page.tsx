"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ClipboardList,
  FileText,
  Image as ImageIcon,
  NotebookPen,
  X
} from "lucide-react";
import { DateInput } from "@/components/DateInput";
import { useGroup } from "@/components/GroupProvider";
import { useMotion } from "@/components/MotionProvider";
import { useOnline } from "@/components/OfflineProvider";
import { StaggerReveal } from "@/components/Reveal";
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
import { findSessionLog, saveSessionWithProof } from "@/lib/attendance-client";
import { getErrorMessage } from "@/lib/errors";
import { pulseElement } from "@/lib/motion";
import {
  ATTENDANCE_SOURCE_LABEL,
  ATTENDANCE_STATUS_CLASS,
  ATTENDANCE_STATUS_LABEL,
  COMPONENT_KIND_LABEL,
  EXCEPTION_TYPE_CLASS,
  EXCEPTION_TYPE_LABEL,
  componentDisplayName
} from "@/lib/labels";
import {
  getAuthenticatedUser,
  loadAttendanceLogs,
  loadScheduleContext,
  type ScheduleContext
} from "@/lib/queries";
import { resolveOccurrences, type EffectiveOccurrence } from "@/lib/schedule";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useNow } from "@/lib/useNow";
import {
  formatDateLong,
  isValidDateString,
  todayInBucharest
} from "@/lib/time";
import type {
  AttendanceLogRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";
import { attendanceFormSchema } from "@/lib/validation";

type LogSource = "regular" | "guest_group" | "makeup";

const STATUS_ACTIONS = [
  { status: "present", label: "Signed", hint: "present", tone: "tone-safe", icon: Check },
  { status: "absent", label: "Missed", hint: "absent", tone: "tone-danger", icon: X },
  { status: "no_sheet", label: "No sheet", hint: "no sheet", tone: "tone-warn", icon: FileText }
] as const;

const SOURCE_OPTIONS: Array<{ value: LogSource; label: string }> = [
  { value: "regular", label: "regular" },
  { value: "guest_group", label: "guest group" },
  { value: "makeup", label: "make-up" }
];

function QuickLogForm({
  component,
  subject,
  occurrence,
  date,
  existingLog,
  userId,
  onSaved
}: {
  component: SubjectComponentRow;
  subject: SubjectRow;
  occurrence: EffectiveOccurrence | null;
  date: string;
  existingLog: AttendanceLogRow | null;
  userId: string;
  onSaved: (log: AttendanceLogRow) => void;
}) {
  const initialSource: LogSource =
    existingLog && existingLog.source_type !== "manual_adjust"
      ? existingLog.source_type
      : occurrence?.source === "makeup"
        ? "makeup"
        : "regular";
  const [sourceType, setSourceType] = useState<LogSource>(initialSource);
  const [guestGroupCode, setGuestGroupCode] = useState(existingLog?.guest_group_code ?? "");
  const [note, setNote] = useState(existingLog?.note ?? "");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState<"present" | "absent" | "no_sheet" | null>(null);
  const online = useOnline();
  const { notify } = useToast();
  const { reducedMotion } = useMotion();
  const actionButtonRefs = useRef<Partial<Record<"present" | "absent" | "no_sheet", HTMLButtonElement | null>>>({});

  async function saveWithStatus(status: "present" | "absent" | "no_sheet") {
    if (!online || savingStatus) {
      return;
    }
    setFormError(null);
    const parsed = attendanceFormSchema.safeParse({
      component_id: component.id,
      session_date: date,
      status,
      source_type: sourceType,
      guest_group_code: guestGroupCode,
      note
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the attendance details.");
      return;
    }
    setSavingStatus(status);
    try {
      const supabase = getSupabaseBrowserClient();
      const existing = existingLog ?? (await findSessionLog(supabase, userId, component.id, date));
      const result = await saveSessionWithProof(supabase, {
        id: existing?.id ?? crypto.randomUUID(),
        userId,
        componentId: component.id,
        sessionDate: date,
        status,
        sourceType,
        slotId: occurrence?.slotId ?? existing?.slot_id ?? null,
        exceptionId: occurrence?.exceptionId ?? existing?.exception_id ?? null,
        guestGroupCode: sourceType === "guest_group" ? guestGroupCode : null,
        note,
        proofFile
      });
      if (result.proofError) {
        notify(`Attendance saved, but the proof upload failed: ${result.proofError}`, "error");
      } else {
        notify(`${componentDisplayName(component)}: ${ATTENDANCE_STATUS_LABEL[status].toLowerCase()} on ${date}.`);
      }
      setProofFile(null);
      setFileInputKey((current) => current + 1);
      pulseElement(actionButtonRefs.current[status] ?? null, { scale: 1.06, reduced: reducedMotion });
      onSaved(result.log);
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSavingStatus(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        index="log"
        label="quick attendance"
        title="Quick log"
        description={`${subject.name} · ${formatDateLong(date)}`}
      />

      {!online ? <p className="hint mb-4">Offline. Reconnect to save attendance.</p> : null}

      <StaggerReveal>
        <section data-reveal className="panel overflow-hidden">
        <div className="border-b border-border p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: subject.color }}
              aria-hidden="true"
            />
            <span className="eyebrow">{subject.name}</span>
            <span className="tag tone-muted">{COMPONENT_KIND_LABEL[component.kind]}</span>
            {subject.is_personal ? <span className="tag tone-accent">Personal</span> : null}
            {existingLog ? (
              <span className={cn("tag", ATTENDANCE_STATUS_CLASS[existingLog.status])}>
                current / {ATTENDANCE_STATUS_LABEL[existingLog.status].toLowerCase()}
              </span>
            ) : (
              <span className="tag tone-muted">not logged yet</span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.035em] text-text">
            {componentDisplayName(component)}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
            <span>{formatDateLong(date)}</span>
            {occurrence ? (
              <>
                <MetaSlash />
                <span className="tabular-nums">
                  {occurrence.startTime}–{occurrence.endTime}
                </span>
                <MetaSlash />
                <span>{occurrence.roomLabel}</span>
                <MetaSlash />
                <span>{occurrence.parity} week</span>
              </>
            ) : null}
          </div>
          {occurrence?.exceptionType ? (
            <div className="mt-3">
              <span className={cn("tag", EXCEPTION_TYPE_CLASS[occurrence.exceptionType])}>
                {EXCEPTION_TYPE_LABEL[occurrence.exceptionType]}
              </span>
            </div>
          ) : null}
          {!occurrence ? (
            <p className="mt-3 text-xs leading-5 text-text-muted">
              No active session for this component on this date. You can still record a guest group or a make-up.
            </p>
          ) : null}
          {existingLog ? (
            <p className="mt-3 text-xs leading-5 text-text-muted">
              A log already exists for this date. Saving again updates it.
              {existingLog.proof_path ? " Picking a new photo replaces the current proof." : ""}
            </p>
          ) : null}
        </div>

        <form onSubmit={(event) => event.preventDefault()} className="space-y-5 p-5" noValidate>
          <fieldset>
            <legend className="label">session type</legend>
            <div className="grid grid-cols-3 gap-2">
              {SOURCE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    "min-h-11 rounded-md border px-2 py-2 text-sm font-medium transition-colors",
                    sourceType === option.value
                      ? "border-accent bg-accent-soft text-text"
                      : "border-border text-text-muted hover:bg-surface-hover"
                  )}
                  aria-pressed={sourceType === option.value}
                  onClick={() => setSourceType(option.value)}
                  disabled={Boolean(savingStatus)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>

          {sourceType === "guest_group" ? (
            <div>
              <label htmlFor="log-guest-code" className="label">
                guest group code
              </label>
              <input
                id="log-guest-code"
                className="input font-mono uppercase"
                value={guestGroupCode}
                onChange={(event) => setGuestGroupCode(event.target.value)}
                placeholder="e.g. 1004"
                maxLength={40}
                disabled={Boolean(savingStatus)}
              />
              <p className="hint">Optional. Useful when you attend another group&apos;s seminar.</p>
            </div>
          ) : null}

          <div>
            <label htmlFor="log-page-note" className="label">
              note
            </label>
            <textarea
              id="log-page-note"
              className="textarea"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Recovered with group 1004, room 2201."
              maxLength={500}
              disabled={Boolean(savingStatus)}
            />
          </div>

          <div>
            <label htmlFor="log-page-proof" className="label">
              photo proof
            </label>
            <input
              key={fileInputKey}
              id="log-page-proof"
              type="file"
              accept="image/*"
              capture="environment"
              className="block w-full cursor-pointer rounded-md border border-border bg-bg px-3 py-2 text-sm text-text-secondary file:mr-3 file:rounded file:border-0 file:bg-surface-hover file:px-3 file:py-1.5 file:font-mono file:text-xs file:text-text-secondary hover:border-text-muted"
              onChange={(event) => setProofFile(event.target.files?.[0] ?? null)}
              disabled={Boolean(savingStatus)}
            />
            <p className="hint">
              {proofFile ? `Selected: ${proofFile.name}` : "Optional. Resized to WebP before upload; stored privately."}
            </p>
          </div>

          <div className="border-t border-border pt-5">
            <p className="label">save this session as</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {STATUS_ACTIONS.map((action) => {
                const Icon = action.icon;
                const active = existingLog?.status === action.status;
                const busy = savingStatus === action.status;
                return (
                  <button
                    key={action.status}
                    ref={(el) => {
                      actionButtonRefs.current[action.status] = el;
                    }}
                    type="button"
                    onClick={() => void saveWithStatus(action.status)}
                    disabled={!online || savingStatus !== null}
                    aria-label={`Save as ${action.label}`}
                    className={cn(
                      "flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-lg border px-3 py-4 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      active ? action.tone : "border-border bg-bg text-text-secondary hover:bg-surface-hover hover:text-text"
                    )}
                  >
                    {busy ? <Spinner size={19} /> : <Icon size={19} aria-hidden="true" />}
                    <span>{action.label}</span>
                    <span className="font-mono text-[10px] font-normal opacity-80">{action.hint}</span>
                  </button>
                );
              })}
            </div>
            <p className="hint mt-2">Each button saves immediately. Changes are recorded against {formatDateLong(date)}.</p>
          </div>

          {existingLog ? (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-bg px-3 py-2 font-mono text-[10px] leading-5 text-text-muted">
              <NotebookPen size={12} aria-hidden="true" />
              existing log / {ATTENDANCE_SOURCE_LABEL[existingLog.source_type]}
              {existingLog.source_type === "guest_group" && existingLog.guest_group_code
                ? ` / group ${existingLog.guest_group_code}`
                : ""}
              {existingLog.proof_path ? (
                <>
                  <MetaSlash />
                  <ImageIcon size={12} aria-hidden="true" />
                  proof attached
                </>
              ) : null}
            </div>
          ) : null}

          {formError ? <FormError message={formError} /> : null}
        </form>
      </section>

      <div data-reveal className="mt-5 flex flex-wrap items-center gap-2">
        <Link href="/log" className={buttonClass("ghost", "sm")}>
          <NotebookPen size={14} aria-hidden="true" />
          Choose another session
        </Link>
        <Link href="/attendance" className={buttonClass("ghost", "sm")}>
          <ArrowLeft size={14} aria-hidden="true" />
          Back to attendance
        </Link>
      </div>
      </StaggerReveal>
    </div>
  );
}

function QuickLogView() {
  const { activeGroup } = useGroup();
  const groupId = activeGroup?.id ?? null;
  const router = useRouter();
  const searchParams = useSearchParams();
  const componentParam = searchParams.get("component");
  const dateParam = searchParams.get("date");
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pickerComponentId, setPickerComponentId] = useState("");
  const [pickerDate, setPickerDate] = useState("");
  const [pickerError, setPickerError] = useState<string | null>(null);
  const now = useNow();

  const load = useCallback(async () => {
    if (!groupId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const [schedule, entries] = await Promise.all([
        loadScheduleContext(supabase, user.id, groupId),
        loadAttendanceLogs(supabase, user.id)
      ]);
      setContext(schedule);
      setLogs(entries);
      setUserId(user.id);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const today = now ? todayInBucharest(now) : "";
  const selectedDate = dateParam && isValidDateString(dateParam) ? dateParam : today;
  const selectedComponent = context && componentParam
    ? context.components.find((component) => component.id === componentParam) ?? null
    : null;
  const selectedSubject = selectedComponent && context
    ? context.subjects.find((subject) => subject.id === selectedComponent.subject_id) ?? null
    : null;

  const dayOccurrences = useMemo(() => {
    if (!context?.semester || !selectedComponent || !userId || !selectedDate) {
      return [];
    }
    return resolveOccurrences({
      startDate: selectedDate,
      endDate: selectedDate,
      semester: context.semester,
      breaks: context.breaks,
      slots: context.slots,
      exceptions: context.exceptions,
      components: context.components,
      subjects: context.subjects,
      rooms: context.rooms,
      userId
    });
  }, [context, selectedComponent, userId, selectedDate]);

  const occurrence = selectedComponent
    ? dayOccurrences.find((item) => item.componentId === selectedComponent.id && !item.isCancelled) ?? null
    : null;

  const existingLog = useMemo(() => {
    if (!selectedComponent || !selectedDate) {
      return null;
    }
    const matches = logs
      .filter(
        (log) =>
          log.component_id === selectedComponent.id &&
          log.session_date === selectedDate &&
          log.status !== "manual"
      )
      .slice()
      .sort((left, right) => right.created_at.localeCompare(left.created_at));
    return matches[0] ?? null;
  }, [logs, selectedComponent, selectedDate]);

  if (loading || !now) {
    return <PageLoader />;
  }

  if (error || !context) {
    return (
      <>
        <PageHeader index="log" label="quick attendance" title="Quick log" description="The quick log could not be loaded." />
        <EmptyState icon={AlertTriangle} title="Quick log is out of reach." description={error ?? "Try again in a moment."}>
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
        <PageHeader index="log" label="quick attendance" title="Quick log" description="Attendance belongs to an active semester." />
        <EmptyState
          icon={ClipboardList}
          title="No active semester yet."
          description="Create and activate a semester in settings before logging attendance."
        >
          <Link href="/settings" className={buttonClass("secondary")}>
            Open settings
          </Link>
        </EmptyState>
      </>
    );
  }

  if (context.components.length === 0) {
    return (
      <>
        <PageHeader index="log" label="quick attendance" title="Quick log" description="There is nothing to log against yet." />
        <EmptyState
          icon={ClipboardList}
          title="No components to log."
          description="Add a subject and at least one component, then return to this page."
        >
          <Link href="/subjects" className={buttonClass("secondary")}>
            Go to subjects
          </Link>
        </EmptyState>
      </>
    );
  }

  if (selectedComponent && selectedSubject && userId) {
    return (
      <QuickLogForm
        key={`${selectedComponent.id}:${selectedDate}:${existingLog?.id ?? "new"}`}
        component={selectedComponent}
        subject={selectedSubject}
        occurrence={occurrence}
        date={selectedDate}
        existingLog={existingLog}
        userId={userId}
        onSaved={(log) => {
          setLogs((current) => [log, ...current.filter((item) => item.id !== log.id)]);
        }}
      />
    );
  }

  const effectivePickerComponentId =
    pickerComponentId && context.components.some((component) => component.id === pickerComponentId)
      ? pickerComponentId
      : context.components[0]?.id ?? "";
  const effectivePickerDate = pickerDate || today;
  const subjectById = new Map(context.subjects.map((subject) => [subject.id, subject]));

  function openPickerSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPickerError(null);
    if (!effectivePickerComponentId) {
      setPickerError("Choose a component.");
      return;
    }
    if (!isValidDateString(effectivePickerDate)) {
      setPickerError("Choose a valid date.");
      return;
    }
    router.replace(
      `/log?component=${encodeURIComponent(effectivePickerComponentId)}&date=${encodeURIComponent(effectivePickerDate)}`
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        index="log"
        label="quick attendance"
        title="Quick log"
        description="Choose the component and date you want to record, then save it in one tap."
      />
      <section className="panel p-5 sm:p-6">
        {componentParam ? (
          <p className="tone-warn mb-4 rounded-md border px-3 py-2 text-sm leading-5">
            That quick-log link does not point to a component you can access. Pick one below.
          </p>
        ) : null}
        <form onSubmit={openPickerSession} className="space-y-4" noValidate>
          <div>
            <label htmlFor="picker-component" className="label">
              component
            </label>
            <select
              id="picker-component"
              className="select"
              value={effectivePickerComponentId}
              onChange={(event) => setPickerComponentId(event.target.value)}
              data-autofocus
            >
              {context.components.map((component) => {
                const subject = subjectById.get(component.subject_id);
                return (
                  <option key={component.id} value={component.id}>
                    {subject?.name ?? "Subject"} · {componentDisplayName(component)}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label htmlFor="picker-date" className="label">
              session date
            </label>
            <DateInput
              id="picker-date"
              value={effectivePickerDate}
              onChange={setPickerDate}
              required
            />
          </div>
          {pickerError ? <FormError message={pickerError} /> : null}
          <button type="submit" className={buttonClass("primary", "md", "w-full")}>
            <NotebookPen size={16} aria-hidden="true" />
            Open quick log
          </button>
        </form>
        <p className="hint mt-4">
          Quick links from a reminder already include the component and date. This picker is for opening the page from the
          menu.
        </p>
      </section>
    </div>
  );
}

export default function LogPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <QuickLogView />
    </Suspense>
  );
}
