"use client";

import { useState, type FormEvent } from "react";
import { DateInput } from "@/components/DateInput";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, ScopeBanner, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import type { EffectiveOccurrence } from "@/lib/schedule";
import { scopeOwnerId, type ExceptionMode, type OverrideScope } from "@/lib/schedule-scope";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDateLong, normalizeTime } from "@/lib/time";
import type { RoomRow, ScheduleExceptionRow } from "@/types/db";
import { exceptionFormSchema } from "@/lib/validation";

const MODE_TITLE: Record<ExceptionMode, string> = {
  room_change: "Change room for this day",
  moved: "Move this session",
  cancelled: "Cancel this session"
};

export function ExceptionModal({
  occurrence,
  mode,
  scope,
  existing,
  rooms,
  userId,
  onClose,
  onSaved
}: {
  occurrence: EffectiveOccurrence;
  mode: ExceptionMode;
  scope: OverrideScope;
  existing: ScheduleExceptionRow | null;
  rooms: RoomRow[];
  userId: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [newDate, setNewDate] = useState(existing?.new_date ?? "");
  const [newStartTime, setNewStartTime] = useState(normalizeTime(existing?.new_start_time ?? ""));
  const [newEndTime, setNewEndTime] = useState(normalizeTime(existing?.new_end_time ?? ""));
  const [newRoomId, setNewRoomId] = useState(
    existing?.new_room_id ?? (mode === "room_change" ? occurrence.roomId ?? "" : "")
  );
  const [newRoomFallback, setNewRoomFallback] = useState(
    existing?.new_room_label_fallback ??
      (mode === "room_change" && !occurrence.roomId && occurrence.roomLabel !== "Room TBD" ? occurrence.roomLabel : "")
  );
  const [reason, setReason] = useState(existing?.reason ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!occurrence.slotId) {
      setFormError("This session has no base slot, so a one-off override cannot be attached.");
      return;
    }
    if (mode === "moved" && !newDate) {
      setFormError("Pick the date this session moves to.");
      return;
    }
    const payload = {
      slot_id: occurrence.slotId,
      component_id: occurrence.componentId,
      owner_id: scopeOwnerId(scope, userId),
      target_date: occurrence.date,
      exception_type: mode,
      new_date: mode === "moved" ? newDate || null : null,
      new_start_time: mode === "moved" ? newStartTime || null : null,
      new_end_time: mode === "moved" ? newEndTime || null : null,
      new_room_id: mode === "cancelled" ? null : newRoomId || null,
      new_room_label_fallback: mode === "cancelled" ? null : newRoomFallback,
      reason
    };
    const parsed = exceptionFormSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the override details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const scopeFilter = scope === "personal" ? `owner_id.eq.${userId}` : "owner_id.is.null";
      const { data: matches, error: matchError } = await supabase
        .from("schedule_exceptions")
        .select("id")
        .eq("slot_id", occurrence.slotId)
        .eq("component_id", occurrence.componentId)
        .eq("target_date", occurrence.date)
        .is("deleted_at", null)
        .or(scopeFilter)
        .limit(1);
      if (matchError) {
        throw new Error(matchError.message);
      }
      const existingRow = matches?.[0] ?? null;
      if (existingRow) {
        const { error } = await supabase
          .from("schedule_exceptions")
          .update({ ...parsed.data, updated_by: userId })
          .eq("id", existingRow.id);
        if (error) {
          throw new Error(error.message);
        }
      } else {
        const { error } = await supabase.from("schedule_exceptions").insert({
          ...parsed.data,
          updated_by: userId
        });
        if (error) {
          throw new Error(error.message);
        }
      }
      if (mode === "cancelled") {
        notify(`Session cancelled on ${formatDateLong(occurrence.date)}.`);
      } else if (mode === "moved") {
        notify(`${occurrence.subjectName} moved to ${formatDateLong(newDate)}.`);
      } else {
        notify(`${occurrence.subjectName}: room changed for ${formatDateLong(occurrence.date)}.`);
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
      title={MODE_TITLE[mode]}
      description={`${occurrence.subjectName} / ${formatDateLong(occurrence.date)}`}
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="exception-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {mode === "cancelled" ? "Cancel this session" : mode === "moved" ? "Move session" : "Change room"}
          </button>
        </>
      }
    >
      <form id="exception-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <ScopeBanner
          scope={scope === "personal" ? "personal" : "group"}
          label={scope === "personal" ? "Personal override" : "Group-wide change"}
          detail={
            scope === "personal"
              ? "This change only affects your own timetable."
              : "This change will appear for everyone in the active group."
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className={scope === "group" ? "tag tone-accent" : "tag tone-muted"}>
            {scope === "group" ? "Group-wide" : "Just for me"}
          </span>
          <span className="meta">
            {scope === "group" ? "everyone sees this one-off change" : "only your view gets this override"}
          </span>
        </div>

        {mode === "cancelled" ? (
          <p className="panel-quiet p-3 text-sm leading-6 text-text-muted">
            Only this date is cancelled. The base slot and its other weeks stay intact.
          </p>
        ) : null}

        {mode === "moved" ? (
          <>
            <div>
              <label htmlFor="exception-new-date" className="label">
                new date
              </label>
              <DateInput
                id="exception-new-date"
                value={newDate}
                onChange={setNewDate}
                disabled={saving}
                data-autofocus
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="exception-new-start" className="label">
                  new start time
                </label>
                <input
                  id="exception-new-start"
                  type="time"
                  className="input font-mono tabular-nums"
                  value={newStartTime}
                  onChange={(event) => setNewStartTime(event.target.value)}
                  disabled={saving}
                />
              </div>
              <div>
                <label htmlFor="exception-new-end" className="label">
                  new end time
                </label>
                <input
                  id="exception-new-end"
                  type="time"
                  className="input font-mono tabular-nums"
                  value={newEndTime}
                  onChange={(event) => setNewEndTime(event.target.value)}
                  disabled={saving}
                />
              </div>
            </div>
            <p className="hint -mt-2">Leave both times blank to keep the original hours.</p>
          </>
        ) : null}

        {mode === "room_change" || mode === "moved" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exception-new-room" className="label">
                {mode === "moved" ? "new room" : "room"}
              </label>
              <select
                id="exception-new-room"
                className="select"
                value={newRoomId}
                onChange={(event) => setNewRoomId(event.target.value)}
                disabled={saving}
              >
                <option value="">{mode === "moved" ? "Keep the original room" : "No room from the directory"}</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.code}
                    {room.building ? ` · ${room.building}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exception-room-fallback" className="label">
                room label fallback
              </label>
              <input
                id="exception-room-fallback"
                className="input"
                value={newRoomFallback}
                onChange={(event) => setNewRoomFallback(event.target.value)}
                placeholder={mode === "room_change" ? "e.g. 2201" : "optional"}
                maxLength={40}
                disabled={saving}
              />
            </div>
          </div>
        ) : null}

        <div>
          <label htmlFor="exception-reason" className="label">
            reason
          </label>
          <textarea
            id="exception-reason"
            className="textarea"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Professor announced a room change on the WhatsApp group."
            maxLength={300}
            disabled={saving}
          />
        </div>

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
