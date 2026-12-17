"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Building2, Pencil, Plus, Search } from "lucide-react";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { ScrollBatchContainer } from "@/components/Reveal";
import { useToast } from "@/components/ToastProvider";
import {
  buttonClass,
  EmptyState,
  FormError,
  MetaSlash,
  PageHeader,
  PageLoader,
  Spinner
} from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { getAuthenticatedUser, loadRooms } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatTimestamp } from "@/lib/time";
import type { RoomRow } from "@/types/db";
import { roomFormSchema } from "@/lib/validation";

type RoomFormState = {
  code: string;
  building: string;
  floor: string;
  address: string;
  notes: string;
};

const emptyForm: RoomFormState = {
  code: "",
  building: "",
  floor: "",
  address: "",
  notes: ""
};

export default function RoomsPage() {
  const { activeGroup, canEdit } = useGroup();
  const { copy, locale } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoomRow | null>(null);
  const [form, setForm] = useState<RoomFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async (quiet = false) => {
    if (!groupId) {
      setLoading(false);
      return;
    }
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const roomRows = await loadRooms(supabase, groupId);
      setUserId(user.id);
      setRooms(roomRows);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRooms = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return rooms;
    }
    return rooms.filter((room) =>
      [room.code, room.building, room.floor, room.address, room.notes]
        .filter(Boolean)
        .some((value) => (value as string).toLowerCase().includes(needle))
    );
  }, [query, rooms]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(room: RoomRow) {
    setEditing(room);
    setForm({
      code: room.code,
      building: room.building ?? "",
      floor: room.floor ?? "",
      address: room.address ?? "",
      notes: room.notes ?? ""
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
    const parsed = roomFormSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the room details.");
      return;
    }
    if (!userId) {
      setFormError("Your session is missing. Sign in again.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (editing) {
        const { error: updateError } = await supabase
          .from("rooms")
          .update({ ...parsed.data, updated_by: userId })
          .eq("id", editing.id);
        if (updateError) {
          throw new Error(updateError.message);
        }
        notify(`${parsed.data.code} updated.`);
      } else {
        if (!groupId) {
          throw new Error("No active group selected.");
        }
        const { error: insertError } = await supabase
          .from("rooms")
          .insert({ ...parsed.data, group_id: groupId, updated_by: userId });
        if (insertError) {
          throw new Error(insertError.message);
        }
        notify(`${parsed.data.code} added to the room directory.`);
      }
      setModalOpen(false);
      await load(true);
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <PageLoader />;
  }

  if (error) {
    return (
      <>
        <PageHeader index="05" label="rooms" title="Rooms" description="The directory could not be loaded." />
        <EmptyState icon={AlertTriangle} title="Rooms are out of reach." description={error}>
          <button type="button" className={buttonClass("secondary")} onClick={() => void load()}>
            Try again
          </button>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        index="05"
        label={copy.rooms.label}
        title={copy.rooms.title}
        actions={
          canEdit ? (
            <button type="button" className={buttonClass("primary")} onClick={openCreate} disabled={!online}>
              <Plus size={16} aria-hidden="true" />
              {copy.rooms.newRoom}
            </button>
          ) : undefined
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <label htmlFor="room-search" className="sr-only">
            {copy.rooms.searchPlaceholder}
          </label>
          <input
            id="room-search"
            type="search"
            className="input pl-9"
            placeholder={copy.rooms.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <p className="meta">
          {filteredRooms.length} {filteredRooms.length === 1 ? copy.rooms.roomOne : copy.rooms.roomMany}
          {query.trim() ? ` ${copy.rooms.of} ${rooms.length}` : ""}
        </p>
      </div>

      {!online ? <p className="hint mb-4">{copy.nav.offline}</p> : null}

      {rooms.length === 0 ? (
        <EmptyState icon={Building2} title={copy.rooms.noRoomsTitle}>
          {canEdit ? (
            <button type="button" className={buttonClass("secondary")} onClick={openCreate} disabled={!online}>
              <Plus size={16} aria-hidden="true" />
              {copy.rooms.addFirstRoom}
            </button>
          ) : null}
        </EmptyState>
      ) : filteredRooms.length === 0 ? (
        <EmptyState icon={Search} title={copy.rooms.noMatchTitle}>
          <button type="button" className={buttonClass("secondary")} onClick={() => setQuery("")}>
            {copy.rooms.clearSearch}
          </button>
        </EmptyState>
      ) : (
        <ScrollBatchContainer
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          deps={[filteredRooms.length, query]}
        >
          {filteredRooms.map((room) => (
            <article key={room.id} data-batch-item className="panel flex flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-mono text-2xl font-semibold leading-none tracking-[-0.04em] text-text">
                    {room.code}
                  </h2>
                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
                    <span>{room.building || copy.rooms.buildingUnset}</span>
                    <MetaSlash />
                    <span>{room.floor ? `${copy.rooms.floor} ${room.floor}` : copy.rooms.floorUnset}</span>
                  </div>
                </div>
                {canEdit ? (
                  <button
                    type="button"
                    className={buttonClass("ghost", "sm", "btn-icon shrink-0")}
                    onClick={() => openEdit(room)}
                    disabled={!online}
                    aria-label={`Edit room ${room.code}`}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {room.address ? <p className="mt-4 text-sm leading-6 text-text-secondary">{room.address}</p> : null}
              {room.notes ? (
                <p className="mt-4 border-t border-border pt-4 text-sm leading-6 text-text-muted">{room.notes}</p>
              ) : null}
              <p className="mt-auto pt-5 font-mono text-[10px] leading-5 text-text-muted">
                {copy.rooms.updated} {formatTimestamp(room.updated_at, undefined, locale)}
              </p>
            </article>
          ))}
        </ScrollBatchContainer>
      )}

      <Modal
        open={modalOpen}
        dismissible={!saving}
        onClose={closeModal}
        title={editing ? `Edit ${editing.code}` : "New room"}
        description={editing ? "Changes are visible to everyone in the group." : "Add a room to the shared directory."}
        footer={
          <>
            <button type="button" className={buttonClass("secondary")} onClick={closeModal} disabled={saving}>
              Cancel
            </button>
            <button
              type="submit"
              form="room-form"
              className={buttonClass("primary")}
              disabled={saving || !online}
            >
              {saving ? <Spinner /> : null}
              {editing ? "Save room" : "Add room"}
            </button>
          </>
        }
      >
        <form id="room-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="room-code" className="label">
                code
              </label>
              <input
                id="room-code"
                className="input font-mono uppercase"
                value={form.code}
                onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))}
                placeholder="2201"
                maxLength={20}
                data-autofocus
                disabled={saving}
                required
              />
            </div>
            <div>
              <label htmlFor="room-floor" className="label">
                floor
              </label>
              <input
                id="room-floor"
                className="input"
                value={form.floor}
                onChange={(event) => setForm((current) => ({ ...current, floor: event.target.value }))}
                placeholder="2"
                maxLength={20}
                disabled={saving}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="room-building" className="label">
                building
              </label>
              <input
                id="room-building"
                className="input"
                value={form.building}
                onChange={(event) => setForm((current) => ({ ...current, building: event.target.value }))}
                placeholder="Clădirea Ion Angelescu"
                maxLength={120}
                disabled={saving}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="room-address" className="label">
                address
              </label>
              <input
                id="room-address"
                className="input"
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                placeholder="Piața Romană 6, București"
                maxLength={200}
                disabled={saving}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="room-notes" className="label">
                notes
              </label>
              <textarea
                id="room-notes"
                className="textarea"
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Entry from the courtyard, projector remote at the desk."
                maxLength={500}
                disabled={saving}
              />
            </div>
          </div>
          {formError ? <FormError message={formError} /> : null}
        </form>
      </Modal>
    </>
  );
}
