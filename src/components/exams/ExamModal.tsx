"use client";

import { useState, type FormEvent } from "react";
import { Radio } from "lucide-react";
import { DateInput } from "@/components/DateInput";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import {
  initialRoomInlineValue,
  resolveInlineRoomId,
  RoomInlineField,
  type RoomInlineValue
} from "@/components/rooms/RoomInlineField";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, ScopeBanner, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { EXAM_TYPES, EXAM_TYPE_LABEL } from "@/lib/exams";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { bucharestDateAndTimeToIso, bucharestDateTimeParts } from "@/lib/time";
import type { ExamRow, ExamType, RoomRow, SubjectRow } from "@/types/db";
import { examFormSchema } from "@/lib/validation";

export function ExamModal({
  exam,
  subjects,
  rooms,
  groupId,
  canEditGroup,
  canBroadcast,
  seriesName,
  userId,
  onClose,
  onSaved
}: {
  exam: ExamRow | null;
  subjects: SubjectRow[];
  rooms: RoomRow[];
  groupId: string;
  canEditGroup: boolean;
  canBroadcast?: boolean;
  seriesName?: string;
  userId: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const initialParts = exam ? bucharestDateTimeParts(exam.exam_at) : { date: "", time: "" };
  const [subjectId, setSubjectId] = useState(exam?.subject_id ?? subjects[0]?.id ?? "");
  const [examDate, setExamDate] = useState(initialParts.date);
  const [examTime, setExamTime] = useState(initialParts.time);
  const [examType, setExamType] = useState<ExamType>(exam?.exam_type ?? "sesiune");
  const [weight, setWeight] = useState(exam?.weight === null || exam?.weight === undefined ? "" : String(exam.weight));
  const [minGrade, setMinGrade] = useState(
    exam?.min_grade === null || exam?.min_grade === undefined ? "" : String(exam.min_grade)
  );
  const [obtainedGrade, setObtainedGrade] = useState(
    exam?.obtained_grade === null || exam?.obtained_grade === undefined ? "" : String(exam.obtained_grade)
  );
  const [roomValue, setRoomValue] = useState<RoomInlineValue>(() =>
    initialRoomInlineValue(exam?.room_id, rooms)
  );
  const [notes, setNotes] = useState(exam?.notes ?? "");
  const [broadcastToSeries, setBroadcastToSeries] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  const selectedSubject = subjects.find((item) => item.id === subjectId) ?? null;
  const showSeriesBroadcast = Boolean(canBroadcast && selectedSubject && !selectedSubject.is_personal);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const resolvedRoomId = canEditGroup
        ? await resolveInlineRoomId(supabase, {
            groupId,
            userId,
            value: roomValue,
            rooms
          })
        : rooms.find((room) => room.code.trim().toUpperCase() === roomValue.code.trim().toUpperCase())?.id ?? null;

      const parsed = examFormSchema.safeParse({
        subject_id: subjectId,
        exam_date: examDate,
        exam_time: examTime,
        exam_type: examType,
        weight,
        min_grade: minGrade,
        obtained_grade: obtainedGrade,
        exam_room_id: resolvedRoomId,
        exam_notes: notes
      });
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? "Check the exam details.");
        return;
      }

      const subject = subjects.find((item) => item.id === parsed.data.subject_id);
      const payload = {
        subject_id: parsed.data.subject_id,
        exam_type: parsed.data.exam_type,
        weight: parsed.data.weight,
        min_grade: parsed.data.min_grade,
        exam_at: bucharestDateAndTimeToIso(parsed.data.exam_date, parsed.data.exam_time),
        room_id: parsed.data.exam_room_id,
        notes: parsed.data.exam_notes,
        updated_by: userId
      };

      let savedExamId: string;
      if (exam) {
        const { error } = await supabase.from("exams").update(payload).eq("id", exam.id);
        if (error) {
          throw new Error(error.message);
        }
        savedExamId = exam.id;
      } else {
        const { data: inserted, error } = await supabase
          .from("exams")
          .insert({ ...payload, created_by: userId })
          .select("id")
          .single();
        if (error) {
          throw new Error(error.message);
        }
        savedExamId = inserted.id;
      }

      // Save private per-user obtained_grade
      if (parsed.data.obtained_grade !== null) {
        const { error: gradeError } = await supabase.from("user_exam_grades").upsert(
          {
            user_id: userId,
            exam_id: savedExamId,
            obtained_grade: parsed.data.obtained_grade
          },
          { onConflict: "user_id,exam_id" }
        );
        if (gradeError) {
          throw new Error(gradeError.message);
        }
      } else if (exam) {
        await supabase
          .from("user_exam_grades")
          .delete()
          .eq("user_id", userId)
          .eq("exam_id", savedExamId);
      }

      if (showSeriesBroadcast && broadcastToSeries) {
        const { data: syncedCount, error: broadcastError } = await supabase.rpc("broadcast_series_exam", {
          p_source_exam_id: savedExamId
        });
        if (broadcastError) {
          throw new Error(broadcastError.message);
        }
        notify(
          `${subject?.name ?? "Exam"} saved and synced to ${syncedCount ?? 0} other ${
            (syncedCount ?? 0) === 1 ? "group" : "groups"
          } in ${seriesName || "the series"}.`
        );
      } else {
        notify(exam ? `${subject?.name ?? "Subject"}: exam updated.` : `Exam added for ${subject?.name ?? "subject"}.`);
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
      title={exam ? "Edit exam" : "Add exam"}
      description={
        exam
          ? "Update the shared date, room, weight, prag, or your private grade."
          : "Add a parțial, sesiune exam, verificare, or activitate to this subject."
      }
      size="lg"
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button
            type="submit"
            form="exam-form"
            className={buttonClass("primary")}
            disabled={saving || !online}
          >
            {saving ? <Spinner /> : null}
            {exam ? "Save exam" : "Add exam"}
          </button>
        </>
      }
    >
      <form id="exam-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <ScopeBanner
          scope={
            selectedSubject?.is_personal
              ? "personal"
              : showSeriesBroadcast && broadcastToSeries
                ? "series"
                : "group"
          }
          label={
            selectedSubject?.is_personal
              ? "Personal exam"
              : showSeriesBroadcast && broadcastToSeries
                ? `Series broadcast (${seriesName ?? "series"})`
                : "Shared group exam"
          }
          detail={
            selectedSubject?.is_personal
              ? "Only visible on your account."
              : showSeriesBroadcast && broadcastToSeries
                ? "Date, room, and weights sync to the series; your grade stays private."
                : "Date, room, and weights are shared with the group; your obtained grade stays private."
          }
        />
        <div>
          <label htmlFor="exam-subject" className="label">
            subject
          </label>
          <select
            id="exam-subject"
            className="select"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            disabled={Boolean(exam) || saving}
            data-autofocus={!exam ? true : undefined}
            required
          >
            {exam ? (
              <option value={exam.subject_id}>
                {subjects.find((subject) => subject.id === exam.subject_id)?.name ?? "Subject"}
              </option>
            ) : (
              subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))
            )}
          </select>
          {exam ? <p className="hint">The subject stays fixed here. Remove the exam and add another to move it.</p> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exam-date" className="label">
              date
            </label>
            <DateInput
              id="exam-date"
              value={examDate}
              onChange={setExamDate}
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
              value={examTime}
              onChange={(event) => setExamTime(event.target.value)}
              disabled={saving}
              required
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exam-type" className="label">
              exam type
            </label>
            <select
              id="exam-type"
              className="select"
              value={examType}
              onChange={(event) => setExamType(event.target.value as ExamType)}
              disabled={saving}
            >
              {EXAM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {EXAM_TYPE_LABEL[type]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="exam-weight" className="label">
              weight (%)
            </label>
            <input
              id="exam-weight"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              step={1}
              className="input font-mono tabular-nums"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              placeholder="e.g. 60"
              disabled={saving}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exam-min-grade" className="label">
              min grade / prag
            </label>
            <input
              id="exam-min-grade"
              type="number"
              inputMode="decimal"
              min={0}
              max={10}
              step={0.01}
              className="input font-mono tabular-nums"
              value={minGrade}
              onChange={(event) => setMinGrade(event.target.value)}
              placeholder="optional"
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="exam-obtained-grade" className="label">
              your grade (private)
            </label>
            <input
              id="exam-obtained-grade"
              type="number"
              inputMode="decimal"
              min={0}
              max={10}
              step={0.01}
              className="input font-mono tabular-nums"
              value={obtainedGrade}
              onChange={(event) => setObtainedGrade(event.target.value)}
              placeholder="optional"
              disabled={saving}
            />
          </div>
        </div>
        <p className="hint">
          Your obtained grade is private to your account. Weight and prag are shared with the group.
        </p>

        <RoomInlineField
          label="room code (optional)"
          value={roomValue}
          rooms={rooms}
          onChange={setRoomValue}
          disabled={saving}
          canCreate={canEditGroup}
        />

        <div>
          <label htmlFor="exam-notes" className="label">
            sitting note
          </label>
          <textarea
            id="exam-notes"
            className="textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Oral exam, bring the project printout, room changes announced on Moodle."
            maxLength={600}
            disabled={saving}
          />
        </div>

        {showSeriesBroadcast ? (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border bg-bg p-3">
            <input
              type="checkbox"
              className="mt-1"
              checked={broadcastToSeries}
              onChange={(event) => setBroadcastToSeries(event.target.checked)}
              disabled={saving}
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-text">
                <Radio size={14} className="text-accent-ink" aria-hidden="true" />
                Broadcast to all groups in {seriesName || "this series"}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-text-muted">
                Pushes this exam date, room, weight, and prag to every group in the same faculty &amp; series.
              </span>
            </span>
          </label>
        ) : null}

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
