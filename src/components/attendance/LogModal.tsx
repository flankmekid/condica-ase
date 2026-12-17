"use client";

import { useState, type FormEvent } from "react";
import { DateInput } from "@/components/DateInput";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { findSessionLog, saveSessionWithProof } from "@/lib/attendance-client";
import { getErrorMessage } from "@/lib/errors";
import { ATTENDANCE_STATUS_LABEL, componentDisplayName } from "@/lib/labels";
import type { EffectiveOccurrence } from "@/lib/schedule";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { todayInBucharest } from "@/lib/time";
import type { AttendanceSource, SubjectComponentRow, SubjectRow } from "@/types/db";
import { attendanceFormSchema } from "@/lib/validation";

const STATUS_OPTIONS = [
  { status: "present", activeClass: "chip-active-safe" },
  { status: "absent", activeClass: "chip-active-danger" },
  { status: "no_sheet", activeClass: "chip-active-warn" }
] as const;

export function AttendanceLogModal({
  components,
  subjects,
  occurrences,
  userId,
  initialComponentId,
  initialDate,
  onClose,
  onSaved
}: {
  components: SubjectComponentRow[];
  subjects: SubjectRow[];
  occurrences: EffectiveOccurrence[];
  userId: string;
  initialComponentId?: string;
  initialDate?: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const fallbackComponentId = components[0]?.id ?? "";
  const [componentId, setComponentId] = useState(
    initialComponentId && components.some((component) => component.id === initialComponentId)
      ? initialComponentId
      : fallbackComponentId
  );
  const [sessionDate, setSessionDate] = useState(initialDate ?? todayInBucharest());
  const [sourceType, setSourceType] = useState<"regular" | "guest_group" | "makeup">("regular");
  const [status, setStatus] = useState<"present" | "absent" | "no_sheet">("present");
  const [guestGroupCode, setGuestGroupCode] = useState("");
  const [note, setNote] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = attendanceFormSchema.safeParse({
      component_id: componentId,
      session_date: sessionDate,
      status,
      source_type: sourceType,
      guest_group_code: guestGroupCode,
      note
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the attendance details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const existing = await findSessionLog(supabase, userId, parsed.data.component_id, parsed.data.session_date);
      const occurrence =
        occurrences.find(
          (item) =>
            item.componentId === parsed.data.component_id &&
            item.date === parsed.data.session_date &&
            !item.isCancelled
        ) ?? null;
      const result = await saveSessionWithProof(supabase, {
        id: existing?.id ?? crypto.randomUUID(),
        userId,
        componentId: parsed.data.component_id,
        sessionDate: parsed.data.session_date,
        status: parsed.data.status,
        sourceType: parsed.data.source_type as AttendanceSource,
        slotId: occurrence?.slotId ?? existing?.slot_id ?? null,
        exceptionId: occurrence?.exceptionId ?? existing?.exception_id ?? null,
        guestGroupCode: parsed.data.source_type === "guest_group" ? parsed.data.guest_group_code : null,
        note: parsed.data.note,
        proofFile
      });
      if (result.proofError) {
        notify(`Attendance saved, but the proof upload failed: ${result.proofError}`, "error");
      } else {
        notify(
          `Attendance saved: ${ATTENDANCE_STATUS_LABEL[parsed.data.status].toLowerCase()} on ${parsed.data.session_date}.`
        );
      }
      await onSaved();
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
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
      title="Log a session"
      description="For a guest group, a make-up, or a regular session you need to settle."
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button
            type="submit"
            form="attendance-log-form"
            className={buttonClass("primary")}
            disabled={saving || !online || components.length === 0}
          >
            {saving ? <Spinner /> : null}
            Save attendance
          </button>
        </>
      }
    >
      <form id="attendance-log-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="log-modal-component" className="label">
            component
          </label>
          <select
            id="log-modal-component"
            className="select"
            value={componentId}
            onChange={(event) => setComponentId(event.target.value)}
            disabled={saving}
            data-autofocus
            required
          >
            {components.map((component) => {
              const subject = subjectById.get(component.subject_id);
              return (
                <option key={component.id} value={component.id}>
                  {subject?.name ?? "Subject"} · {componentDisplayName(component)}
                </option>
              );
            })}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="log-modal-date" className="label">
              session date
            </label>
            <DateInput
              id="log-modal-date"
              value={sessionDate}
              onChange={setSessionDate}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="log-modal-source" className="label">
              session type
            </label>
            <select
              id="log-modal-source"
              className="select"
              value={sourceType}
              onChange={(event) => setSourceType(event.target.value as "regular" | "guest_group" | "makeup")}
              disabled={saving}
            >
              <option value="regular">regular</option>
              <option value="guest_group">guest group</option>
              <option value="makeup">make-up</option>
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="label">attendance</legend>
          <div className="grid grid-cols-3 gap-2">
            {STATUS_OPTIONS.map((option) => (
              <button
                key={option.status}
                type="button"
                className={cn("chip min-h-12", status === option.status ? option.activeClass : "")}
                aria-pressed={status === option.status}
                onClick={() => setStatus(option.status)}
                disabled={saving}
              >
                {ATTENDANCE_STATUS_LABEL[option.status]}
              </button>
            ))}
          </div>
        </fieldset>

        {sourceType === "guest_group" ? (
          <div>
            <label htmlFor="log-modal-guest" className="label">
              guest group code
            </label>
            <input
              id="log-modal-guest"
              className="input font-mono uppercase"
              value={guestGroupCode}
              onChange={(event) => setGuestGroupCode(event.target.value)}
              placeholder="e.g. 1004"
              maxLength={40}
              disabled={saving}
            />
            <p className="hint">Optional. Useful when you attend another group&apos;s seminar.</p>
          </div>
        ) : null}

        <div>
          <label htmlFor="log-modal-note" className="label">
            note
          </label>
          <textarea
            id="log-modal-note"
            className="textarea"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Recovered with group 1004, room 2201."
            maxLength={500}
            disabled={saving}
          />
        </div>

        <div>
          <label htmlFor="log-modal-proof" className="label">
            photo proof
          </label>
          <input
            id="log-modal-proof"
            type="file"
            accept="image/*"
            capture="environment"
            className="block w-full cursor-pointer rounded-md border border-border bg-bg px-3 py-2 text-sm text-text-secondary file:mr-3 file:rounded file:border-0 file:bg-surface-hover file:px-3 file:py-1.5 file:font-mono file:text-xs file:text-text-secondary hover:border-text-muted"
            onChange={(event) => setProofFile(event.target.files?.[0] ?? null)}
            disabled={saving}
          />
          <p className="hint">
            {proofFile ? `Selected: ${proofFile.name}` : "Optional. Resized to WebP before upload; stored privately."}
          </p>
        </div>

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
