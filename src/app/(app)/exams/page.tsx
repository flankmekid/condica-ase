"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock, GraduationCap, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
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
import { getErrorMessage } from "@/lib/errors";
import { getAuthenticatedUser, loadScheduleContext, type ScheduleContext } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useNow } from "@/lib/useNow";
import {
  bucharestDateAndTimeToIso,
  bucharestDateTimeParts,
  diffCalendarDays,
  formatDateMedium,
  formatTimestamp,
  toBucharestDateTimeInput,
  todayInBucharest
} from "@/lib/time";
import type { SubjectRow } from "@/types/db";
import { subjectExamFormSchema, subjectExamUpdateSchema } from "@/lib/validation";

type ExamFormState = {
  subject_id: string;
  exam_date: string;
  exam_time: string;
  exam_room_id: string;
  exam_notes: string;
};

type ExamEntry = {
  subject: SubjectRow;
  examAt: string;
  date: string;
  time: string;
  timestamp: number;
  days: number;
};

const emptyForm: ExamFormState = {
  subject_id: "",
  exam_date: "",
  exam_time: "",
  exam_room_id: "",
  exam_notes: ""
};

export default function ExamsPage() {
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectRow | null>(null);
  const [form, setForm] = useState<ExamFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<SubjectRow | null>(null);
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
    return context.subjects
      .filter((subject): subject is SubjectRow & { exam_at: string } => Boolean(subject.exam_at))
      .map((subject) => {
        const parts = bucharestDateTimeParts(subject.exam_at);
        return {
          subject,
          examAt: subject.exam_at,
          date: parts.date,
          time: parts.time,
          timestamp: new Date(subject.exam_at).getTime(),
          days: diffCalendarDays(parts.date, today)
        };
      })
      .sort((left, right) => left.timestamp - right.timestamp);
  }, [context, today]);

  const upcomingExams = useMemo(() => exams.filter((exam) => exam.date >= today), [exams, today]);
  const pastExams = useMemo(() => exams.filter((exam) => exam.date < today).reverse(), [exams, today]);
  const addableSubjects = useMemo(
    () => (context?.subjects ?? []).filter((subject) => !subject.exam_at),
    [context?.subjects]
  );

  function openAdd() {
    const firstSubject = addableSubjects[0];
    if (!firstSubject) {
      return;
    }
    setEditing(null);
    setForm({ ...emptyForm, subject_id: firstSubject.id });
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(subject: SubjectRow) {
    const local = toBucharestDateTimeInput(subject.exam_at);
    const [examDate, examTime] = local.split("T");
    setEditing(subject);
    setForm({
      subject_id: subject.id,
      exam_date: examDate ?? "",
      exam_time: examTime ?? "",
      exam_room_id: subject.exam_room_id ?? "",
      exam_notes: subject.exam_notes ?? ""
    });
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) {
      return;
    }
    setModalOpen(false);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsedForm = subjectExamFormSchema.safeParse({
      subject_id: form.subject_id,
      exam_date: form.exam_date,
      exam_time: form.exam_time,
      exam_room_id: form.exam_room_id || null,
      exam_notes: form.exam_notes
    });
    if (!parsedForm.success) {
      setFormError(parsedForm.error.issues[0]?.message ?? "Check the exam details.");
      return;
    }
    if (!userId) {
      setFormError("Your session is missing. Sign in again.");
      return;
    }
    const parsedUpdate = subjectExamUpdateSchema.safeParse({
      exam_at: bucharestDateAndTimeToIso(parsedForm.data.exam_date, parsedForm.data.exam_time),
      exam_room_id: parsedForm.data.exam_room_id,
      exam_notes: parsedForm.data.exam_notes
    });
    if (!parsedUpdate.success) {
      setFormError(parsedUpdate.error.issues[0]?.message ?? "Check the exam details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase
        .from("subjects")
        .update({ ...parsedUpdate.data, updated_by: userId })
        .eq("id", parsedForm.data.subject_id);
      if (updateError) {
        throw new Error(updateError.message);
      }
      const subject = context?.subjects.find((item) => item.id === parsedForm.data.subject_id);
      notify(editing ? `${subject?.name ?? "Exam"} updated.` : `Exam added for ${subject?.name ?? "subject"}.`);
      setModalOpen(false);
      await load(true);
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveExam() {
    if (!removeTarget || !userId) {
      return;
    }
    const parsed = subjectExamUpdateSchema.safeParse({ exam_at: null, exam_room_id: null, exam_notes: null });
    if (!parsed.success) {
      notify("The exam could not be cleared.", "error");
      return;
    }
    setRemoving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase
        .from("subjects")
        .update({ ...parsed.data, updated_by: userId })
        .eq("id", removeTarget.id);
      if (updateError) {
        throw new Error(updateError.message);
      }
      notify(`${removeTarget.name}: exam removed from the calendar.`);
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

  function renderExamCard(exam: ExamEntry, isPast: boolean) {
    const room = context?.rooms.find((item) => item.id === exam.subject.exam_room_id) ?? null;
    const toneClass =
      exam.days <= 2 ? "text-status-danger-ink" : exam.days <= 7 ? "text-status-warn-ink" : "text-status-track-ink";
    return (
      <article
        key={exam.subject.id}
        className={cn("panel p-4 sm:p-5", isPast ? "opacity-70" : "")}
        style={isPast ? undefined : { borderLeftColor: exam.subject.color, borderLeftWidth: 3 }}
      >
        <div className="flex gap-4 sm:gap-5">
          <div className="w-[64px] shrink-0 text-right font-mono tabular-nums">
            {isPast ? (
              <>
                <p className="text-2xl font-semibold leading-none tracking-[-0.05em] text-text-muted">
                  {String(Math.abs(exam.days)).padStart(2, "0")}
                </p>
                <p className="mt-2 text-[10px] leading-none text-text-muted">
                  {Math.abs(exam.days) === 1 ? "day ago" : "days ago"}
                </p>
              </>
            ) : (
              <>
                <p className={cn("text-4xl font-semibold leading-none tracking-[-0.06em]", toneClass)}>
                  {String(exam.days).padStart(2, "0")}
                </p>
                <p className="mt-2 text-[10px] leading-none text-text-muted">{exam.days === 1 ? "day" : "days"}</p>
              </>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">{isPast ? "past exam" : "upcoming exam"}</p>
                <h2 className="mt-1.5 text-lg font-semibold leading-tight tracking-[-0.025em] text-text">
                  {exam.subject.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
                  <span>{formatDateMedium(exam.date)}</span>
                  <MetaSlash />
                  <span>{exam.time}</span>
                  <MetaSlash />
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} aria-hidden="true" />
                    {room?.code || "room TBD"}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className={buttonClass("ghost", "sm", "btn-icon")}
                  onClick={() => openEdit(exam.subject)}
                  disabled={!online}
                  aria-label={`Edit exam for ${exam.subject.name}`}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={buttonClass("ghost", "sm", "btn-icon")}
                  onClick={() => setRemoveTarget(exam.subject)}
                  disabled={!online}
                  aria-label={`Remove exam for ${exam.subject.name}`}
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
              {exam.subject.exam_notes ? (
                <p className="mt-2 border-l border-border pl-3 text-sm leading-6 text-text-secondary">
                  {exam.subject.exam_notes}
                </p>
              ) : null}
            </div>

            {!isPast ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "tag",
                    exam.days <= 2 ? "tone-danger" : exam.days <= 7 ? "tone-warn" : "tone-track"
                  )}
                >
                  {exam.days === 0 ? "today" : exam.days === 1 ? "tomorrow" : `in ${exam.days} days`}
                </span>
                <span className="meta">updated {formatTimestamp(exam.subject.updated_at)}</span>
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
        description="Every exam in one chronological line, with a countdown that does not need a calculator."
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
          <button
            type="button"
            className={buttonClass("primary")}
            onClick={openAdd}
            disabled={!online || addableSubjects.length === 0}
            title={addableSubjects.length === 0 ? "Every subject already has an exam." : undefined}
          >
            <Plus size={16} aria-hidden="true" />
            Add exam
          </button>
        }
      />

      {!online ? <p className="hint mb-4">Offline. Exam edits are locked until the connection returns.</p> : null}

      {context.subjects.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No subjects to put on the calendar."
          description="Create a subject first, then come back and pin its exam date."
        >
          <Link href="/subjects" className={buttonClass("secondary")}>
            Go to subjects
          </Link>
        </EmptyState>
      ) : exams.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No exams scheduled yet."
          description="Add the first exam date and the countdown starts here."
        >
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={openAdd}
            disabled={!online || addableSubjects.length === 0}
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

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? "Edit exam" : "Add exam"}
        description={
          editing
            ? "Update the date, time, room, or sitting note."
            : "Choose a subject that does not have an exam yet."
        }
        footer={
          <>
            <button type="button" className={buttonClass("secondary")} onClick={closeModal} disabled={saving}>
              Cancel
            </button>
            <button
              type="submit"
              form="exam-form"
              className={buttonClass("primary")}
              disabled={saving || !online}
            >
              {saving ? <Spinner /> : null}
              {editing ? "Save exam" : "Add exam"}
            </button>
          </>
        }
      >
        <form id="exam-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="exam-subject" className="label">
              subject
            </label>
            <select
              id="exam-subject"
              className="select"
              value={form.subject_id}
              onChange={(event) => setForm((current) => ({ ...current, subject_id: event.target.value }))}
              disabled={Boolean(editing) || saving}
              required
            >
              {editing ? (
                <option value={editing.id}>{editing.name}</option>
              ) : (
                addableSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))
              )}
            </select>
            {editing ? <p className="hint">The subject stays fixed here. Use the exam card actions to clear it.</p> : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exam-date" className="label">
                date
              </label>
              <input
                id="exam-date"
                type="date"
                className="input"
                value={form.exam_date}
                onChange={(event) => setForm((current) => ({ ...current, exam_date: event.target.value }))}
                disabled={saving}
                required
              />
            </div>
            <div>
              <label htmlFor="exam-time" className="label">
                time
              </label>
              <input
                id="exam-time"
                type="time"
                className="input"
                value={form.exam_time}
                onChange={(event) => setForm((current) => ({ ...current, exam_time: event.target.value }))}
                disabled={saving}
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="exam-room" className="label">
              room
            </label>
            <select
              id="exam-room"
              className="select"
              value={form.exam_room_id}
              onChange={(event) => setForm((current) => ({ ...current, exam_room_id: event.target.value }))}
              disabled={saving}
            >
              <option value="">No room attached yet</option>
              {(context.rooms ?? []).map((room) => (
                <option key={room.id} value={room.id}>
                  {room.code}
                  {room.building ? ` · ${room.building}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="exam-notes" className="label">
              sitting note
            </label>
            <textarea
              id="exam-notes"
              className="textarea"
              value={form.exam_notes}
              onChange={(event) => setForm((current) => ({ ...current, exam_notes: event.target.value }))}
              placeholder="Oral exam, bring the project printout, room changes announced on Moodle."
              maxLength={600}
              disabled={saving}
            />
          </div>
          {formError ? <FormError message={formError} /> : null}
        </form>
      </Modal>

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
            The exam date, room, and sitting note for <strong className="text-text">{removeTarget?.name}</strong> will be
            cleared. The subject itself stays in place.
          </p>
        }
        confirmLabel="Remove exam"
        busy={removing}
      />
    </>
  );
}
