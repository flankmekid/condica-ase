import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZodType } from "zod";
import type { ChangeEntityType, ChangeLogRow, Database, Json } from "@/types/db";
import { ensureNoError } from "@/lib/errors";
import {
  componentSnapshotSchema,
  exceptionSnapshotSchema,
  resourceLinkSnapshotSchema,
  slotSnapshotSchema,
  subjectSnapshotSchema
} from "@/lib/validation";

export function canRevert(entry: ChangeLogRow): boolean {
  if (entry.action === "insert") {
    return true;
  }
  return Boolean(entry.before_json);
}

function readSnapshot<T>(schema: ZodType<T>, snapshot: Json | null): T {
  if (snapshot === null || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new Error("This history entry has no restorable snapshot.");
  }
  const parsed = schema.safeParse(snapshot);
  if (!parsed.success) {
    throw new Error("The stored snapshot is incomplete and cannot be restored safely.");
  }
  return parsed.data;
}

async function softDeleteForRevert(
  supabase: SupabaseClient<Database>,
  entityType: ChangeEntityType,
  entityId: string,
  actorId: string
): Promise<void> {
  const deletedAt = new Date().toISOString();
  const updated = { deleted_at: deletedAt, updated_by: actorId };
  let result: { error: { message: string } | null; restoredId: string | null };
  if (entityType === "subjects") {
    const { data, error } = await supabase
      .from("subjects")
      .update(updated)
      .eq("id", entityId)
      .select("id")
      .maybeSingle();
    result = { error, restoredId: data?.id ?? null };
  } else if (entityType === "subject_components") {
    const { data, error } = await supabase
      .from("subject_components")
      .update(updated)
      .eq("id", entityId)
      .select("id")
      .maybeSingle();
    result = { error, restoredId: data?.id ?? null };
  } else if (entityType === "schedule_slots") {
    const { data, error } = await supabase
      .from("schedule_slots")
      .update(updated)
      .eq("id", entityId)
      .select("id")
      .maybeSingle();
    result = { error, restoredId: data?.id ?? null };
  } else if (entityType === "schedule_exceptions") {
    const { data, error } = await supabase
      .from("schedule_exceptions")
      .update(updated)
      .eq("id", entityId)
      .select("id")
      .maybeSingle();
    result = { error, restoredId: data?.id ?? null };
  } else {
    const { data, error } = await supabase
      .from("resource_links")
      .update(updated)
      .eq("id", entityId)
      .select("id")
      .maybeSingle();
    result = { error, restoredId: data?.id ?? null };
  }
  ensureNoError(result.error);
  if (!result.restoredId) {
    throw new Error("The original record no longer exists.");
  }
}

async function revertInsert(
  supabase: SupabaseClient<Database>,
  entry: ChangeLogRow,
  actorId: string
): Promise<void> {
  await softDeleteForRevert(supabase, entry.entity_type, entry.entity_id, actorId);
}

async function revertUpdateLike(
  supabase: SupabaseClient<Database>,
  entry: ChangeLogRow,
  actorId: string
): Promise<void> {
  if (entry.entity_type === "subjects") {
    const snapshot = readSnapshot(subjectSnapshotSchema, entry.before_json);
    const { data, error } = await supabase
      .from("subjects")
      .update({ ...snapshot, updated_by: actorId })
      .eq("id", entry.entity_id)
      .select("id")
      .maybeSingle();
    ensureNoError(error);
    if (!data) {
      throw new Error("The original subject no longer exists.");
    }
    return;
  }
  if (entry.entity_type === "subject_components") {
    const snapshot = readSnapshot(componentSnapshotSchema, entry.before_json);
    const { data, error } = await supabase
      .from("subject_components")
      .update({ ...snapshot, updated_by: actorId })
      .eq("id", entry.entity_id)
      .select("id")
      .maybeSingle();
    ensureNoError(error);
    if (!data) {
      throw new Error("The original component no longer exists.");
    }
    return;
  }
  if (entry.entity_type === "schedule_slots") {
    const snapshot = readSnapshot(slotSnapshotSchema, entry.before_json);
    const { data, error } = await supabase
      .from("schedule_slots")
      .update({ ...snapshot, updated_by: actorId })
      .eq("id", entry.entity_id)
      .select("id")
      .maybeSingle();
    ensureNoError(error);
    if (!data) {
      throw new Error("The original slot no longer exists.");
    }
    return;
  }
  if (entry.entity_type === "schedule_exceptions") {
    const snapshot = readSnapshot(exceptionSnapshotSchema, entry.before_json);
    const { data, error } = await supabase
      .from("schedule_exceptions")
      .update({ ...snapshot, updated_by: actorId })
      .eq("id", entry.entity_id)
      .select("id")
      .maybeSingle();
    ensureNoError(error);
    if (!data) {
      throw new Error("The original override no longer exists.");
    }
    return;
  }
  const snapshot = readSnapshot(resourceLinkSnapshotSchema, entry.before_json);
  const { data, error } = await supabase
    .from("resource_links")
    .update({ ...snapshot, updated_by: actorId })
    .eq("id", entry.entity_id)
    .select("id")
    .maybeSingle();
  ensureNoError(error);
  if (!data) {
    throw new Error("The original resource link no longer exists.");
  }
}

async function revertHardDelete(
  supabase: SupabaseClient<Database>,
  entry: ChangeLogRow,
  actorId: string
): Promise<void> {
  if (entry.entity_type === "subjects") {
    const snapshot = readSnapshot(subjectSnapshotSchema, entry.before_json);
    const { error } = await supabase.from("subjects").insert({
      ...snapshot,
      deleted_at: null,
      updated_by: actorId
    });
    ensureNoError(error);
    return;
  }
  if (entry.entity_type === "subject_components") {
    const snapshot = readSnapshot(componentSnapshotSchema, entry.before_json);
    const { error } = await supabase.from("subject_components").insert({
      ...snapshot,
      deleted_at: null,
      updated_by: actorId
    });
    ensureNoError(error);
    return;
  }
  if (entry.entity_type === "schedule_slots") {
    const snapshot = readSnapshot(slotSnapshotSchema, entry.before_json);
    const { error } = await supabase.from("schedule_slots").insert({
      ...snapshot,
      deleted_at: null,
      updated_by: actorId
    });
    ensureNoError(error);
    return;
  }
  if (entry.entity_type === "schedule_exceptions") {
    const snapshot = readSnapshot(exceptionSnapshotSchema, entry.before_json);
    const { error } = await supabase.from("schedule_exceptions").insert({
      ...snapshot,
      deleted_at: null,
      updated_by: actorId
    });
    ensureNoError(error);
    return;
  }
  const snapshot = readSnapshot(resourceLinkSnapshotSchema, entry.before_json);
  const { error } = await supabase.from("resource_links").insert({
    ...snapshot,
    deleted_at: null,
    created_by: actorId,
    updated_by: actorId
  });
  ensureNoError(error);
}

export async function revertChangeLogEntry(
  supabase: SupabaseClient<Database>,
  entry: ChangeLogRow,
  actorId: string
): Promise<void> {
  if (entry.action === "insert") {
    await revertInsert(supabase, entry, actorId);
    return;
  }
  if (entry.action === "delete") {
    await revertHardDelete(supabase, entry, actorId);
    return;
  }
  await revertUpdateLike(supabase, entry, actorId);
}
