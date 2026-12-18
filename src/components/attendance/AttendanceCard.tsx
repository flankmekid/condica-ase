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
  subjectName,
  subjectColor,
  subjectIsPersonal,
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
  subjectName?: string;
  subjectColor?: string;
  subjectIsPersonal?: boolean;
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
  const statusTone = {
    deficit: "tone-danger",
    critical: "tone-warn",
    on_track: "tone-track",
    safe: "tone-safe",
    optional: "tone-muted"
  }[summary.status];

  const guidanceLine =
    summary.status === "safe"
      ? copy.attendance.safeRemainingNote(summary.remaining)
      : summary.needed > 0 && summary.slack === 0
        ? copy.attendance.noSkipsNote(summary.remaining)
        : summary.needed > 0 && summary.slack > 0
          ? copy.attendance.attendRemaining(summary.needed, summary.remaining)
          : null;

  return (
    <article
      className="panel flex min-w-0 flex-col p-4 sm:p-5"
      style={subjectColor ? { borderLeftColor: subjectColor, borderLeftWidth: 3 } : undefined}
    >
      {subjectName ? (
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold leading-snug text-text">{subjectName}</h3>
          <span className="meta">· {displayName}</span>
          {subjectIsPersonal ? <span className="tag tone-accent">{copy.subjects.personal}</span> : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-base font-semibold leading-snug text-text">{displayName}</h3>
          {showKindBadge ? <span className="meta">{localizedKind}</span> : null}
        </div>
      )}
      <div className="mt-2.5">
        <span className={cn("tag text-xs font-medium", statusTone)}>{statusLabel}</span>
        {guidanceLine ? (
          <p className="mt-2 text-sm leading-5 text-text-secondary">{guidanceLine}</p>
        ) : null}
      </div>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 text-xs text-text-muted">
        <span className="text-sm font-semibold tabular-nums text-text">
          {copy.attendance.attendedCount(summary.attended)}
          {summary.requiredCount > 0 && (
            <span className="ml-1 font-normal text-text-muted">
              / {copy.attendance.required(summary.requiredCount)}
            </span>
          )}
        </span>
        <span>{copy.attendance.remaining(summary.remaining)}</span>
      </div>
      {summary.requiredCount > 0 && (
        <div
          className="mt-2 h-2 overflow-hidden lg:h-1.5 rounded-full bg-surface-hover"
          role="progressbar"
          aria-label={`${displayName} · ${copy.attendance.attendedRequired}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={summary.percent}
          aria-valuetext={`${copy.attendance.attendedCount(summary.attended)} / ${copy.attendance.required(summary.requiredCount)}`}
        >
          <div className="progress-fill progress-safe h-full rounded-full" style={{ width: `${summary.percent}%` }} />
        </div>
      )}
      {component.bonus_note ? <p className="mt-2 text-xs text-text-muted">{component.bonus_note}</p> : null}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 empty:hidden">
        {summary.counted > 0 && (
          <>
            <InfoTip tip={copy.arcadeTips.cardRank}>
              <span className={cn("tag tag-wrap", RANK_PILL_CLASS[summary.rank])}>
                {formatRankDisplay(summary.rank)}
              </span>
            </InfoTip>
            <InfoTip tip={copy.arcadeTips.cardStreak}>
              <span className={cn("tag tag-square tabular-nums", summary.streak > 0 ? "streak-pill" : "tone-muted")}>
                {summary.streak}x
              </span>
            </InfoTip>
          </>
        )}
        {summary.overdrive ? (
          <InfoTip tip={copy.arcadeTips.overdrive} align="left">
            <span className="tag tone-accent">{copy.attendance.overdrive}</span>
          </InfoTip>
        ) : null}
        {bonusRemainingLabel ? <span className="tag tone-track">{bonusRemainingLabel}</span> : null}
        {showBonusReached && summary.bonusThreshold !== null ? (
          <span className="tag tone-safe">{copy.attendance.bonusReached(summary.bonusThreshold)}</span>
        ) : null}
        {summary.counted > 0 && (
          <span className="ml-1 text-xs text-text-muted">{copy.attendance.ofCounted(summary.ratioPercent, summary.counted)}</span>
        )}
      </div>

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

        <div ref={adjustRef} className="relative ml-auto lg:ml-0">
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
              className="absolute bottom-full right-0 z-40 mb-1.5 w-60 max-w-[calc(100vw-4.5rem)] lg:bottom-auto lg:top-full lg:mb-0 lg:mt-1.5 rounded-lg border border-border bg-surface p-3 shadow-lg"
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
          className="flex min-h-11 w-full lg:min-h-10 items-center justify-between gap-3 rounded-md px-1 text-left text-sm font-medium text-text-secondary transition-colors hover:text-text"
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
                    <div className="flex flex-col gap-1 lg:flex-row lg:items-start lg:justify-between lg:gap-3">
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
                      <div className="flex shrink-0 items-center justify-end gap-1">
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
