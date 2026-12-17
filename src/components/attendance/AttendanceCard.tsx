"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  History,
  Image as ImageIcon,
  Minus,
  Plus,
  SlidersHorizontal,
  Trash2
} from "lucide-react";
import { InfoTip } from "@/components/InfoTip";
import { useI18n } from "@/components/LanguageProvider";
import { buttonClass, cn, Spinner } from "@/components/ui";
import { type AttendanceSummary } from "@/lib/attendance";
import { formatRankDisplay } from "@/lib/i18n";
import { ATTENDANCE_STATUS_CLASS, RANK_PILL_CLASS } from "@/lib/labels";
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
  const { copy, locale } = useI18n();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const adjustRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!adjustOpen) {
      return;
    }
    function handleOutside(event: MouseEvent) {
      if (adjustRef.current && !adjustRef.current.contains(event.target as Node)) {
        setAdjustOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAdjustOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [adjustOpen]);

  const localizedKind = copy.componentKind[component.kind];
  const displayName = component.label?.trim() || localizedKind;
  const showKindBadge = displayName.toLowerCase() !== localizedKind.toLowerCase();

  const statusLabel =
    summary.status === "optional"
      ? copy.attendance.noMinimum
      : summary.status === "safe"
        ? copy.attendance.requiredMet
        : summary.status === "deficit"
          ? copy.attendance.shortBy(Math.abs(summary.slack))
          : copy.attendance.skipsLeft(summary.slack);

  const bonusRemainingLabel =
    summary.bonusRemaining !== null && summary.bonusRemaining > 0
      ? copy.attendance.bonusLeft(summary.bonusRemaining)
      : null;

  const minusKey = `${component.id}:-1`;
  const plusKey = `${component.id}:1`;
  const minusBusy = adjustingKey === minusKey;
  const plusBusy = adjustingKey === plusKey;
  const adjusting = minusBusy || plusBusy;
  const blocked = !online || adjustingKey !== null;
  const showBonusReached =
    !bonusRemainingLabel && summary.bonusAchieved && summary.bonusThreshold !== null && summary.bonusThreshold > 0;
  const hasBadges = summary.overdrive || Boolean(bonusRemainingLabel) || showBonusReached;

  return (
    <article className="panel flex flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold leading-snug tracking-[-0.015em] text-text">{displayName}</h3>
            {showKindBadge ? <span className="tag tone-muted">{localizedKind}</span> : null}
          </div>
          {component.bonus_note ? (
            <p className="mt-1.5 text-xs leading-5 text-text-muted">{component.bonus_note}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <InfoTip tip={copy.arcadeTips.cardStreak} align="right">
            <span
              className={cn(
                "tag tag-square tabular-nums",
                summary.streak > 0 ? "streak-pill" : "tone-muted"
              )}
            >
              {summary.streak}x
            </span>
          </InfoTip>
          <InfoTip tip={copy.arcadeTips.cardRank} align="right">
            <span className={cn("tag tag-wrap", RANK_PILL_CLASS[summary.rank])}>
              {formatRankDisplay(summary.rank)} / {statusLabel}
            </span>
          </InfoTip>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono leading-none tabular-nums">
            <span className="text-3xl font-semibold tracking-[-0.05em] text-text">{summary.attended}</span>
            <span className="text-lg text-text-muted"> / {summary.requiredCount}</span>
          </p>
          <p className="mt-2 font-mono text-[10px] leading-4 text-text-muted">{copy.attendance.attendedRequired}</p>
          <p className="mt-1 font-mono text-[10px] leading-4 text-text-muted">
            {copy.attendance.ofCounted(summary.ratioPercent, summary.counted)}
          </p>
        </div>
        <div className="text-right font-mono text-[10px] leading-5 text-text-muted">
          <p>
            {summary.remaining} {copy.attendance.remaining}
          </p>
          {summary.requiredCount > 0 ? (
            <p>
              {summary.slack} {copy.attendance.slack}
            </p>
          ) : (
            <p>{copy.attendance.noMinimum}</p>
          )}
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
        aria-valuetext={`${summary.attended} / ${summary.requiredCount}`}
      >
        <div
          className={cn(
            "progress-fill h-full rounded-full",
            summary.overdrive ? "progress-overdrive" : "progress-safe"
          )}
          style={{ width: `${summary.percent}%` }}
        />
      </div>

      {hasBadges ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {summary.overdrive ? (
            <InfoTip tip={copy.arcadeTips.overdrive} align="left">
              <span className="tag tone-accent">{copy.attendance.overdrive}</span>
            </InfoTip>
          ) : null}
          {bonusRemainingLabel ? <span className="tag tone-track">{bonusRemainingLabel}</span> : null}
          {showBonusReached && summary.bonusThreshold !== null ? (
            <span className="tag tone-safe">{copy.attendance.bonusReached(summary.bonusThreshold)}</span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
        <button
          type="button"
          className={buttonClass("secondary", "sm")}
          onClick={onOpenLog}
          disabled={!online || adjusting}
        >
          <Plus size={14} aria-hidden="true" />
          {copy.attendance.logGuestMakeup}
        </button>

        <div ref={adjustRef} className="relative">
          <button
            type="button"
            className={cn(
              buttonClass("ghost", "sm"),
              adjustOpen ? "border-border bg-surface-hover text-text" : ""
            )}
            onClick={() => setAdjustOpen((current) => !current)}
            aria-expanded={adjustOpen}
            aria-haspopup="dialog"
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            {copy.attendance.adjust}
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          {adjustOpen ? (
            <div
              role="dialog"
              aria-label={`${displayName} manual catch-up`}
              className="absolute right-0 top-full z-40 mt-1.5 w-60 rounded-lg border border-border bg-surface p-3 shadow-lg"
            >
              <p className="eyebrow">{copy.attendance.catchUp}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={buttonClass("secondary", "sm", "w-full")}
                  onClick={() => onAdjust(-1)}
                  disabled={blocked || summary.attended === 0}
                  aria-label={`Remove one attended session from ${displayName}`}
                >
                  {minusBusy ? <Spinner size={13} /> : <Minus size={14} aria-hidden="true" />}
                  1
                </button>
                <button
                  type="button"
                  className={buttonClass("secondary", "sm", "w-full")}
                  onClick={() => onAdjust(1)}
                  disabled={blocked}
                  aria-label={`Add one attended session to ${displayName}`}
                >
                  {plusBusy ? <Spinner size={13} /> : <Plus size={14} aria-hidden="true" />}
                  1
                </button>
              </div>
              <p className="mt-2 font-mono text-[10px] leading-4 text-text-muted">
                {copy.attendance.catchUpHint}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 border-t border-border pt-2.5">
        <button
          type="button"
          className="flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-1 text-left text-sm font-medium text-text-secondary transition-colors hover:text-text"
          onClick={onToggle}
          aria-expanded={expanded}
        >
          <span className="inline-flex items-center gap-2">
            <History size={14} aria-hidden="true" />
            {copy.attendance.logHistory}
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
              {copy.attendance.noLogsYet}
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
                            {formatDateMedium(log.session_date, locale)}
                          </span>
                          <span className={cn("tag", ATTENDANCE_STATUS_CLASS[log.status])}>
                            {copy.attendanceStatus[log.status]}
                          </span>
                          {log.status === "manual" ? (
                            <span className="meta">{log.delta > 0 ? "+1" : "-1"}</span>
                          ) : null}
                          <span className="meta">{copy.attendanceSource[log.source_type]}</span>
                        </div>
                        {log.guest_group_code ? (
                          <p className="mt-1.5 font-mono text-[10px] leading-5 text-text-muted">
                            {copy.attendanceSource.guest_group} / {log.guest_group_code}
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
                            aria-label={`Open photo proof for ${formatDateMedium(log.session_date, locale)}`}
                          >
                            {proofBusy ? <Spinner size={13} /> : <ImageIcon size={13} aria-hidden="true" />}
                            {copy.attendance.proof}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={buttonClass("ghost", "sm", "btn-icon")}
                          onClick={() => onDeleteLog(log)}
                          disabled={!online}
                          aria-label={`Delete attendance log for ${formatDateMedium(log.session_date, locale)}`}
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
