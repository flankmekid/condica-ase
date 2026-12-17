"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, History as HistoryIcon, RotateCcw, UserRound } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useGroup } from "@/components/GroupProvider";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, EmptyState, PageHeader, PageLoader, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import {
  CHANGE_ACTION_LABEL,
  CHANGE_ENTITY_LABEL,
  EXCEPTION_TYPE_LABEL,
  WEEKDAY_OPTIONS,
  pluralize,
  truncateText
} from "@/lib/labels";
import { getAuthenticatedUser } from "@/lib/queries";
import { canRevert, revertChangeLogEntry } from "@/lib/revert";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatTimestampLong, normalizeTime } from "@/lib/time";
import type { ChangeEntityType, ChangeLogRow, ExceptionType, Json, ProfileRow } from "@/types/db";

const PAGE_SIZE = 60;

const IGNORED_FIELDS = new Set(["id", "created_at", "updated_at", "updated_by", "deleted_at"]);

const FIELD_LABELS: Record<string, string> = {
  semester_id: "semester",
  owner_id: "owner",
  is_personal: "personal",
  name: "name",
  short_name: "short name",
  professor_name: "professor",
  professor_email: "professor email",
  exam_at: "exam",
  exam_room_id: "exam room",
  exam_notes: "exam notes",
  ects_credits: "ECTS credits",
  bursa_enabled: "bursă",
  bursa_target: "bursă target",
  color: "colour",
  subject_id: "subject",
  kind: "kind",
  label: "label",
  required_count: "required sessions",
  total_possible: "total sessions",
  bonus_threshold: "bonus threshold",
  bonus_note: "bonus note",
  component_id: "component",
  day_of_week: "weekday",
  start_time: "start time",
  end_time: "end time",
  room_id: "room",
  room_label_fallback: "room label",
  parity: "parity",
  valid_from: "valid from",
  valid_until: "valid until",
  slot_id: "base slot",
  exception_type: "override type",
  new_date: "new date",
  new_start_time: "new start",
  new_end_time: "new end",
  new_room_id: "new room",
  new_room_label_fallback: "new room label",
  reason: "reason",
  target_date: "date",
  title: "title",
  url: "URL",
  tag: "tag"
};

function asRecord(value: Json | null): Record<string, Json | undefined> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value;
}

function displayValue(value: Json | undefined): string {
  if (value === undefined || value === null) {
    return "—";
  }
  if (typeof value === "string") {
    if (!value) {
      return "—";
    }
    if (value.length > 56) {
      return `${value.slice(0, 55)}…`;
    }
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return truncateText(JSON.stringify(value), 56);
}

function weekdayLabel(value: Json | undefined): string {
  const number = Number(value);
  return WEEKDAY_OPTIONS.find((option) => option.value === number)?.label ?? "day";
}

function describeRecord(entityType: ChangeEntityType, record: Record<string, Json | undefined> | null): string {
  if (!record) {
    return "Untitled record";
  }
  if (entityType === "subjects") {
    return String(record.name ?? "Untitled subject");
  }
  if (entityType === "subject_components") {
    const kind = String(record.kind ?? "component");
    return record.label ? `${kind} · ${String(record.label)}` : kind;
  }
  if (entityType === "schedule_slots") {
    return `${weekdayLabel(record.day_of_week)} · ${normalizeTime(String(record.start_time ?? ""))}–${normalizeTime(
      String(record.end_time ?? "")
    )}`;
  }
  if (entityType === "schedule_exceptions") {
    const type = String(record.exception_type ?? "override") as ExceptionType;
    const label = EXCEPTION_TYPE_LABEL[type] ?? type;
    return `${label} · ${String(record.target_date ?? "no date")}`;
  }
  return String(record.title ?? "Untitled link");
}

function summarizeChange(entry: ChangeLogRow): { headline: string; changes: string[] } {
  const before = asRecord(entry.before_json);
  const after = asRecord(entry.after_json);
  const record = entry.action === "insert" ? after : before ?? after;
  const headline = describeRecord(entry.entity_type, record);
  if (entry.action !== "update" || !before || !after) {
    return { headline, changes: [] };
  }
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).filter((key) => !IGNORED_FIELDS.has(key));
  const changes: string[] = [];
  for (const key of keys) {
    const oldValue = before[key];
    const newValue = after[key];
    if (JSON.stringify(oldValue) === JSON.stringify(newValue)) {
      continue;
    }
    changes.push(`${FIELD_LABELS[key] ?? key.replaceAll("_", " ")}: ${displayValue(oldValue)} → ${displayValue(newValue)}`);
  }
  return { headline, changes };
}

function confirmCopy(entry: ChangeLogRow): string {
  if (entry.action === "insert") {
    return "This removes the added record from the active timetable by soft-deleting it.";
  }
  if (entry.action === "soft_delete") {
    return "This restores the record to the exact state it had before it was deleted.";
  }
  if (entry.action === "restore") {
    return "This returns the record to its deleted state, as it was before the restore.";
  }
  if (entry.action === "delete") {
    return "This recreates the record from its last saved snapshot. It will receive a new record id.";
  }
  return "This puts the previous field values back. The current values stay available in history.";
}

export default function HistoryPage() {
  const { activeGroup, canEdit } = useGroup();
  const groupId = activeGroup?.id ?? null;
  const [entries, setEntries] = useState<ChangeLogRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRevert, setPendingRevert] = useState<ChangeLogRow | null>(null);
  const [reverting, setReverting] = useState(false);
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
      const [logResult, profileResult] = await Promise.all([
        supabase
          .from("change_log")
          .select("*")
          .eq("group_id", groupId)
          .order("created_at", { ascending: false })
          .limit(PAGE_SIZE + 1),
        supabase.from("profiles").select("*")
      ]);
      if (logResult.error) {
        throw new Error(logResult.error.message);
      }
      if (profileResult.error) {
        throw new Error(profileResult.error.message);
      }
      const rows = logResult.data ?? [];
      const profileMap: Record<string, string> = {};
      for (const profile of (profileResult.data ?? []) as ProfileRow[]) {
        profileMap[profile.id] = profile.display_name;
      }
      setEntries(rows.slice(0, PAGE_SIZE));
      setHasMore(rows.length > PAGE_SIZE);
      setProfiles(profileMap);
      setUserId(user.id);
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

  async function loadMore() {
    if (!groupId) {
      return;
    }
    setLoadingMore(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const from = entries.length;
      const { data, error: moreError } = await supabase
        .from("change_log")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .range(from, from + PAGE_SIZE);
      if (moreError) {
        throw new Error(moreError.message);
      }
      const rows = data ?? [];
      setEntries((current) => [...current, ...rows.slice(0, PAGE_SIZE)]);
      setHasMore(rows.length > PAGE_SIZE);
    } catch (moreLoadError) {
      notify(getErrorMessage(moreLoadError), "error");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleRevert() {
    if (!pendingRevert || !userId) {
      return;
    }
    setReverting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const summary = summarizeChange(pendingRevert);
      await revertChangeLogEntry(supabase, pendingRevert, userId);
      notify(`Reverted: ${summary.headline}.`);
      setPendingRevert(null);
      await load(true);
    } catch (revertError) {
      notify(getErrorMessage(revertError), "error");
    } finally {
      setReverting(false);
    }
  }

  const renderedEntries = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        summary: summarizeChange(entry),
        actor: entry.actor_id ? profiles[entry.actor_id] ?? "Unknown member" : "System",
        canRestore: canRevert(entry)
      })),
    [entries, profiles]
  );

  if (loading) {
    return <PageLoader />;
  }

  if (error) {
    return (
      <>
        <PageHeader index="07" label="history" title="History" description="The shared change log could not be loaded." />
        <EmptyState icon={AlertTriangle} title="History is out of reach." description={error}>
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
        index="07"
        label="history"
        title="History"
        description="Every shared edit, newest first. Revert puts the previous snapshot back without touching personal records."
        meta={<span className="tag tone-muted">{entries.length}{hasMore ? "+" : ""} entries</span>}
      />

      {!online ? <p className="hint mb-4">Offline. Reverting is locked until the connection returns.</p> : null}

      {entries.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No shared edits yet."
          description="Add a subject, slot, override, or resource link. The first change will appear here with a revert path."
        />
      ) : (
        <div className="space-y-3">
          {renderedEntries.map(({ entry, summary, actor, canRestore }) => (
            <article key={entry.id} className="panel p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="tag tone-accent">{CHANGE_ACTION_LABEL[entry.action]}</span>
                    <span className="tag tone-muted">{CHANGE_ENTITY_LABEL[entry.entity_type]}</span>
                    <span className="meta">{formatTimestampLong(entry.created_at)}</span>
                  </div>
                  <h2 className="mt-3 text-base font-semibold leading-snug tracking-[-0.015em] text-text">
                    {summary.headline}
                  </h2>
                  {summary.changes.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {summary.changes.slice(0, 4).map((change, index) => (
                        <li key={`${change}-${index}`} className="font-mono text-[11px] leading-5 text-text-muted">
                          {change}
                        </li>
                      ))}
                      {summary.changes.length > 4 ? (
                        <li className="font-mono text-[11px] leading-5 text-text-muted">
                          +{summary.changes.length - 4} more {pluralize(summary.changes.length - 4, "field")}
                        </li>
                      ) : null}
                    </ul>
                  ) : null}
                  <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] leading-5 text-text-muted">
                    <UserRound size={11} aria-hidden="true" />
                    {actor}
                  </p>
                </div>
                {canRestore && canEdit ? (
                  <button
                    type="button"
                    className={buttonClass("secondary", "sm", "shrink-0")}
                    onClick={() => setPendingRevert(entry)}
                    disabled={!online || reverting}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    Revert
                  </button>
                ) : null}
              </div>
            </article>
          ))}
          {hasMore ? (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                className={buttonClass("secondary")}
                onClick={() => void loadMore()}
                disabled={loadingMore}
              >
                {loadingMore ? <Spinner /> : null}
                Load older changes
              </button>
            </div>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingRevert)}
        onClose={() => {
          if (!reverting) {
            setPendingRevert(null);
          }
        }}
        onConfirm={handleRevert}
        title="Revert this change?"
        description={
          pendingRevert ? (
            <div className="space-y-2">
              <p>
                <strong className="text-text">{summarizeChange(pendingRevert).headline}</strong> will be restored to its
                previous state.
              </p>
              <p>{confirmCopy(pendingRevert)}</p>
            </div>
          ) : null
        }
        confirmLabel="Revert change"
        busy={reverting}
      />
    </>
  );
}
