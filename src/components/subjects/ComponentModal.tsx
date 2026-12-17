"use client";

import { useState, type FormEvent } from "react";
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
import { buttonClass, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { COMPONENT_KINDS, COMPONENT_KIND_LABEL } from "@/lib/labels";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ComponentKind, RoomRow, SubjectComponentRow, SubjectRow } from "@/types/db";
import { componentFormSchema } from "@/lib/validation";

export function ComponentModal({
  subject,
  component,
  groupId,
  rooms,
  canEditGroup,
  userId,
  onClose,
  onSaved
}: {
  subject: SubjectRow;
  component: SubjectComponentRow | null;
  groupId: string;
  rooms: RoomRow[];
  canEditGroup: boolean;
  userId: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [kind, setKind] = useState<ComponentKind>(component?.kind ?? "lecture");
  const [label, setLabel] = useState(component?.label ?? "");
  const [requiredCount, setRequiredCount] = useState(String(component?.required_count ?? 0));
  const [totalPossible, setTotalPossible] = useState(String(component?.total_possible ?? 14));
  const [bonusThreshold, setBonusThreshold] = useState(
    component?.bonus_threshold === null || component?.bonus_threshold === undefined
      ? ""
      : String(component.bonus_threshold)
  );
  const [bonusNote, setBonusNote] = useState(component?.bonus_note ?? "");
  const [roomValue, setRoomValue] = useState<RoomInlineValue>(() =>
    initialRoomInlineValue(component?.default_room_id ?? subject.default_room_id, rooms)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = componentFormSchema.safeParse({
      subject_id: subject.id,
      kind,
      label,
      required_count: requiredCount === "" ? Number.NaN : Number(requiredCount),
      total_possible: totalPossible === "" ? Number.NaN : Number(totalPossible),
      bonus_threshold: bonusThreshold,
      bonus_note: bonusNote
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the component details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const defaultRoomId = canEditGroup
        ? await resolveInlineRoomId(supabase, {
            groupId,
            userId,
            value: roomValue,
            rooms
          })
        : rooms.find((room) => room.code.trim().toUpperCase() === roomValue.code.trim().toUpperCase())?.id ?? null;

      if (component) {
        const { error } = await supabase
          .from("subject_components")
          .update({
            kind: parsed.data.kind,
            label: parsed.data.label,
            required_count: parsed.data.required_count,
            total_possible: parsed.data.total_possible,
            bonus_threshold: parsed.data.bonus_threshold,
            bonus_note: parsed.data.bonus_note,
            default_room_id: defaultRoomId,
            updated_by: userId
          })
          .eq("id", component.id);
        if (error) {
          throw new Error(error.message);
        }
        notify(`${subject.name}: component updated.`);
      } else {
        const { error } = await supabase.from("subject_components").insert({
          subject_id: subject.id,
          kind: parsed.data.kind,
          label: parsed.data.label,
          required_count: parsed.data.required_count,
          total_possible: parsed.data.total_possible,
          bonus_threshold: parsed.data.bonus_threshold,
          bonus_note: parsed.data.bonus_note,
          default_room_id: defaultRoomId,
          updated_by: userId
        });
        if (error) {
          throw new Error(error.message);
        }
        notify(`${subject.name}: component added.`);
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
      title={component ? "Edit component" : "Add component"}
      description={subject.name}
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="component-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {component ? "Save component" : "Add component"}
          </button>
        </>
      }
    >
      <form id="component-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[150px_minmax(0,1fr)]">
          <div>
            <label htmlFor="component-kind" className="label">
              kind
            </label>
            <select
              id="component-kind"
              className="select"
              value={kind}
              onChange={(event) => setKind(event.target.value as ComponentKind)}
              disabled={saving}
              data-autofocus
            >
              {COMPONENT_KINDS.map((item) => (
                <option key={item} value={item}>
                  {COMPONENT_KIND_LABEL[item]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="component-label" className="label">
              label
            </label>
            <input
              id="component-label"
              className="input"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Lecture with Prof. Ionescu"
              maxLength={80}
              disabled={saving}
            />
          </div>
        </div>

        <RoomInlineField
          label="default room code (optional)"
          value={roomValue}
          rooms={rooms}
          onChange={setRoomValue}
          disabled={saving}
          canCreate={canEditGroup}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="component-required" className="label">
              sessions required
            </label>
            <input
              id="component-required"
              type="number"
              inputMode="numeric"
              min={0}
              max={200}
              step={1}
              className="input font-mono tabular-nums"
              value={requiredCount}
              onChange={(event) => setRequiredCount(event.target.value)}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="component-total" className="label">
              sessions available
            </label>
            <input
              id="component-total"
              type="number"
              inputMode="numeric"
              min={0}
              max={200}
              step={1}
              className="input font-mono tabular-nums"
              value={totalPossible}
              onChange={(event) => setTotalPossible(event.target.value)}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="component-bonus" className="label">
              bonus at
            </label>
            <input
              id="component-bonus"
              type="number"
              inputMode="numeric"
              min={0}
              max={200}
              step={1}
              className="input font-mono tabular-nums"
              value={bonusThreshold}
              onChange={(event) => setBonusThreshold(event.target.value)}
              placeholder="optional"
              disabled={saving}
            />
          </div>
        </div>
        <p className="hint -mt-2">
          Required is the minimum for sesiune. Available is how many sessions the component meets across the semester.
          Bonus is optional; set it above the required count if extra attendance earns something.
        </p>

        <div>
          <label htmlFor="component-bonus-note" className="label">
            bonus note
          </label>
          <input
            id="component-bonus-note"
            className="input"
            value={bonusNote}
            onChange={(event) => setBonusNote(event.target.value)}
            placeholder="10 required, 12 for +1 on the seminar grade"
            maxLength={300}
            disabled={saving}
          />
        </div>

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
