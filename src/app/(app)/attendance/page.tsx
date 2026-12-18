"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, BookOpen, CalendarClock, Layers, ShieldAlert, Sparkles } from "lucide-react";
import { AttendanceCard } from "@/components/attendance/AttendanceCard";
import { AttendanceHeatmap } from "@/components/attendance/AttendanceHeatmap";
import { AttendanceLogModal } from "@/components/attendance/LogModal";
import { SemesterRecapModal } from "@/components/attendance/SemesterRecapModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useGroup } from "@/components/GroupProvider";
import { InfoTip } from "@/components/InfoTip";
import { useI18n } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { AnimatedNumber, ScrollBatchContainer } from "@/components/Reveal";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, EmptyState, PageHeader, PageLoader } from "@/components/ui";
import {
  computeAttendance,
  summarizeGlobalAttendance,
  type AttendanceSummary
} from "@/lib/attendance";
import { deleteAttendanceLog, saveManualAdjustment } from "@/lib/attendance-client";
import { getErrorMessage } from "@/lib/errors";
import { formatRankDisplay } from "@/lib/i18n";
import { ATTENDANCE_STATUS_LABEL, componentDisplayName } from "@/lib/labels";
import { createProofSignedUrl } from "@/lib/proofs";
import {
  getAuthenticatedUser,
  loadAttendanceLogs,
  loadScheduleContext,
  type ScheduleContext
} from "@/lib/queries";
import { resolveOccurrences } from "@/lib/schedule";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useNow } from "@/lib/useNow";
import { formatDateMedium, todayInBucharest } from "@/lib/time";
import type { AttendanceLogRow, ComponentKind } from "@/types/db";

const KIND_ORDER: Record<ComponentKind, number> = {
  lecture: 0,
  seminar: 1,
  lab: 2,
  sport: 3,
  other: 4
};

type ProofView = {
  url: string;
  title: string;
};

type AttendanceViewMode = "risk" | "subject";
type AttendanceFilter = "all" | "attention" | "safe" | "optional";

const ATTENDANCE_VIEW_KEY = "apocrypha-attendance-view";

export default function AttendancePage() {
  const { activeGroup } = useGroup();
  const { copy } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adjustingKey, setAdjustingKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<AttendanceViewMode>("risk");
  const [filter, setFilter] = useState<AttendanceFilter>("all");
  const [recapOpen, setRecapOpen] = useState(false);
  const [logModalComponentId, setLogModalComponentId] = useState<string | null>(null);
  const [proofView, setProofView] = useState<ProofView | null>(null);
  const [proofLoadingId, setProofLoadingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AttendanceLogRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const now = useNow();
  const online = useOnline();
  const { notify } = useToast();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ATTENDANCE_VIEW_KEY);
      if (saved === "risk" || saved === "subject") {
        setViewMode(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function selectViewMode(next: AttendanceViewMode) {
    setViewMode(next);
    try {
      window.localStorage.setItem(ATTENDANCE_VIEW_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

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
      const [schedule, entries] = await Promise.all([
        loadScheduleContext(supabase, user.id, groupId),
        loadAttendanceLogs(supabase, user.id)
      ]);
      setContext(schedule);
      setLogs(entries);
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

  const today = now ? todayInBucharest(now) : "";

  const semesterOccurrences = useMemo(() => {
    if (!context || !context.semester || !userId) {
      return [];
    }
    return resolveOccurrences({
      startDate: context.semester.start_date,
      endDate: context.semester.end_date,
      semester: context.semester,
      breaks: context.breaks,
      slots: context.slots,
      exceptions: context.exceptions,
      components: context.components,
      subjects: context.subjects,
      rooms: context.rooms,
      userId
    });
  }, [context, userId]);

  const occurrences = useMemo(() => {
    if (!context?.semester || !today) {
      return [];
    }
    const startDate = today > context.semester.start_date ? today : context.semester.start_date;
    return semesterOccurrences.filter((occ) => occ.date >= startDate && occ.date <= context.semester!.end_date);
  }, [context?.semester, semesterOccurrences, today]);

  const summaries = useMemo(() => {
    const map = new Map<string, AttendanceSummary>();
    if (!context || !now) {
      return map;
    }
    for (const component of context.components) {
      const subjectComponentIds = context.components
        .filter((item) => item.subject_id === component.subject_id)
        .map((item) => item.id);
      map.set(
        component.id,
        computeAttendance({ component, occurrences, logs, now, subjectComponentIds })
      );
    }
    return map;
  }, [context, occurrences, logs, now]);

  const grouped = useMemo(() => {
    if (!context) {
      return [];
    }
    // Keep the existing order for subjects outside the critical and deficit bands.
    const urgency = (id: string) => {
      const summary = summaries.get(id);
      return summary && (summary.status === "deficit" || summary.status === "critical")
        ? summary.slack
        : Number.MAX_SAFE_INTEGER;
    };
    return context.subjects
      .map((subject) => ({
        subject,
        components: context.components
          .filter((component) => component.subject_id === subject.id)
          .slice()
          .sort((left, right) => {
            const riskDifference = urgency(left.id) - urgency(right.id);
            if (riskDifference !== 0) return riskDifference;
            const kindDifference = KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
            if (kindDifference !== 0) {
              return kindDifference;
            }
            return componentDisplayName(left).localeCompare(componentDisplayName(right), "ro");
          })
      }))
      .filter((group) => group.components.length > 0)
      .sort((left, right) => urgency(left.components[0].id) - urgency(right.components[0].id));
  }, [context, summaries]);

  const logsByComponent = useMemo(() => {
    const map = new Map<string, AttendanceLogRow[]>();
    for (const log of logs) {
      const list = map.get(log.component_id);
      if (list) {
        list.push(log);
      } else {
        map.set(log.component_id, [log]);
      }
    }
    for (const list of map.values()) {
      list.sort((left, right) => {
        if (left.session_date !== right.session_date) {
          return left.session_date < right.session_date ? 1 : -1;
        }
        return right.created_at.localeCompare(left.created_at);
      });
    }
    return map;
  }, [logs]);

  const subjectById = useMemo(
    () => new Map((context?.subjects ?? []).map((subject) => [subject.id, subject])),
    [context?.subjects]
  );

  const riskBuckets = useMemo(() => {
    if (!context) return [];
    const items = context.components
      .map((component) => {
        const subject = subjectById.get(component.subject_id);
        const summary = summaries.get(component.id);
        if (!subject || !summary) return null;
        return { component, subject, summary };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .filter(({ summary }) => {
        if (filter === "attention") return summary.status === "deficit" || summary.status === "critical";
        if (filter === "safe") return summary.status === "safe" || summary.status === "on_track";
        if (filter === "optional") return summary.status === "optional";
        return true;
      });

    const buckets: Array<{
      key: string;
      label: string;
      tone: string;
      items: typeof items;
    }> = [
      {
        key: "attention",
        label: copy.attendance.groupNeedsAttention,
        tone: "text-status-warn-ink",
        items: items
          .filter((i) => i.summary.status === "deficit" || i.summary.status === "critical")
          .sort((a, b) => a.summary.slack - b.summary.slack || a.subject.name.localeCompare(b.subject.name, "ro"))
      },
      {
        key: "on_track",
        label: copy.attendance.groupOnTrack,
        tone: "text-status-track-ink",
        items: items
          .filter((i) => i.summary.status === "on_track")
          .sort((a, b) => a.summary.slack - b.summary.slack || a.subject.name.localeCompare(b.subject.name, "ro"))
      },
      {
        key: "met",
        label: copy.attendance.groupMet,
        tone: "text-status-safe-ink",
        items: items
          .filter((i) => i.summary.status === "safe")
          .sort((a, b) => a.subject.name.localeCompare(b.subject.name, "ro"))
      },
      {
        key: "optional",
        label: copy.attendance.groupOptional,
        tone: "text-text-muted",
        items: items
          .filter((i) => i.summary.status === "optional")
          .sort((a, b) => a.subject.name.localeCompare(b.subject.name, "ro"))
      }
    ];
    return buckets.filter((b) => b.items.length > 0);
  }, [context, subjectById, summaries, filter, copy.attendance]);

  const filteredGrouped = useMemo(() => {
    if (filter === "all") return grouped;
    return grouped
      .map((group) => ({
        ...group,
        components: group.components.filter((component) => {
          const summary = summaries.get(component.id);
          if (!summary) return false;
          if (filter === "attention") return summary.status === "deficit" || summary.status === "critical";
          if (filter === "safe") return summary.status === "safe" || summary.status === "on_track";
          if (filter === "optional") return summary.status === "optional";
          return true;
        })
      }))
      .filter((group) => group.components.length > 0);
  }, [grouped, filter, summaries]);

  const attentionCount = useMemo(
    () =>
      Array.from(summaries.values()).filter((s) => s.status === "deficit" || s.status === "critical").length,
    [summaries]
  );

  function toggleExpanded(componentId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(componentId)) {
        next.delete(componentId);
      } else {
        next.add(componentId);
      }
      return next;
    });
  }

  async function handleAdjust(componentId: string, delta: 1 | -1) {
    if (!userId || !online || !today) {
      return;
    }
    setAdjustingKey(`${componentId}:${delta}`);
    try {
      const supabase = getSupabaseBrowserClient();
      const saved = await saveManualAdjustment(supabase, userId, componentId, today, delta);
      setLogs((current) => [saved, ...current]);
      notify(delta > 0 ? "Added one attended session." : "Removed one attended session.");
    } catch (adjustError) {
      notify(getErrorMessage(adjustError), "error");
    } finally {
      setAdjustingKey(null);
    }
  }

  async function handleViewProof(log: AttendanceLogRow) {
    if (!log.proof_path) {
      return;
    }
    setProofLoadingId(log.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const url = await createProofSignedUrl(supabase, log.proof_path, 60);
      const component = context?.components.find((item) => item.id === log.component_id);
      setProofView({
        url,
        title: `${component ? componentDisplayName(component) : "Attendance"} / ${formatDateMedium(log.session_date)}`
      });
    } catch (proofError) {
      notify(getErrorMessage(proofError), "error");
    } finally {
      setProofLoadingId(null);
    }
  }

  async function handleDeleteLog() {
    if (!deleteTarget || !userId) {
      return;
    }
    setDeleting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const component = context?.components.find((item) => item.id === deleteTarget.component_id);
      await deleteAttendanceLog(supabase, userId, deleteTarget);
      setLogs((current) => current.filter((log) => log.id !== deleteTarget.id));
      notify(
        `${component ? componentDisplayName(component) : "Attendance"} on ${formatDateMedium(
          deleteTarget.session_date
        )} deleted.`
      );
      setDeleteTarget(null);
    } catch (deleteError) {
      notify(getErrorMessage(deleteError), "error");
    } finally {
      setDeleting(false);
    }
  }

  if (loading || !now) {
    return <PageLoader />;
  }

  if (error || !context) {
    return (
      <>
        <PageHeader index="03" label="attendance" title="Attendance" description="The attendance ledger could not be loaded." />
        <EmptyState
          icon={AlertTriangle}
          title="Attendance is out of reach."
          description={error ?? "Try again in a moment."}
        >
          <button type="button" className={buttonClass("secondary")} onClick={() => void load()}>
            Try again
          </button>
        </EmptyState>
      </>
    );
  }

  if (!context.semester) {
    return (
      <>
        <PageHeader
          index="03"
          label="attendance"
          title="Attendance"
          description="A private ledger of what you attended, what remains, and what you can still skip."
        />
        <EmptyState
          icon={CalendarClock}
          title="No active semester yet."
          description="Attendance targets count sessions inside an active semester. Create one in settings to begin."
        >
          <Link href="/settings" className={buttonClass("secondary")}>
            Open settings
          </Link>
        </EmptyState>
      </>
    );
  }

  const componentCount = grouped.reduce((total, group) => total + group.components.length, 0);
  const globalStats = summarizeGlobalAttendance(
    context.components.flatMap((component) => {
      const summary = summaries.get(component.id);
      return summary ? [{ subjectId: component.subject_id, summary }] : [];
    })
  );
  const deleteComponent = deleteTarget
    ? context.components.find((component) => component.id === deleteTarget.component_id) ?? null
    : null;
  const deleteSubject = deleteComponent
    ? context.subjects.find((subject) => subject.id === deleteComponent.subject_id) ?? null
    : null;

  return (
    <>
      <PageHeader
        index="03"
        label={copy.attendance.label}
        compact
        title={copy.attendance.title}
        meta={
          <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tag tone-muted">
                {componentCount} {componentCount === 1 ? copy.attendance.componentOne : copy.attendance.componentMany}
              </span>
              {componentCount > 0 ? (
                <button
                  type="button"
                  className={buttonClass("secondary", "sm")}
                  onClick={() => setRecapOpen(true)}
                >
                  <Sparkles size={13} className="text-accent-ink" aria-hidden="true" />
                  {copy.attendance.recapButton}
                </button>
              ) : null}
            </div>
            <div className="grid w-full grid-cols-3 divide-x divide-border rounded-md border border-border bg-surface font-mono sm:w-[356px]">
              <div className="px-3 py-2">
                <InfoTip tip={copy.arcadeTips.overallRank} align="left">
                  <div>
                    <p className="text-[9px] uppercase leading-4 tracking-[0.08em] text-text-muted">
                      {copy.attendance.overallRank}
                    </p>
                    <p className="text-sm font-semibold leading-5 text-accent-ink">
                      {formatRankDisplay(globalStats.rank)}
                    </p>
                  </div>
                </InfoTip>
              </div>
              <div className="px-3 py-2">
                <InfoTip tip={copy.arcadeTips.fcSubjects} align="center">
                  <div>
                    <p className="text-[9px] uppercase leading-4 tracking-[0.08em] text-text-muted">
                      {copy.attendance.fcSubjects}
                    </p>
                    <p className="text-sm font-semibold leading-5 tabular-nums text-text">
                      <AnimatedNumber value={globalStats.fcCount} />
                    </p>
                  </div>
                </InfoTip>
              </div>
              <div className="px-3 py-2">
                <InfoTip tip={copy.arcadeTips.bestStreak} align="right">
                  <div>
                    <p className="text-[9px] uppercase leading-4 tracking-[0.08em] text-text-muted">
                      {copy.attendance.bestStreak}
                    </p>
                    <p className="text-sm font-semibold leading-5 tabular-nums text-text">
                      {globalStats.bestStreak > 0 ? (
                        <AnimatedNumber value={globalStats.bestStreak} format={(n) => `${Math.round(n)}x`} />
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                </InfoTip>
              </div>
            </div>
          </div>
        }
      />

      {!online ? <p className="hint mb-4">Offline. Logging and catch-up edits are locked until the connection returns.</p> : null}

      {componentCount > 0 && today ? (
        <AttendanceHeatmap
          semester={context.semester}
          occurrences={semesterOccurrences}
          logs={logs}
          today={today}
        />
      ) : null}

      {componentCount > 0 ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter attendance">
            {(
              [
                ["all", copy.attendance.filterAll, componentCount],
                ["attention", copy.attendance.filterAttention, attentionCount],
                ["safe", copy.attendance.filterSafe, null],
                ["optional", copy.attendance.filterOptional, null]
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  filter === key
                    ? "border-accent bg-accent-soft text-text"
                    : "border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text"
                )}
              >
                <span>{label}</span>
                {count !== null && count > 0 ? (
                  <span className="font-mono text-[11px] tabular-nums opacity-80">{count}</span>
                ) : null}
              </button>
            ))}
          </div>

          <div className="segmented" role="group" aria-label="Attendance layout">
            <button
              type="button"
              className="segmented-item"
              aria-pressed={viewMode === "risk"}
              onClick={() => selectViewMode("risk")}
            >
              <ShieldAlert size={14} aria-hidden="true" />
              {copy.attendance.viewByRisk}
            </button>
            <button
              type="button"
              className="segmented-item"
              aria-pressed={viewMode === "subject"}
              onClick={() => selectViewMode("subject")}
            >
              <Layers size={14} aria-hidden="true" />
              {copy.attendance.viewBySubject}
            </button>
          </div>
        </div>
      ) : null}

      {componentCount === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Nothing to track yet."
          description="Add a subject and at least one component, then set how many sessions are required. The panic meter does the rest."
        >
          <Link href="/subjects" className={buttonClass("secondary")}>
            Go to subjects
          </Link>
        </EmptyState>
      ) : viewMode === "risk" ? (
        riskBuckets.length === 0 ? (
          <EmptyState icon={BookOpen} title={copy.attendance.noLogsYet}>
            <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setFilter("all")}>
              {copy.attendance.filterAll}
            </button>
          </EmptyState>
        ) : (
          <div className="space-y-8">
            {riskBuckets.map((bucket) => (
              <section key={bucket.key}>
                <div className="mb-3 flex items-center gap-2">
                  <h2 className={cn("section-heading", bucket.tone)}>{bucket.label}</h2>
                  <span className="meta">· {bucket.items.length}</span>
                </div>
                <div className="grid items-start gap-3 xl:grid-cols-2">
                  {bucket.items.map(({ component, subject, summary }) => (
                    <AttendanceCard
                      key={component.id}
                      component={component}
                      subjectName={subject.name}
                      subjectColor={subject.color}
                      subjectIsPersonal={subject.is_personal}
                      summary={summary}
                      logs={logsByComponent.get(component.id) ?? []}
                      expanded={expanded.has(component.id)}
                      onToggle={() => toggleExpanded(component.id)}
                      onAdjust={(delta) => void handleAdjust(component.id, delta)}
                      adjustingKey={adjustingKey}
                      online={online}
                      onOpenLog={() => setLogModalComponentId(component.id)}
                      onViewProof={(log) => void handleViewProof(log)}
                      proofLoadingId={proofLoadingId}
                      onDeleteLog={(log) => setDeleteTarget(log)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <ScrollBatchContainer className="grid items-start gap-x-4 gap-y-3 lg:gap-y-8 xl:grid-cols-2" deps={[filteredGrouped.length, componentCount]}>
          {filteredGrouped.map((group) => (
            <section key={group.subject.id} className={group.components.length > 1 ? "min-w-0 xl:col-span-2" : "min-w-0"}>
              <div data-batch-item className="mb-3 flex flex-wrap items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: group.subject.color }}
                  aria-hidden="true"
                />
                <h2 className="text-lg font-semibold leading-tight tracking-[-0.025em] text-text">
                  {group.subject.name}
                </h2>
                {group.subject.is_personal ? <span className="tag tone-accent">Personal</span> : null}
                <span className="meta ml-auto">
                  {group.components.length}{" "}
                  {group.components.length === 1 ? copy.attendance.componentOne : copy.attendance.componentMany}
                </span>
              </div>
              <div className={group.components.length > 1 ? "grid gap-3 xl:grid-cols-2" : "grid gap-3"}>
                {group.components.map((component) => {
                  const summary = summaries.get(component.id);
                  if (!summary) {
                    return null;
                  }
                  return (
                    <AttendanceCard
                      key={component.id}
                      component={component}
                      summary={summary}
                      logs={logsByComponent.get(component.id) ?? []}
                      expanded={expanded.has(component.id)}
                      onToggle={() => toggleExpanded(component.id)}
                      onAdjust={(delta) => void handleAdjust(component.id, delta)}
                      adjustingKey={adjustingKey}
                      online={online}
                      onOpenLog={() => setLogModalComponentId(component.id)}
                      onViewProof={(log) => void handleViewProof(log)}
                      proofLoadingId={proofLoadingId}
                      onDeleteLog={(log) => setDeleteTarget(log)}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </ScrollBatchContainer>
      )}

      {logModalComponentId && userId ? (
        <AttendanceLogModal
          components={context.components}
          subjects={context.subjects}
          occurrences={occurrences}
          userId={userId}
          initialComponentId={logModalComponentId}
          onClose={() => setLogModalComponentId(null)}
          onSaved={async () => {
            setLogModalComponentId(null);
            await load(true);
          }}
        />
      ) : null}

      {recapOpen ? (
        <SemesterRecapModal
          semester={context.semester}
          subjects={context.subjects}
          components={context.components}
          exams={context.exams}
          logs={logs}
          summaries={summaries}
          globalStats={globalStats}
          onClose={() => setRecapOpen(false)}
        />
      ) : null}

      <Modal
        open={Boolean(proofView)}
        onClose={() => setProofView(null)}
        title={proofView?.title ?? "Attendance proof"}
        description="Private preview. The signed URL expires after about a minute and is never public."
        size="lg"
      >
        {proofView ? (
          <Image
            src={proofView.url}
            alt={`Attendance proof: ${proofView.title}`}
            width={1200}
            height={900}
            unoptimized
            className="mx-auto max-h-[68dvh] w-auto max-w-full rounded-md border border-border object-contain"
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleDeleteLog}
        title="Delete this attendance log?"
        description={
          deleteTarget ? (
            <div className="space-y-2">
              <p>
                {ATTENDANCE_STATUS_LABEL[deleteTarget.status]} on{" "}
                <strong className="text-text">{formatDateMedium(deleteTarget.session_date)}</strong>
                {deleteComponent
                  ? ` for ${componentDisplayName(deleteComponent)}${deleteSubject ? ` (${deleteSubject.name})` : ""}`
                  : ""}{" "}
                will be removed from your private ledger.
              </p>
              <p>
                {deleteTarget.proof_path
                  ? "The private proof photo is removed from storage as well."
                  : "The attendance summary recalculates immediately."}
              </p>
            </div>
          ) : null
        }
        confirmLabel="Delete log"
        busy={deleting}
      />
    </>
  );
}
