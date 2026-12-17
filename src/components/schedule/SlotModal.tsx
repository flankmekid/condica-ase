"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Radio, Trash2 } from "lucide-react";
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
  groupId,
  canEditGroup,
  canBroadcast,
  seriesName,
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
  groupId: string;
  canEditGroup: boolean;
  canBroadcast?: boolean;
  seriesName?: string;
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

  const initialComponentId = slot?.component_id ?? sortedComponents[0]?.id ?? "";
  const [componentId, setComponentId] = useState(initialComponentId);
  const [dayOfWeek, setDayOfWeek] = useState(String(slot?.day_of_week ?? defaultDay));
  const [startTime, setStartTime] = useState(normalizeTime(slot?.start_time ?? "08:00"));
  const [endTime, setEndTime] = useState(normalizeTime(slot?.end_time ?? "10:00"));
  const [roomValue, setRoomValue] = useState<RoomInlineValue>(() => {
    if (slot) {
      return initialRoomInlineValue(slot.room_id, rooms, slot.room_label_fallback);
    }
    const comp = sortedComponents.find((item) => item.id === initialComponentId);
    const subj = comp ? subjectById.get(comp.subject_id) : null;
    return initialRoomInlineValue(comp?.default_room_id ?? subj?.default_room_id, rooms);
  });
  const [parity, setParity] = useState(slot?.parity ?? "all");
  const [validFrom, setValidFrom] = useState(slot?.valid_from ?? "");
  const [validUntil, setValidUntil] = useState(slot?.valid_until ?? "");
  const [broadcastToSeries, setBroadcastToSeries] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  const selectedComp = sortedComponents.find((item) => item.id === componentId) ?? null;
  const selectedSubject = selectedComp ? subjectById.get(selectedComp.subject_id) ?? null : null;
  const showSeriesBroadcast = Boolean(canBroadcast && selectedComp && selectedSubject && !selectedSubject.is_personal);

  function handleComponentChange(nextId: string) {
    setComponentId(nextId);
    if (!slot) {
      const comp = sortedComponents.find((item) => item.id === nextId);
      const subj = comp ? subjectById.get(comp.subject_id) : null;
      const defaultId = comp?.default_room_id ?? subj?.default_room_id;
      if (defaultId) {
        setRoomValue(initialRoomInlineValue(defaultId, rooms));
      }
    }
  }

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

      const fallbackLabel = resolvedRoomId ? null : roomValue.code.trim() || null;

      const parsed = slotFormSchema.safeParse({
        component_id: componentId,
        day_of_week: dayOfWeek,
        start_time: startTime,
        end_time: endTime,
        room_id: resolvedRoomId,
        room_label_fallback: fallbackLabel,
        parity,
        valid_from: validFrom || null,
        valid_until: validUntil || null
      });
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? "Check the slot details.");
        return;
      }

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
      }

      if (showSeriesBroadcast && broadcastToSeries) {
        const { data: syncedCount, error: broadcastError } = await supabase.rpc("broadcast_series_lecture", {
          p_source_component_id: parsed.data.component_id
        });
        if (broadcastError) {
          throw new Error(broadcastError.message);
        }
        notify(
          `Slot saved and synced to ${syncedCount ?? 0} other ${(syncedCount ?? 0) === 1 ? "group" : "groups"} in ${
            seriesName || "the series"
          }.`
        );
      } else {
        notify(slot ? "Base slot updated for every matching week." : "Recurring slot added to the timetable.");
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
      title={slot ? "Edit base slot" : "Add recurring slot"}
      description={
        slot
          ? "This is the weekly rule. One-off changes live in the slot drawer."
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
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="slot-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {slot ? "Save slot" : "Add slot"}
          </button>
        </>
      }
    >
      <form id="slot-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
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
              ? "Personal timetable"
              : showSeriesBroadcast && broadcastToSeries
                ? `Series broadcast (${seriesName ?? "series"})`
                : "Shared group timetable"
          }
          detail={
            selectedSubject?.is_personal
              ? "Only visible on your account."
              : showSeriesBroadcast && broadcastToSeries
                ? "Will sync across every group in the series."
                : "This recurring slot affects everyone in the active group."
          }
        />
        <div>
          <label htmlFor="slot-component" className="label">
            subject / component
          </label>
          <select
            id="slot-component"
            className="select"
            value={componentId}
            onChange={(event) => handleComponentChange(event.target.value)}
            disabled={saving || sortedComponents.length === 0}
            data-autofocus
            required
          >
            {sortedComponents.length === 0 ? <option value="">No components available</option> : null}
            {sortedComponents.map((component) => {
              const subject = subjectById.get(component.subject_id);
              return (
                <option key={component.id} value={component.id}>
                  {subject?.name ?? "Subject"} / {COMPONENT_KIND_LABEL[component.kind]}
                  {component.label ? ` / ${component.label}` : ""}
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

        <RoomInlineField
          label="room code"
          value={roomValue}
          rooms={rooms}
          onChange={setRoomValue}
          disabled={saving}
          canCreate={canEditGroup}
        />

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
            <DateInput
              id="slot-valid-from"
              value={validFrom}
              onChange={setValidFrom}
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="slot-valid-until" className="label">
              valid until
            </label>
            <DateInput
              id="slot-valid-until"
              value={validUntil}
              onChange={setValidUntil}
              disabled={saving}
            />
          </div>
        </div>
        <p className="hint -mt-2">Leave the validity dates blank to repeat for the whole semester.</p>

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
                Syncs this shared component, room, and its slots across every group in the same faculty &amp; series.
              </span>
            </span>
          </label>
        ) : null}

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
