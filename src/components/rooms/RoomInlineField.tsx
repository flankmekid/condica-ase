"use client";

import { useId, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, MapPin, Plus } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { upsertGroupRoomByCode } from "@/lib/queries";
import type { Database, RoomRow } from "@/types/db";

export type RoomInlineValue = {
  code: string;
  building: string;
  floor: string;
  address: string;
  notes: string;
};

export function initialRoomInlineValue(roomId: string | null | undefined, rooms: RoomRow[], fallback?: string | null): RoomInlineValue {
  const matched = roomId ? rooms.find((room) => room.id === roomId) ?? null : null;
  return {
    code: matched?.code ?? fallback ?? "",
    building: "",
    floor: "",
    address: "",
    notes: ""
  };
}

export async function resolveInlineRoomId(
  supabase: SupabaseClient<Database>,
  input: {
    groupId: string;
    userId: string;
    value: RoomInlineValue;
    rooms: RoomRow[];
  }
): Promise<string | null> {
  const cleanCode = input.value.code.trim().toUpperCase();
  if (!cleanCode) {
    return null;
  }
  const existing = input.rooms.find((room) => room.code.trim().toUpperCase() === cleanCode);
  const hasDetails = Boolean(
    input.value.building.trim() ||
      input.value.floor.trim() ||
      input.value.address.trim() ||
      input.value.notes.trim()
  );
  if (existing && !hasDetails) {
    return existing.id;
  }
  const saved = await upsertGroupRoomByCode(supabase, {
    groupId: input.groupId,
    userId: input.userId,
    code: cleanCode,
    building: input.value.building,
    floor: input.value.floor,
    address: input.value.address,
    notes: input.value.notes
  });
  return saved.id;
}

export function RoomInlineField({
  label = "room code (optional)",
  value,
  rooms,
  onChange,
  disabled = false,
  canCreate = true,
  placeholder = "e.g. 2201"
}: {
  label?: string;
  value: RoomInlineValue;
  rooms: RoomRow[];
  onChange: (next: RoomInlineValue) => void;
  disabled?: boolean;
  canCreate?: boolean;
  placeholder?: string;
}) {
  const inputId = useId();
  const listId = useId();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const normalized = value.code.trim().toUpperCase();
  const matchedRoom = useMemo(
    () => (normalized ? rooms.find((room) => room.code.trim().toUpperCase() === normalized) ?? null : null),
    [normalized, rooms]
  );
  const isNewCode = Boolean(normalized && !matchedRoom);

  return (
    <div className="space-y-2">
      <div>
        <label htmlFor={inputId} className="label">
          {label}
        </label>
        <div className="relative">
          <MapPin
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            id={inputId}
            list={listId}
            className="input pl-9 font-mono uppercase"
            value={value.code}
            onChange={(event) => onChange({ ...value, code: event.target.value })}
            placeholder={placeholder}
            maxLength={20}
            disabled={disabled}
          />
          <datalist id={listId}>
            {rooms.map((room) => (
              <option key={room.id} value={room.code}>
                {room.building ? `${room.code} — ${room.building}` : room.code}
              </option>
            ))}
          </datalist>
        </div>
      </div>

      {matchedRoom ? (
        <p className="font-mono text-[11px] leading-5 text-text-muted">
          Matched room <strong className="text-text-secondary">{matchedRoom.code}</strong>
          {matchedRoom.building ? ` / ${matchedRoom.building}` : ""}
          {matchedRoom.floor ? ` / floor ${matchedRoom.floor}` : ""}
        </p>
      ) : null}

      {isNewCode && canCreate ? (
        <div className="rounded-md border border-border bg-bg p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-accent-ink">
              <Plus size={12} aria-hidden="true" />
              New room {normalized} will be added to group Rooms
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-text-secondary hover:text-text"
              onClick={() => setDetailsOpen((current) => !current)}
              disabled={disabled}
            >
              {detailsOpen ? "Hide details" : "Building / floor"}
              {detailsOpen ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
            </button>
          </div>
          {detailsOpen ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">building (optional)</label>
                <input
                  className="input"
                  value={value.building}
                  onChange={(event) => onChange({ ...value, building: event.target.value })}
                  placeholder="Clădirea Virgil Madgearu"
                  maxLength={120}
                  disabled={disabled}
                />
              </div>
              <div>
                <label className="label">floor (optional)</label>
                <input
                  className="input"
                  value={value.floor}
                  onChange={(event) => onChange({ ...value, floor: event.target.value })}
                  placeholder="2"
                  maxLength={20}
                  disabled={disabled}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label">address (optional)</label>
                <input
                  className="input"
                  value={value.address}
                  onChange={(event) => onChange({ ...value, address: event.target.value })}
                  placeholder="Calea Dorobanților 15-17"
                  maxLength={200}
                  disabled={disabled}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label">notes (optional)</label>
                <input
                  className="input"
                  value={value.notes}
                  onChange={(event) => onChange({ ...value, notes: event.target.value })}
                  placeholder="Courtyard entrance, lab computers on row 2"
                  maxLength={500}
                  disabled={disabled}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
