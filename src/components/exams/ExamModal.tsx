"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, Spinner } from "@/components/ui";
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
  userId,
  onClose,
  onSaved
}: {
  exam: ExamRow | null;
  subjects: SubjectRow[];
  rooms: RoomRow[];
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
  const [roomId, setRoomId] = useState(exam?.room_id ?? "");
  const [notes, setNotes] = useState(exam?.notes ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = examFormSchema.safeParse({
      subject_id: subjectId,
      exam_date: examDate,
      exam_time: examTime,
      exam_type: examType,
      weight,
      min_grade: minGrade,
      obtained_grade: obtainedGrade,
      exam_room_id: roomId,
      exam_notes: notes
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the exam details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const subject = subjects.find((item) => item.id === parsed.data.subject_id);
      const payload = {
        subject_id: parsed.data.subject_id,
        exam_type: parsed.data.exam_type,
        weight: parsed.data.weight,
        min_grade: parsed.data.min_grade,
        obtained_grade: parsed.data.obtained_grade,
        exam_at: bucharestDateAndTimeToIso(parsed.data.exam_date, parsed.data.exam_time),
        room_id: parsed.data.exam_room_id,
        notes: parsed.data.exam_notes,
        updated_by: userId
      };
      if (exam) {
        const { error } = await supabase.from("exams").update(payload).eq("id", exam.id);
        if (error) {
          throw new Error(error.message);
        }
        notify(`${subject?.name ?? "Subject"}: exam updated.`);
      } else {
        const { error } = await supabase.from("exams").insert({ ...payload, created_by: userId });
        if (error) {
          throw new Error(error.message);
        }
        notify(`Exam added for ${subject?.name ?? "subject"}.`);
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
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title={exam ? "Edit exam" : "Add exam"}
      description={
        exam
          ? "Update the date, room, weight, prag, or obtained grade."
          : "Add a parțial, sesiune exam, verificare, or activitate to this subject."
      }
      size="lg"
      footer={
        <>
          <button type="button" className={buttonClass("secondary")} onClick={onClose} disabled={saving}>
            Cancel
          </button>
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
            <input
              id="exam-date"
              type="date"
              className="input"
              value={examDate}
              onChange={(event) => setExamDate(event.target.value)}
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
              min grade · prag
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
              obtained grade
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
          Weight is the percent of the final grade. The pass target is fixed at 5.00; min grade raises the required score
          for this exam when it is higher. A graded exam below its prag is flagged on the card.
        </p>

        <div>
          <label htmlFor="exam-room" className="label">
            room
          </label>
          <select
            id="exam-room"
            className="select"
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
            disabled={saving}
          >
            <option value="">No room attached yet</option>
            {rooms.map((room) => (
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
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Oral exam, bring the project printout, room changes announced on Moodle."
            maxLength={600}
            disabled={saving}
          />
        </div>
        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
