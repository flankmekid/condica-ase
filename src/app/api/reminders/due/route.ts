import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { computeAttendance } from "@/lib/attendance";
import { getAppUrl } from "@/lib/env";
import { resolveOccurrences } from "@/lib/schedule";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  nowPartsInBucharest,
  timeToMinutes,
  todayInBucharest,
  toZonedIsoString
} from "@/lib/time";
import type {
  AttendanceLogRow,
  RoomRow,
  ScheduleExceptionRow,
  ScheduleSlotRow,
  SemesterBreakRow,
  SemesterRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function unauthorized() {
  return jsonResponse({ error: "Missing or invalid reminder token." }, 401, {
    "WWW-Authenticate": "Bearer"
  });
}

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const [scheme, rawToken] = authorization.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== "bearer" || !rawToken || !/^[a-f0-9]{64}$/.test(rawToken)) {
    return unauthorized();
  }

  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return jsonResponse({ error: "Reminder endpoint is not configured." }, 500);
  }

  const { data: tokenRow, error: tokenError } = await admin
    .from("reminder_tokens")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (tokenError) {
    return jsonResponse({ error: "Could not verify the reminder token." }, 500);
  }
  if (!tokenRow) {
    return unauthorized();
  }
  const userId = tokenRow.user_id;
  const now = new Date();
  const checkedAt = toZonedIsoString(now);

  await admin.from("reminder_tokens").update({ last_used_at: now.toISOString() }).eq("user_id", userId);

  const windowParam = request.nextUrl.searchParams.get("window_minutes");
  let windowMinutes = 20;
  if (windowParam !== null) {
    const parsed = Number(windowParam);
    if (!Number.isInteger(parsed) || parsed < 5 || parsed > 120) {
      return jsonResponse({ error: "window_minutes must be an integer between 5 and 120." }, 400);
    }
    windowMinutes = parsed;
  }
  const dryRunParam = request.nextUrl.searchParams.get("dry_run");
  let dryRun = false;
  if (dryRunParam !== null) {
    if (dryRunParam === "true") {
      dryRun = true;
    } else if (dryRunParam !== "false") {
      return jsonResponse({ error: "dry_run must be true or false." }, 400);
    }
  }

  try {
    const { data: profileRow, error: profileError } = await admin
      .from("profiles")
      .select("active_group_id")
      .eq("id", userId)
      .maybeSingle();
    if (profileError) {
      throw new Error(profileError.message);
    }

    let activeGroupId = profileRow?.active_group_id ?? null;
    if (!activeGroupId) {
      const { data: firstMembership } = await admin
        .from("group_memberships")
        .select("group_id")
        .eq("user_id", userId)
        .order("joined_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      activeGroupId = firstMembership?.group_id ?? null;
    }

    if (!activeGroupId) {
      return jsonResponse({ checked_at: checkedAt, due: [] });
    }

    const { data: semesterRow, error: semesterError } = await admin
      .from("semesters")
      .select("*")
      .eq("group_id", activeGroupId)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    if (semesterError) {
      throw new Error(semesterError.message);
    }
    const semester = semesterRow as SemesterRow | null;
    const today = todayInBucharest(now);
    if (!semester || today < semester.start_date || today > semester.end_date) {
      return jsonResponse({ checked_at: checkedAt, due: [] });
    }

    const [
      sharedSubjectsResult,
      personalSubjectsResult,
      breaksResult,
      roomsResult,
      logsResult,
      dispatchesResult
    ] = await Promise.all([
      admin
        .from("subjects")
        .select("*")
        .eq("semester_id", semester.id)
        .eq("is_personal", false)
        .is("deleted_at", null),
      admin
        .from("subjects")
        .select("*")
        .eq("semester_id", semester.id)
        .eq("is_personal", true)
        .eq("owner_id", userId)
        .is("deleted_at", null),
      admin.from("semester_breaks").select("*").eq("semester_id", semester.id).order("start_date"),
      admin.from("rooms").select("*").eq("group_id", activeGroupId),
      admin.from("attendance_logs").select("*").eq("user_id", userId),
      admin
        .from("reminder_dispatches")
        .select("component_id, session_date")
        .eq("user_id", userId)
        .eq("session_date", today)
    ]);

    if (
      sharedSubjectsResult.error ||
      personalSubjectsResult.error ||
      breaksResult.error ||
      roomsResult.error ||
      logsResult.error ||
      dispatchesResult.error
    ) {
      throw new Error("Could not load the reminder context.");
    }

    const subjects = [
      ...((sharedSubjectsResult.data ?? []) as SubjectRow[]),
      ...((personalSubjectsResult.data ?? []) as SubjectRow[])
    ];
    const subjectIds = subjects.map((subject) => subject.id);
    let components: SubjectComponentRow[] = [];
    if (subjectIds.length > 0) {
      const { data, error } = await admin
        .from("subject_components")
        .select("*")
        .in("subject_id", subjectIds)
        .is("deleted_at", null);
      if (error) {
        throw new Error(error.message);
      }
      components = (data ?? []) as SubjectComponentRow[];
    }
    const componentIds = components.map((component) => component.id);
    let slots: ScheduleSlotRow[] = [];
    let exceptions: ScheduleExceptionRow[] = [];
    if (componentIds.length > 0) {
      const [slotsResult, exceptionsResult] = await Promise.all([
        admin
          .from("schedule_slots")
          .select("*")
          .in("component_id", componentIds)
          .is("deleted_at", null)
          .order("day_of_week")
          .order("start_time"),
        admin
          .from("schedule_exceptions")
          .select("*")
          .in("component_id", componentIds)
          .is("deleted_at", null)
          .or(`owner_id.is.null,owner_id.eq.${userId}`)
          .order("target_date")
      ]);
      if (slotsResult.error || exceptionsResult.error) {
        throw new Error("Could not load the reminder timetable.");
      }
      slots = (slotsResult.data ?? []) as ScheduleSlotRow[];
      exceptions = (exceptionsResult.data ?? []) as ScheduleExceptionRow[];
    }

    const occurrences = resolveOccurrences({
      startDate: today,
      endDate: semester.end_date,
      semester,
      breaks: (breaksResult.data ?? []) as SemesterBreakRow[],
      slots,
      exceptions,
      components,
      subjects,
      rooms: (roomsResult.data ?? []) as RoomRow[],
      userId
    });

    const logs = (logsResult.data ?? []) as AttendanceLogRow[];
    const loggedSessions = new Set(
      logs
        .filter((log) => log.status === "present" || log.status === "absent" || log.status === "no_sheet")
        .map((log) => `${log.component_id}|${log.session_date}`)
    );
    const dispatched = new Set((dispatchesResult.data ?? []).map((row) => String(row.component_id)));

    const subjectsById = new Map(subjects.map((subject) => [subject.id, subject]));
    const componentsById = new Map(components.map((component) => [component.id, component]));
    const nowTime = nowPartsInBucharest(now);
    const windowStart = nowTime.minutes - windowMinutes;
    const due: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();
    const appUrl = getAppUrl();

    for (const occurrence of occurrences) {
      if (occurrence.date !== today || occurrence.isCancelled) {
        continue;
      }
      const endMinutes = timeToMinutes(occurrence.endTime);
      if (endMinutes < windowStart || endMinutes > nowTime.minutes) {
        continue;
      }
      const component = componentsById.get(occurrence.componentId);
      const subject = component ? subjectsById.get(component.subject_id) : undefined;
      if (!component || !subject) {
        continue;
      }
      const key = `${component.id}|${today}`;
      if (seen.has(key) || loggedSessions.has(key) || dispatched.has(component.id)) {
        continue;
      }
      const summary = computeAttendance({
        component,
        occurrences,
        logs,
        now,
        subjectComponentIds: components
          .filter((item) => item.subject_id === component.subject_id)
          .map((item) => item.id)
      });
      seen.add(key);
      due.push({
        component_id: component.id,
        subject_name: subject.name,
        component_kind: component.kind,
        session_date: today,
        end_time: occurrence.endTime,
        room: occurrence.roomLabel,
        attended: summary.attended,
        required: summary.requiredCount,
        panic_status: summary.status,
        log_url: `${appUrl}/log?component=${component.id}&date=${today}`
      });
    }

    if (!dryRun && due.length > 0) {
      const { error: dispatchError } = await admin.from("reminder_dispatches").upsert(
        due.map((item) => ({
          user_id: userId,
          component_id: String(item.component_id),
          session_date: today
        })),
        { onConflict: "user_id,component_id,session_date", ignoreDuplicates: true }
      );
      if (dispatchError) {
        throw new Error(dispatchError.message);
      }
    }

    return jsonResponse({ checked_at: checkedAt, due });
  } catch {
    return jsonResponse({ error: "Could not resolve reminders right now." }, 500);
  }
}
