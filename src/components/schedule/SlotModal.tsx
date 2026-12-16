"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { COMPONENT_KIND_LABEL, SLOT_PARITY_LABEL, WEEKDAY_OPTIONS, componentDisplayName } from "@/lib/labels";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { normalizeTime } from "@/lib/time";
import type {
  RoomRow,
  ScheduleSlotRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";
import { slotFormSchema } from "@/lib/validation";

export function SlotModal({
  slot,
  components,
  subjects,
  rooms,
  userId,
  defaultDay,
  onClose,
  onSaved,
  onDeleteRequest
}: {
  slot: ScheduleSlotRow | null;
  components: SubjectComponentRow[];
  subjects: SubjectRow[];
  rooms: RoomRow[];
  userId: string;
  defaultDay: number;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  onDeleteRequest?: (slot: ScheduleSlotRow) => void;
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
  const [componentId, setComponentId] = useState(slot?.component_id ?? sortedComponents[0]?.id ?? "");
  const [dayOfWeek, setDayOfWeek] = useState(String(slot?.day_of_week ?? defaultDay));
  const [startTime, setStartTime] = useState(normalizeTime(slot?.start_time ?? "08:00"));
  const [endTime, setEndTime] = useState(normalizeTime(slot?.end_time ?? "10:00"));
  const [roomId, setRoomId] = useState(slot?.room_id ?? "");
  const [roomFallback, setRoomFallback] = useState(slot?.room_label_fallback ?? "");
  const [parity, setParity] = useState(slot?.parity ?? "all");
  const [validFrom, setValidFrom] = useState(slot?.valid_from ?? "");
  const [validUntil, setValidUntil] = useState(slot?.valid_until ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = slotFormSchema.safeParse({
      component_id: componentId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      room_id: roomId || null,
      room_label_fallback: roomFallback,
      parity,
      valid_from: validFrom || null,
      valid_until: validUntil || null
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the slot details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (slot) {
        const { error } = await supabase
          .from("schedule_slots")
          .update({
            component_id: parsed.data.component_id,
            day_of_week: parsed.data.day_of_week,
            start_time: parsed.data.start_time,
            end_time: parsed.data.end_time,
            room_id: parsed.data.room_id,
            room_label_fallback: parsed.data.room_label_fallback,
            parity: parsed.data.parity,
            valid_from: parsed.data.valid_from,
            valid_until: parsed.data.valid_until,
            updated_by: userId
          })
          .eq("id", slot.id);
        if (error) {
          throw new Error(error.message);
        }
        notify("Base slot updated for every matching week.");
      } else {
        const { error } = await supabase.from("schedule_slots").insert({
          component_id: parsed.data.component_id,
          day_of_week: parsed.data.day_of_week,
          start_time: parsed.data.start_time,
          end_time: parsed.data.end_time,
          room_id: parsed.data.room_id,
          room_label_fallback: parsed.data.room_label_fallback,
          parity: parsed.data.parity,
          valid_from: parsed.data.valid_from,
          valid_until: parsed.data.valid_until,
          updated_by: userId
        });
        if (error) {
          throw new Error(error.message);
        }
        notify("Recurring slot added to the shared timetable.");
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
      title={slot ? "Edit base slot" : "Add recurring slot"}
      description={
        slot
          ? "This is the shared weekly rule. One-off changes live in the slot drawer."
          : "This repeats every matching week, following the odd/even parity and its valid dates."
      }
      size="lg"
      footer={
        <>
          {slot && onDeleteRequest ? (
            <button
              type="button"
              className={buttonClass("danger", "md", "mr-auto")}
              onClick={() => onDeleteRequest(slot)}
              disabled={saving || !online}
            >
              <Trash2 size={15} aria-hidden="true" />
              Delete slot
            </button>
          ) : null}
          <button type="button" className={buttonClass("secondary")} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="slot-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {slot ? "Save slot" : "Add slot"}
          </button>
        </>
      }
    >
      <form id="slot-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="slot-component" className="label">
            subject / component
          </label>
          <select
            id="slot-component"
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
                  {subject?.name ?? "Subject"} · {COMPONENT_KIND_LABEL[component.kind]}
                  {component.label ? ` · ${component.label}` : ""}
                </option>
              );
            })}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="slot-day" className="label">
              weekday
            </label>
            <select
              id="slot-day"
              className="select"
              value={dayOfWeek}
              onChange={(event) => setDayOfWeek(event.target.value)}
              disabled={saving}
            >
              {WEEKDAY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="slot-start" className="label">
              starts
            </label>
            <input
              id="slot-start"
              type="time"
              className="input font-mono tabular-nums"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="slot-end" className="label">
              ends
            </label>
            <input
              id="slot-end"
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
            <label htmlFor="slot-room" className="label">
              room
            </label>
            <select
              id="slot-room"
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
            <label htmlFor="slot-room-fallback" className="label">
              room label fallback
            </label>
            <input
              id="slot-room-fallback"
              className="input"
              value={roomFallback}
              onChange={(event) => setRoomFallback(event.target.value)}
              placeholder="e.g. 2201 or TBD"
              maxLength={40}
              disabled={saving}
            />
          </div>
        </div>
        <p className="hint -mt-2">If a room is selected, its code wins over the fallback label.</p>

        <div>
          <label htmlFor="slot-parity" className="label">
            repeats
          </label>
          <select
            id="slot-parity"
            className="select"
            value={parity}
            onChange={(event) => setParity(event.target.value as ScheduleSlotRow["parity"])}
            disabled={saving}
          >
            {(["all", "odd", "even"] as const).map((value) => (
              <option key={value} value={value}>
                {SLOT_PARITY_LABEL[value]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="slot-valid-from" className="label">
              valid from
            </label>
            <input
              id="slot-valid-from"
              type="date"
              className="input"
              value={validFrom}
              onChange={(event) => setValidFrom(event.target.value)}
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="slot-valid-until" className="label">
              valid until
            </label>
            <input
              id="slot-valid-until"
              type="date"
              className="input"
              value={validUntil}
              onChange={(event) => setValidUntil(event.target.value)}
              disabled={saving}
            />
          </div>
        </div>
        <p className="hint -mt-2">Leave the validity dates blank to repeat for the whole semester.</p>

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
