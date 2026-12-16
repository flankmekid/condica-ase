import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AttendanceLogInsert,
  AttendanceLogRow,
  AttendanceLogUpdate,
  AttendanceSource,
  Database
} from "@/types/db";
import { SESSION_STATUSES, statusDelta } from "@/lib/attendance";
import { ensureNoError } from "@/lib/errors";
import { removeAttendanceProof, uploadAttendanceProof } from "@/lib/proofs";
import { manualAdjustSchema, sessionLogMutationSchema } from "@/lib/validation";

export interface SaveSessionLogArgs {
  id: string;
  userId: string;
  componentId: string;
  sessionDate: string;
  status: "present" | "absent" | "no_sheet";
  sourceType: AttendanceSource;
  slotId?: string | null;
  exceptionId?: string | null;
  guestGroupCode?: string | null;
  note?: string | null;
  proofPath?: string | null;
}

export interface SaveSessionWithProofArgs extends Omit<SaveSessionLogArgs, "proofPath"> {
  proofFile?: File | null;
}

export interface SaveSessionWithProofResult {
  log: AttendanceLogRow;
  proofError: string | null;
}

export async function findSessionLog(
  supabase: SupabaseClient<Database>,
  userId: string,
  componentId: string,
  sessionDate: string
): Promise<AttendanceLogRow | null> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .select("*")
    .eq("user_id", userId)
    .eq("component_id", componentId)
    .eq("session_date", sessionDate)
    .in("status", [...SESSION_STATUSES])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  ensureNoError(error);
  return data ?? null;
}

export async function saveSessionLog(
  supabase: SupabaseClient<Database>,
  args: SaveSessionLogArgs
): Promise<AttendanceLogRow> {
  const parsed = sessionLogMutationSchema.parse({
    id: args.id,
    user_id: args.userId,
    component_id: args.componentId,
    slot_id: args.slotId ?? null,
    exception_id: args.exceptionId ?? null,
    session_date: args.sessionDate,
    status: args.status,
    source_type: args.sourceType,
    guest_group_code: args.guestGroupCode ?? null,
    note: args.note ?? null
  });
  const { id, user_id: parsedUserId, ...mutable } = parsed;
  const { data: existing, error: existingError } = await supabase
    .from("attendance_logs")
    .select("*")
    .eq("id", id)
    .eq("user_id", parsedUserId)
    .maybeSingle();
  ensureNoError(existingError);

  if (existing) {
    const update: AttendanceLogUpdate = {
      ...mutable,
      delta: statusDelta(parsed.status)
    };
    if (args.proofPath !== undefined) {
      update.proof_path = args.proofPath;
    }
    const { data, error } = await supabase
      .from("attendance_logs")
      .update(update)
      .eq("id", id)
      .eq("user_id", parsedUserId)
      .select("*")
      .single();
    ensureNoError(error);
    if (!data) {
      throw new Error("The attendance log could not be updated.");
    }
    return data;
  }

  const insert: AttendanceLogInsert = {
    ...parsed,
    delta: statusDelta(parsed.status),
    proof_path: args.proofPath ?? null
  };
  const { data, error } = await supabase.from("attendance_logs").insert(insert).select("*").single();
  ensureNoError(error);
  if (!data) {
    throw new Error("The attendance log could not be saved.");
  }
  return data;
}

export async function saveManualAdjustment(
  supabase: SupabaseClient<Database>,
  userId: string,
  componentId: string,
  sessionDate: string,
  delta: 1 | -1
): Promise<AttendanceLogRow> {
  const parsed = manualAdjustSchema.parse({
    component_id: componentId,
    session_date: sessionDate,
    delta
  });
  const payload: AttendanceLogInsert = {
    id: crypto.randomUUID(),
    user_id: userId,
    component_id: parsed.component_id,
    session_date: parsed.session_date,
    status: "manual",
    delta: parsed.delta,
    source_type: "manual_adjust"
  };
  const { data, error } = await supabase.from("attendance_logs").insert(payload).select("*").single();
  ensureNoError(error);
  if (!data) {
    throw new Error("The manual adjustment could not be saved.");
  }
  return data;
}

export async function saveSessionWithProof(
  supabase: SupabaseClient<Database>,
  args: SaveSessionWithProofArgs
): Promise<SaveSessionWithProofResult> {
  const saved = await saveSessionLog(supabase, {
    id: args.id,
    userId: args.userId,
    componentId: args.componentId,
    sessionDate: args.sessionDate,
    status: args.status,
    sourceType: args.sourceType,
    slotId: args.slotId,
    exceptionId: args.exceptionId,
    guestGroupCode: args.guestGroupCode,
    note: args.note
  });
  if (!args.proofFile) {
    return { log: saved, proofError: null };
  }
  let path: string;
  try {
    path = await uploadAttendanceProof(supabase, args.userId, saved.id, args.proofFile);
  } catch (error) {
    return {
      log: saved,
      proofError: error instanceof Error ? error.message : "The photo proof could not be uploaded."
    };
  }
  const { data, error } = await supabase
    .from("attendance_logs")
    .update({ proof_path: path })
    .eq("id", saved.id)
    .eq("user_id", args.userId)
    .select("*")
    .single();
  if (error || !data) {
    await removeAttendanceProof(supabase, path).catch((cleanupError: unknown) => {
      void cleanupError;
    });
    return {
      log: saved,
      proofError: error?.message ?? "The photo proof could not be attached to the attendance log."
    };
  }
  return { log: data, proofError: null };
}

export async function deleteAttendanceLog(
  supabase: SupabaseClient<Database>,
  userId: string,
  log: AttendanceLogRow
): Promise<void> {
  if (log.proof_path) {
    const { error: storageError } = await supabase.storage.from("attendance-proofs").remove([log.proof_path]);
    if (storageError) {
      throw new Error(storageError.message);
    }
  }
  const { error } = await supabase.from("attendance_logs").delete().eq("id", log.id).eq("user_id", userId);
  ensureNoError(error);
}
