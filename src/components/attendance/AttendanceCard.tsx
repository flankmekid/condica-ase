"use client";

import {
  ChevronDown,
  ChevronUp,
  History,
  Image as ImageIcon,
  Minus,
  Plus,
  Trash2
} from "lucide-react";
import { buttonClass, cn, Spinner } from "@/components/ui";
import { RANK_LABEL, type AttendanceSummary } from "@/lib/attendance";
import {
  ATTENDANCE_SOURCE_LABEL,
  ATTENDANCE_STATUS_CLASS,
  ATTENDANCE_STATUS_LABEL,
  COMPONENT_KIND_LABEL,
  RANK_PILL_CLASS,
  componentDisplayName
} from "@/lib/labels";
import { formatDateMedium } from "@/lib/time";
import type { AttendanceLogRow, SubjectComponentRow } from "@/types/db";

export function AttendanceCard({
  component,
  summary,
  logs,
  expanded,
  onToggle,
  onAdjust,
  adjustingKey,
  online,
  onOpenLog,
  onViewProof,
  onDeleteLog,
  proofLoadingId
}: {
  component: SubjectComponentRow;
  summary: AttendanceSummary;
  logs: AttendanceLogRow[];
  expanded: boolean;
  onToggle: () => void;
  onAdjust: (delta: 1 | -1) => void;
  adjustingKey: string | null;
  online: boolean;
  onOpenLog: () => void;
  onViewProof: (log: AttendanceLogRow) => void;
  onDeleteLog: (log: AttendanceLogRow) => void;
  proofLoadingId: string | null;
}) {
  const displayName = componentDisplayName(component);
  const minusKey = `${component.id}:-1`;
  const plusKey = `${component.id}:1`;
  const minusBusy = adjustingKey === minusKey;
  const plusBusy = adjustingKey === plusKey;
  const adjusting = minusBusy || plusBusy;
  const blocked = !online || adjustingKey !== null;
  const showBonusReached =
    !summary.bonusLabel && summary.bonusAchieved && summary.bonusThreshold !== null && summary.bonusThreshold > 0;

  return (
    <article className="panel flex flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold leading-snug tracking-[-0.015em] text-text">{displayName}</h3>
            <span className="tag tone-muted">{COMPONENT_KIND_LABEL[component.kind]}</span>
          </div>
          {component.bonus_note ? (
            <p className="mt-1.5 text-xs leading-5 text-text-muted">{component.bonus_note}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <span
            className={cn(
              "tag tag-square tabular-nums",
              summary.streak > 0 ? "streak-pill" : "tone-muted"
            )}
            title="Current consecutive signed streak"
          >
            {summary.streak}x
          </span>
          <span
            className={cn("tag tag-wrap", RANK_PILL_CLASS[summary.rank])}
            title={RANK_LABEL[summary.rank]}
          >
            {summary.rank} · {summary.label}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono leading-none tabular-nums">
            <span className="text-3xl font-semibold tracking-[-0.05em] text-text">{summary.attended}</span>
            <span className="text-lg text-text-muted"> / {summary.requiredCount}</span>
          </p>
          <p className="mt-2 font-mono text-[10px] leading-4 text-text-muted">attended / required</p>
          <p className="mt-1 font-mono text-[10px] leading-4 text-text-muted">
            {summary.ratioPercent}% of {summary.counted} counted
          </p>
        </div>
        <div className="text-right font-mono text-[10px] leading-5 text-text-muted">
          <p>{summary.remaining} sessions remaining</p>
          {summary.requiredCount > 0 ? <p>{summary.slack} slack</p> : <p>no minimum set</p>}
        </div>
      </div>

      <div
        className={cn(
          "mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-hover",
          summary.overdrive ? "ring-1 ring-accent/25" : ""
        )}
        role="progressbar"
        aria-label={`${displayName} attendance progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={summary.percent}
        aria-valuetext={`${summary.attended} of ${summary.requiredCount} required${summary.overdrive ? ", overdrive" : ""}`}
      >
        <div
          className={cn(
            "progress-fill h-full rounded-full",
            summary.overdrive ? "progress-overdrive" : "progress-safe"
          )}
          style={{ width: `${summary.percent}%` }}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {summary.overdrive ? <span className="tag tone-accent">overdrive</span> : null}
        {summary.bonusLabel ? <span className="tag tone-track">{summary.bonusLabel}</span> : null}
        {showBonusReached ? (
          <span className="tag tone-safe">bonus threshold {summary.bonusThreshold} reached</span>
        ) : null}
        {summary.bonusThreshold === null ? <span className="tag tone-muted">no bonus threshold</span> : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <span className="eyebrow mr-1">catch-up</span>
        <button
          type="button"
          className={buttonClass("secondary")}
          onClick={() => onAdjust(-1)}
          disabled={blocked || summary.attended === 0}
          aria-label={`Remove one attended session from ${displayName}`}
          title={summary.attended === 0 ? "Nothing to remove yet." : "Remove one attended session."}
        >
          {minusBusy ? <Spinner /> : <Minus size={14} aria-hidden="true" />}
          1
        </button>
        <button
          type="button"
          className={buttonClass("secondary")}
          onClick={() => onAdjust(1)}
          disabled={blocked}
          aria-label={`Add one attended session to ${displayName}`}
        >
          {plusBusy ? <Spinner /> : <Plus size={14} aria-hidden="true" />}
          1
        </button>
        <button
          type="button"
          className={buttonClass("ghost", "sm", "ml-auto")}
          onClick={onOpenLog}
          disabled={!online || adjusting}
        >
          <Plus size={14} aria-hidden="true" />
          Log guest / make-up
        </button>
      </div>
      <p className="mt-2 font-mono text-[10px] leading-4 text-text-muted">
        catch-up adjustments are recorded as manual; -1 is disabled at zero.
      </p>

      <div className="mt-4 border-t border-border pt-3">
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-1 text-left text-sm font-medium text-text-secondary transition-colors hover:text-text"
          onClick={onToggle}
          aria-expanded={expanded}
        >
          <span className="inline-flex items-center gap-2">
            <History size={14} aria-hidden="true" />
            log history
            <span className="meta">{logs.length}</span>
          </span>
          {expanded ? (
            <ChevronUp size={16} className="text-text-muted" aria-hidden="true" />
          ) : (
            <ChevronDown size={16} className="text-text-muted" aria-hidden="true" />
          )}
        </button>

        {expanded ? (
          logs.length === 0 ? (
            <p className="mt-2 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-text-muted">
              No logs for this component yet. Use the quick actions above or log a guest / make-up session.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {logs.map((log) => {
                const proofBusy = proofLoadingId === log.id;
                return (
                  <div key={log.id} className="rounded-md border border-border bg-bg p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-mono text-[11px] leading-5 text-text-secondary">
                            {formatDateMedium(log.session_date)}
                          </span>
                          <span className={cn("tag", ATTENDANCE_STATUS_CLASS[log.status])}>
                            {ATTENDANCE_STATUS_LABEL[log.status]}
                          </span>
                          {log.status === "manual" ? (
                            <span className="meta">{log.delta > 0 ? "+1" : "-1"}</span>
                          ) : null}
                          <span className="meta">{ATTENDANCE_SOURCE_LABEL[log.source_type]}</span>
                        </div>
                        {log.guest_group_code ? (
                          <p className="mt-1.5 font-mono text-[10px] leading-5 text-text-muted">
                            guest group / {log.guest_group_code}
                          </p>
                        ) : null}
                        {log.note ? (
                          <p className="mt-1.5 text-xs leading-5 text-text-secondary">{log.note}</p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {log.proof_path ? (
                          <button
                            type="button"
                            className={buttonClass("ghost", "sm")}
                            onClick={() => onViewProof(log)}
                            disabled={proofBusy}
                            aria-label={`Open photo proof for ${formatDateMedium(log.session_date)}`}
                          >
                            {proofBusy ? <Spinner size={13} /> : <ImageIcon size={13} aria-hidden="true" />}
                            proof
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={buttonClass("ghost", "sm", "btn-icon")}
                          onClick={() => onDeleteLog(log)}
                          disabled={!online}
                          aria-label={`Delete attendance log for ${formatDateMedium(log.session_date)}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : null}
      </div>
    </article>
  );
}
