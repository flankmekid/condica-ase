"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Flag,
  History as HistoryIcon,
  RotateCcw,
  Search,
  Trash2,
  UserRound,
  X
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { useOnline } from "@/components/OfflineProvider";
import { ScrollBatchContainer } from "@/components/Reveal";
import { SuggestCorrectionModal } from "@/components/SuggestCorrectionModal";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, EmptyState, PageHeader, PageLoader, ScopeBanner, Spinner } from "@/components/ui";
import { formatGroupFull } from "@/lib/groups";
import { getErrorMessage } from "@/lib/errors";
import {
  EXCEPTION_TYPE_LABEL,
  WEEKDAY_OPTIONS,
  truncateText
} from "@/lib/labels";
import { getAuthenticatedUser, loadRooms } from "@/lib/queries";
import type { CopyBundle } from "@/lib/i18n";
import type { ComponentKind } from "@/types/db";
import { canRevert, revertChangeLogEntry } from "@/lib/revert";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatTimestampLong, normalizeTime } from "@/lib/time";
import type {
  ChangeEntityType,
  ChangeLogRow,
  CorrectionSuggestionRow,
  ExceptionType,
  Json,
  ProfileRow,
  SuggestionStatus
} from "@/types/db";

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
  default_room_id: "default room",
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

function displayValue(value: Json | undefined, key: string, roomById: Record<string, string>): string {
  if (value === undefined || value === null) {
    return "—";
  }
  if (typeof value === "string") {
    if (!value) {
      return "—";
    }
    if (
      (key === "room_id" || key === "default_room_id" || key === "new_room_id" || key === "exam_room_id") &&
      roomById[value]
    ) {
      return roomById[value];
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

function describeRecord(
  entityType: ChangeEntityType,
  record: Record<string, Json | undefined> | null,
  copy: CopyBundle
): string {
  if (!record) {
    return "—";
  }
  if (entityType === "subjects") {
    return String(record.name ?? "—");
  }
  if (entityType === "subject_components") {
    const rawKind = String(record.kind ?? "other") as ComponentKind;
    const kind = copy.componentKind[rawKind] ?? rawKind;
    return record.label ? `${kind} / ${String(record.label)}` : kind;
  }
  if (entityType === "schedule_slots") {
    return `${weekdayLabel(record.day_of_week)} / ${normalizeTime(String(record.start_time ?? ""))}–${normalizeTime(
      String(record.end_time ?? "")
    )}`;
  }
  if (entityType === "schedule_exceptions") {
    const type = String(record.exception_type ?? "room_change") as ExceptionType;
    const label = copy.exceptionType[type] ?? EXCEPTION_TYPE_LABEL[type] ?? type;
    return `${label} / ${String(record.target_date ?? "—")}`;
  }
  return String(record.title ?? "—");
}

function summarizeChange(
  entry: ChangeLogRow,
  copy: CopyBundle,
  roomById: Record<string, string>
): { headline: string; changes: string[] } {
  const before = asRecord(entry.before_json);
  const after = asRecord(entry.after_json);
  const record = entry.action === "insert" ? after : before ?? after;
  const headline = describeRecord(entry.entity_type, record, copy);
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
    changes.push(
      `${FIELD_LABELS[key] ?? key.replaceAll("_", " ")}: ${displayValue(oldValue, key, roomById)} → ${displayValue(
        newValue,
        key,
        roomById
      )}`
    );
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
  const { copy, locale } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [entries, setEntries] = useState<ChangeLogRow[]>([]);
  const [suggestions, setSuggestions] = useState<CorrectionSuggestionRow[]>([]);
  const [suggestionsSupported, setSuggestionsSupported] = useState(true);
  const [activeTab, setActiveTab] = useState<"changes" | "suggestions">("changes");
  const [suggestModalOpen, setSuggestModalOpen] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [roomById, setRoomById] = useState<Record<string, string>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRevert, setPendingRevert] = useState<ChangeLogRow | null>(null);
  const [reverting, setReverting] = useState(false);
  const [entityFilter, setEntityFilter] = useState<ChangeEntityType | "all">("all");
  const [query, setQuery] = useState("");
  const online = useOnline();
  const { notify } = useToast();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q");
      if (q) {
        setQuery(q);
      }
      const entity = params.get("entity") as ChangeEntityType | null;
      if (
        entity &&
        ["subjects", "subject_components", "schedule_slots", "schedule_exceptions", "resource_links"].includes(entity)
      ) {
        setEntityFilter(entity);
      }
      if (params.get("tab") === "suggestions") {
        setActiveTab("suggestions");
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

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
      const [logResult, profileResult, roomRows, suggestionsResult] = await Promise.all([
        supabase
          .from("change_log")
          .select("*")
          .eq("group_id", groupId)
          .order("created_at", { ascending: false })
          .limit(PAGE_SIZE + 1),
        supabase.from("profiles").select("*"),
        loadRooms(supabase, groupId),
        supabase
          .from("correction_suggestions")
          .select("*")
          .eq("group_id", groupId)
          .order("created_at", { ascending: false })
          .limit(60)
      ]);
      if (logResult.error) {
        throw new Error(logResult.error.message);
      }
      if (profileResult.error) {
        throw new Error(profileResult.error.message);
      }
      if (suggestionsResult.error) {
        setSuggestionsSupported(false);
        setSuggestions([]);
      } else {
        setSuggestionsSupported(true);
        setSuggestions(suggestionsResult.data ?? []);
      }
      const rows = logResult.data ?? [];
      const profileMap: Record<string, string> = {};
      for (const profile of (profileResult.data ?? []) as ProfileRow[]) {
        profileMap[profile.id] = profile.display_name;
      }
      const roomMap: Record<string, string> = {};
      for (const room of roomRows) {
        roomMap[room.id] = room.code;
      }
      setEntries(rows.slice(0, PAGE_SIZE));
      setHasMore(rows.length > PAGE_SIZE);
      setProfiles(profileMap);
      setRoomById(roomMap);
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
      const summary = summarizeChange(pendingRevert, copy, roomById);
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

  async function handleSuggestionStatus(suggestion: CorrectionSuggestionRow, status: Exclude<SuggestionStatus, "open">) {
    if (!userId || !canEdit || !online) return;
    setReviewingId(suggestion.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase
        .from("correction_suggestions")
        .update({
          status,
          reviewed_by: userId,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq("id", suggestion.id);
      if (updateError) {
        throw new Error(updateError.message);
      }
      notify(`${suggestion.target_label}: ${copy.history.suggestionStatus[status]}.`);
      await load(true);
    } catch (reviewError) {
      notify(getErrorMessage(reviewError), "error");
    } finally {
      setReviewingId(null);
    }
  }

  async function handleWithdrawSuggestion(suggestion: CorrectionSuggestionRow) {
    if (!userId || !online) return;
    setReviewingId(suggestion.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: deleteError } = await supabase
        .from("correction_suggestions")
        .delete()
        .eq("id", suggestion.id);
      if (deleteError) {
        throw new Error(deleteError.message);
      }
      notify(`${suggestion.target_label}: removed.`);
      await load(true);
    } catch (deleteError) {
      notify(getErrorMessage(deleteError), "error");
    } finally {
      setReviewingId(null);
    }
  }

  const renderedEntries = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries
      .filter((entry) => entityFilter === "all" || entry.entity_type === entityFilter)
      .map((entry) => ({
        entry,
        summary: summarizeChange(entry, copy, roomById),
        actor: entry.actor_id ? profiles[entry.actor_id] ?? copy.history.unknownMember : copy.history.system,
        canRestore: canRevert(entry)
      }))
      .filter(({ entry, summary, actor }) => {
        if (!needle) return true;
        return (
          summary.headline.toLowerCase().includes(needle) ||
          actor.toLowerCase().includes(needle) ||
          copy.history.entities[entry.entity_type].toLowerCase().includes(needle) ||
          summary.changes.some((c) => c.toLowerCase().includes(needle))
        );
      });
  }, [entries, profiles, copy, roomById, entityFilter, query]);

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
        label={copy.history.label}
        title={copy.history.title}
        meta={
          <span className="tag tone-muted">
            {entries.length}
            {hasMore ? "+" : ""} {copy.history.entries}
          </span>
        }
        actions={
          groupId && userId ? (
            <button
              type="button"
              className={buttonClass("secondary", "sm")}
              onClick={() => setSuggestModalOpen(true)}
              disabled={!online}
            >
              <Flag size={14} aria-hidden="true" />
              {copy.history.suggestCorrection}
            </button>
          ) : undefined
        }
      />

      {!online ? <p className="hint mb-4">{copy.nav.offline}</p> : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="segmented" role="group" aria-label="History sections">
          <button
            type="button"
            className="segmented-item"
            aria-pressed={activeTab === "changes"}
            onClick={() => setActiveTab("changes")}
          >
            <HistoryIcon size={14} aria-hidden="true" />
            {copy.history.tabChanges}
          </button>
          <button
            type="button"
            className="segmented-item"
            aria-pressed={activeTab === "suggestions"}
            onClick={() => setActiveTab("suggestions")}
          >
            <Flag size={14} aria-hidden="true" />
            {copy.history.tabSuggestions}
            {suggestions.filter((s) => s.status === "open").length > 0 ? (
              <span className="tag tone-warn ml-1 py-0 text-[10px]">
                {suggestions.filter((s) => s.status === "open").length}
              </span>
            ) : null}
          </button>
        </div>

        {activeGroup ? (
          <ScopeBanner
            scope="group"
            label={formatGroupFull(activeGroup)}
            detail={copy.subjects.shared}
            className="py-1.5"
          />
        ) : null}
      </div>

      {activeTab === "suggestions" ? (
        !suggestionsSupported ? (
          <EmptyState
            icon={Flag}
            title={copy.history.noSuggestionsTitle}
            description="Run supabase/migrations/0006_correction_suggestions.sql in Supabase to activate shared correction suggestions."
          />
        ) : suggestions.length === 0 ? (
          <EmptyState
            icon={Flag}
            title={copy.history.noSuggestionsTitle}
            description={copy.history.noSuggestionsDesc}
          >
            <button
              type="button"
              className={buttonClass("secondary", "sm")}
              onClick={() => setSuggestModalOpen(true)}
              disabled={!online}
            >
              <Flag size={14} aria-hidden="true" />
              {copy.history.suggestCorrection}
            </button>
          </EmptyState>
        ) : (
          <div className="space-y-3">
            {suggestions.map((item) => {
              const submitter = profiles[item.submitted_by] ?? copy.history.unknownMember;
              const reviewer = item.reviewed_by ? profiles[item.reviewed_by] ?? copy.history.unknownMember : null;
              const busy = reviewingId === item.id;
              const statusTone =
                item.status === "open"
                  ? "tone-warn"
                  : item.status === "resolved"
                    ? "tone-safe"
                    : "tone-muted";
              return (
                <article key={item.id} className="panel p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={cn("tag", statusTone)}>{copy.history.suggestionStatus[item.status]}</span>
                        <span className="tag tone-muted">{copy.history.suggestionTypes[item.entity_type]}</span>
                        <span className="meta">{formatTimestampLong(item.created_at, locale)}</span>
                      </div>
                      <h2 className="mt-2.5 text-base font-semibold leading-snug text-text">{item.target_label}</h2>
                      <p className="mt-1.5 text-sm leading-6 text-text-secondary">{item.summary}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <UserRound size={11} aria-hidden="true" />
                          {submitter}
                        </span>
                        {item.source_url ? (
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-accent-ink hover:underline"
                          >
                            <ExternalLink size={11} aria-hidden="true" />
                            {copy.history.sourceLink}
                          </a>
                        ) : null}
                        {reviewer && item.reviewed_at ? (
                          <span>
                            {copy.history.suggestionStatus[item.status]} · {reviewer}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {canEdit && item.status === "open" ? (
                        <>
                          <button
                            type="button"
                            className={buttonClass("secondary", "sm")}
                            onClick={() => void handleSuggestionStatus(item, "resolved")}
                            disabled={!online || busy}
                          >
                            {busy ? <Spinner size={13} /> : <Check size={13} aria-hidden="true" />}
                            {copy.history.markResolved}
                          </button>
                          <button
                            type="button"
                            className={buttonClass("ghost", "sm")}
                            onClick={() => void handleSuggestionStatus(item, "dismissed")}
                            disabled={!online || busy}
                          >
                            <X size={13} aria-hidden="true" />
                            {copy.history.markDismissed}
                          </button>
                        </>
                      ) : null}
                      {item.status === "open" && item.submitted_by === userId ? (
                        <button
                          type="button"
                          className={buttonClass("ghost", "sm")}
                          onClick={() => void handleWithdrawSuggestion(item)}
                          disabled={!online || busy}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          {copy.history.withdrawSuggestion}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <>
          {entries.length > 0 ? (
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter history by type">
                <button
                  type="button"
                  aria-pressed={entityFilter === "all"}
                  onClick={() => setEntityFilter("all")}
                  className={cn(
                    "min-h-9 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                    entityFilter === "all"
                      ? "border-accent bg-accent-soft text-text"
                      : "border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text"
                  )}
                >
                  {copy.history.filterAll}
                </button>
                {(["schedule_slots", "schedule_exceptions", "subjects", "subject_components", "resource_links"] as const).map(
                  (type) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={entityFilter === type}
                      onClick={() => setEntityFilter(type)}
                      className={cn(
                        "min-h-9 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                        entityFilter === type
                          ? "border-accent bg-accent-soft text-text"
                          : "border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text"
                      )}
                    >
                      {copy.history.entities[type]}
                    </button>
                  )
                )}
              </div>
              <div className="relative w-full sm:max-w-xs">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="input min-h-9 py-1.5 pl-9 text-sm"
                  placeholder={copy.history.searchPlaceholder}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label={copy.history.searchPlaceholder}
                />
              </div>
            </div>
          ) : null}

          {entries.length === 0 ? (
            <EmptyState icon={HistoryIcon} title={copy.history.noEditsTitle} />
          ) : renderedEntries.length === 0 ? (
            <EmptyState icon={Search} title={copy.rooms.noMatchTitle}>
              <button
                type="button"
                className={buttonClass("secondary", "sm")}
                onClick={() => {
                  setEntityFilter("all");
                  setQuery("");
                }}
              >
                {copy.rooms.clearSearch}
              </button>
            </EmptyState>
          ) : (
            <ScrollBatchContainer className="space-y-3" deps={[renderedEntries.length]}>
              {renderedEntries.map(({ entry, summary, actor, canRestore }) => (
                <article key={entry.id} data-batch-item className="panel p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="tag tone-accent">{copy.history.actions[entry.action]}</span>
                        <span className="tag tone-muted">{copy.history.entities[entry.entity_type]}</span>
                        <span className="meta">{formatTimestampLong(entry.created_at, locale)}</span>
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
                              {copy.history.moreFields(summary.changes.length - 4)}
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
                        {copy.history.revert}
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
                    {copy.history.loadOlder}
                  </button>
                </div>
              ) : null}
            </ScrollBatchContainer>
          )}
        </>
      )}

      {suggestModalOpen && groupId && userId ? (
        <SuggestCorrectionModal
          groupId={groupId}
          groupLabel={activeGroup ? formatGroupFull(activeGroup) : copy.subjects.shared}
          userId={userId}
          onClose={() => setSuggestModalOpen(false)}
          onSubmitted={async () => {
            setActiveTab("suggestions");
            await load(true);
          }}
        />
      ) : null}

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
                <strong className="text-text">{summarizeChange(pendingRevert, copy, roomById).headline}</strong> will be
                restored to its previous state.
              </p>
              <p>{confirmCopy(pendingRevert)}</p>
            </div>
          ) : null
        }
        confirmLabel={copy.history.revert}
        busy={reverting}
      />
    </>
  );
}
