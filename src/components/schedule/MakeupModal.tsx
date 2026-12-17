"use client";

import { useMemo, useState, type FormEvent } from "react";
import { DateInput } from "@/components/DateInput";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { componentDisplayName } from "@/lib/labels";
import { scopeOwnerId, type OverrideScope } from "@/lib/schedule-scope";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { normalizeTime } from "@/lib/time";
import type {
  RoomRow,
  ScheduleExceptionRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";
import { exceptionFormSchema } from "@/lib/validation";

export function MakeupModal({
  components,
  subjects,
  rooms,
  canEditGroup = true,
  userId,
  existing,
  defaultDate,
  onClose,
  onSaved
}: {
  components: SubjectComponentRow[];
  subjects: SubjectRow[];
  rooms: RoomRow[];
  canEditGroup?: boolean;
  userId: string;
  existing: ScheduleExceptionRow | null;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const subjectById = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects]);
  const sortedComponents = useMemo(
    () =>
      components.slice().sort((left, right) => {
        const leftSubject = subjectById.get(left.subject_id)?.name ?? "";
        const rightSubject = subjectById.get(right.subject_id)?.name ?? "";
        const subjectDifference = leftSubject.localeCompare(rightSubject, "ro");
        if (subjectDifference !== 0) {
          return subjectDifference;
        }
        return componentDisplayName(left).localeCompare(componentDisplayName(right), "ro");
      }),
    [components, subjectById]
  );
  const [componentId, setComponentId] = useState(existing?.component_id ?? sortedComponents[0]?.id ?? "");
  const [targetDate, setTargetDate] = useState(existing?.target_date ?? defaultDate);
  const [startTime, setStartTime] = useState(normalizeTime(existing?.new_start_time ?? ""));
  const [endTime, setEndTime] = useState(normalizeTime(existing?.new_end_time ?? ""));
  const [roomId, setRoomId] = useState(existing?.new_room_id ?? "");
  const [roomFallback, setRoomFallback] = useState(existing?.new_room_label_fallback ?? "");
  const [reason, setReason] = useState(existing?.reason ?? "");
  const [scope, setScope] = useState<OverrideScope>(
    existing ? (existing.owner_id ? "personal" : "group") : canEditGroup ? "group" : "personal"
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();
  const selectedComponent = sortedComponents.find((component) => component.id === componentId) ?? null;
  const isPersonalSubject = Boolean(
    selectedComponent && subjectById.get(selectedComponent.subject_id)?.is_personal
  );
  const displayScope: OverrideScope = existing
    ? existing.owner_id
      ? "personal"
      : "group"
    : !canEditGroup || isPersonalSubject
      ? "personal"
      : scope;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = exceptionFormSchema.safeParse({
      slot_id: existing?.slot_id ?? null,
      component_id: componentId,
      owner_id: existing ? existing.owner_id : scopeOwnerId(displayScope, userId),
      target_date: targetDate,
      exception_type: "makeup",
      new_date: null,
      new_start_time: startTime || null,
      new_end_time: endTime || null,
      new_room_id: roomId || null,
      new_room_label_fallback: roomFallback,
      reason
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the make-up details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (existing) {
        const { error } = await supabase
          .from("schedule_exceptions")
          .update({ ...parsed.data, updated_by: userId })
          .eq("id", existing.id);
        if (error) {
          throw new Error(error.message);
        }
        notify("Make-up updated.");
      } else {
        const { error } = await supabase.from("schedule_exceptions").insert({
          ...parsed.data,
          updated_by: userId
        });
        if (error) {
          throw new Error(error.message);
        }
        notify("Make-up added to the week.");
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
      title={existing ? "Edit make-up" : "Add make-up"}
      description="A standalone make-up session lands on its date even during a semester break."
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="makeup-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {existing ? "Save make-up" : "Add make-up"}
          </button>
        </>
      }
    >
      <form id="makeup-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="makeup-component" className="label">
            component
          </label>
          <select
            id="makeup-component"
            className="select"
            value={componentId}
            onChange={(event) => setComponentId(event.target.value)}
            disabled={saving || sortedComponents.length === 0}
            data-autofocus
            required
          >
            {sortedComponents.length === 0 ? <option value="">No components available</option> : null}
            {sortedComponents.map((component) => {
              const subject = subjectById.get(component.subject_id);
              return (
                <option key={component.id} value={component.id}>
                  {subject?.name ?? "Subject"} · {componentDisplayName(component)}
                </option>
              );
            })}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="makeup-date" className="label">
              date
            </label>
            <DateInput
              id="makeup-date"
              value={targetDate}
              onChange={setTargetDate}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="makeup-start" className="label">
              starts
            </label>
            <input
              id="makeup-start"
              type="time"
              className="input font-mono tabular-nums"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="makeup-end" className="label">
              ends
            </label>
            <input
              id="makeup-end"
              type="time"
              className="input font-mono tabular-nums"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              disabled={saving}
              required
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="makeup-room" className="label">
              room
            </label>
            <select
              id="makeup-room"
              className="select"
              value={roomId}
              onChange={(event) => setRoomId(event.target.value)}
              disabled={saving}
            >
              <option value="">No room from the directory</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.code}
                  {room.building ? ` · ${room.building}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="makeup-room-fallback" className="label">
              room label fallback
            </label>
            <input
              id="makeup-room-fallback"
              className="input"
              value={roomFallback}
              onChange={(event) => setRoomFallback(event.target.value)}
              placeholder="e.g. 2201"
              maxLength={40}
              disabled={saving}
            />
          </div>
        </div>

        <fieldset>
          <legend className="label">who sees it</legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={displayScope === "group"}
              onClick={() => setScope("group")}
              disabled={Boolean(existing) || saving || isPersonalSubject || !canEditGroup}
              className={cn(
                "rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                displayScope === "group"
                  ? "border-accent bg-accent-soft text-text"
                  : "border-border text-text-muted hover:bg-surface-hover"
              )}
            >
              <span className="block text-sm font-medium">Group-wide</span>
              <span className="mt-0.5 block text-xs leading-5 text-text-muted">
                {!canEditGroup
                  ? "Editor / Șef de grupă only"
                  : isPersonalSubject
                    ? "Not available on personal subjects"
                    : "Everyone sees the make-up"}
              </span>
            </button>
            <button
              type="button"
              aria-pressed={displayScope === "personal"}
              onClick={() => setScope("personal")}
              disabled={Boolean(existing) || saving}
              className={cn(
                "rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                displayScope === "personal"
                  ? "border-accent bg-accent-soft text-text"
                  : "border-border text-text-muted hover:bg-surface-hover"
              )}
            >
              <span className="block text-sm font-medium">Just for me</span>
              <span className="mt-0.5 block text-xs leading-5 text-text-muted">Only your timetable shows it</span>
            </button>
          </div>
          {existing ? <p className="hint">Ownership is fixed after creation; edit or delete the make-up itself instead.</p> : null}
        </fieldset>

        <div>
          <label htmlFor="makeup-reason" className="label">
            reason
          </label>
          <textarea
            id="makeup-reason"
            className="textarea"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Make-up agreed with the professor for the cancelled lab."
            maxLength={300}
            disabled={saving}
          />
        </div>

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
