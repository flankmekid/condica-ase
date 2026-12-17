"use client";

import { useMemo, useState } from "react";
import { Award, Check, Copy, Lock, Sparkles } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { buttonClass, cn } from "@/components/ui";
import {
  offsetMissedLogIds,
  rankAttendance,
  type AttendanceSummary,
  type GlobalAttendanceSummary
} from "@/lib/attendance";
import {
  subjectCreditWeight,
  summarizeBursaTarget,
  summarizeSubjectGrades
} from "@/lib/exams";
import { formatRankDisplay } from "@/lib/i18n";
import { RANK_PILL_CLASS } from "@/lib/labels";
import { formatDateShort } from "@/lib/time";
import type {
  AttendanceLogRow,
  ExamRow,
  SemesterRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";

export function SemesterRecapModal({
  semester,
  subjects,
  components,
  exams,
  logs,
  summaries,
  globalStats,
  onClose
}: {
  semester: SemesterRow;
  subjects: SubjectRow[];
  components: SubjectComponentRow[];
  exams: ExamRow[];
  logs: AttendanceLogRow[];
  summaries: Map<string, AttendanceSummary>;
  globalStats: GlobalAttendanceSummary;
  onClose: () => void;
}) {
  const { copy, locale } = useI18n();
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    let recoveredAbsences = 0;
    for (const subject of subjects) {
      const compIds = components.filter((c) => c.subject_id === subject.id).map((c) => c.id);
      if (compIds.length > 0) {
        recoveredAbsences += offsetMissedLogIds(logs, compIds).size;
      }
    }

    const requiredComponents = components
      .map((c) => summaries.get(c.id))
      .filter((s): s is AttendanceSummary => Boolean(s && s.requiredCount > 0));
    const metComponents = requiredComponents.filter((s) => s.status === "safe").length;

    let weightedSum = 0;
    let totalCreditsWeight = 0;
    let passedCredits = 0;
    let bursaActive = 0;
    let bursaSecured = 0;

    for (const subject of subjects) {
      const subjectExams = exams.filter((e) => e.subject_id === subject.id);
      if (subjectExams.length === 0) continue;
      const gradeSummary = summarizeSubjectGrades(subjectExams);
      if (gradeSummary.finalized && gradeSummary.totalWeight > 0) {
        const w = subjectCreditWeight(subject);
        weightedSum += gradeSummary.bankedPoints * w;
        totalCreditsWeight += w;
        if (gradeSummary.bankedPoints >= 5 && subject.ects_credits !== null) {
          passedCredits += subject.ects_credits;
        }
      }
      if (subject.bursa_enabled) {
        bursaActive += 1;
        const bursa = summarizeBursaTarget(gradeSummary, Number(subject.bursa_target));
        if (bursa.secured) {
          bursaSecured += 1;
        }
      }
    }

    const standout = subjects
      .map((subject) => {
        const subjectSummaries = components
          .filter((c) => c.subject_id === subject.id)
          .map((c) => summaries.get(c.id))
          .filter((s): s is AttendanceSummary => Boolean(s));
        const attended = subjectSummaries.reduce((sum, s) => sum + s.attended, 0);
        const counted = subjectSummaries.reduce((sum, s) => sum + s.counted, 0);
        const bestStreak = subjectSummaries.reduce((max, s) => Math.max(max, s.streak), 0);
        const rank = rankAttendance(attended, counted);
        return { subject, attended, counted, bestStreak, rank };
      })
      .filter((item) => item.counted > 0)
      .sort((a, b) => {
        const ratioA = a.attended / a.counted;
        const ratioB = b.attended / b.counted;
        if (Math.abs(ratioB - ratioA) > 1e-6) return ratioB - ratioA;
        return b.attended - a.attended;
      })
      .slice(0, 4);

    return {
      recoveredAbsences,
      requiredTotal: requiredComponents.length,
      requiredMet: metComponents,
      recordedAvg: totalCreditsWeight > 0 ? weightedSum / totalCreditsWeight : null,
      passedCredits,
      bursaActive,
      bursaSecured,
      standout
    };
  }, [subjects, components, exams, logs, summaries]);

  const hasActivity = globalStats.counted > 0 || stats.recordedAvg !== null;

  async function handleCopy() {
    const lines = [
      `apocrypha / ase — ${semester.name}`,
      `${copy.attendance.overallRank}: ${formatRankDisplay(globalStats.rank)}`,
      `${copy.attendance.recapAttended}: ${globalStats.attended}/${globalStats.counted}`,
      `${copy.attendance.recapFullCombos}: ${globalStats.fcCount}`,
      `${copy.attendance.recapBestStreak}: ${globalStats.bestStreak}x`
    ];
    if (stats.recoveredAbsences > 0) {
      lines.push(`${copy.attendance.recapRecovered}: ${stats.recoveredAbsences}`);
    }
    if (stats.requiredTotal > 0) {
      lines.push(`${copy.attendance.recapRequirementsMet}: ${stats.requiredMet}/${stats.requiredTotal}`);
    }
    if (stats.recordedAvg !== null) {
      lines.push(`${copy.attendance.recapRecordedAvg}: ${stats.recordedAvg.toFixed(2)}`);
    }
    if (stats.passedCredits > 0) {
      lines.push(`${copy.attendance.recapCreditsEarned}: ${stats.passedCredits} ECTS`);
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={copy.attendance.recapTitle}
      description={`${semester.name} · ${formatDateShort(semester.start_date, locale)} — ${formatDateShort(
        semester.end_date,
        locale
      )}`}
      size="lg"
      footer={
        <>
          {hasActivity ? (
            <button type="button" className={buttonClass("secondary")} onClick={() => void handleCopy()}>
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied ? copy.attendance.recapCopied : copy.attendance.recapCopySummary}
            </button>
          ) : null}
          <button type="button" className={buttonClass("primary")} onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-md border border-accent/35 bg-accent-soft px-3 py-2 text-xs text-accent-ink">
          <Lock size={13} className="shrink-0" aria-hidden="true" />
          <span>{copy.attendance.recapPrivateNote}</span>
        </div>

        {!hasActivity ? (
          <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">
            {copy.attendance.recapEmpty}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-bg p-4">
              <div>
                <p className="eyebrow">{copy.attendance.overallRank}</p>
                <p className="mt-1 font-mono text-3xl font-semibold tracking-[-0.04em] text-accent-ink">
                  {formatRankDisplay(globalStats.rank)}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-2xl font-semibold text-text">
                  {globalStats.counted > 0 ? `${Math.round((globalStats.attended / globalStats.counted) * 100)}%` : "—"}
                </p>
                <p className="mt-0.5 text-xs text-text-muted">
                  {globalStats.attended} / {globalStats.counted} {copy.attendance.recapAttended}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-md border border-border bg-bg p-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                  {copy.attendance.recapFullCombos}
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-text">{globalStats.fcCount}</p>
              </div>
              <div className="rounded-md border border-border bg-bg p-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                  {copy.attendance.recapBestStreak}
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-text">
                  {globalStats.bestStreak > 0 ? `${globalStats.bestStreak}x` : "—"}
                </p>
              </div>
              <div className="rounded-md border border-border bg-bg p-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                  {copy.attendance.recapRecovered}
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-status-safe-ink">
                  {stats.recoveredAbsences}
                </p>
              </div>
              <div className="rounded-md border border-border bg-bg p-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                  {copy.attendance.recapRequirementsMet}
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-text">
                  {stats.requiredTotal > 0 ? `${stats.requiredMet}/${stats.requiredTotal}` : "—"}
                </p>
              </div>
            </div>

            {stats.recordedAvg !== null || stats.passedCredits > 0 || stats.bursaActive > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-md border border-border bg-bg p-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                    {copy.attendance.recapRecordedAvg}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-xl font-semibold tabular-nums text-text">
                    <Award size={16} className="text-accent-ink" aria-hidden="true" />
                    {stats.recordedAvg !== null ? stats.recordedAvg.toFixed(2) : "—"}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-bg p-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                    {copy.attendance.recapCreditsEarned}
                  </p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-text">
                    {stats.passedCredits > 0 ? `${stats.passedCredits} ECTS` : "—"}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-bg p-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-text-muted">
                    {copy.attendance.recapBursaSecured}
                  </p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-status-safe-ink">
                    {stats.bursaActive > 0 ? `${stats.bursaSecured}/${stats.bursaActive}` : "—"}
                  </p>
                </div>
              </div>
            ) : null}

            {stats.standout.length > 0 ? (
              <div>
                <p className="eyebrow mb-2 inline-flex items-center gap-1.5">
                  <Sparkles size={12} className="text-accent-ink" aria-hidden="true" />
                  {copy.attendance.recapStandout}
                </p>
                <div className="divide-y divide-border overflow-hidden rounded-md border border-border bg-bg">
                  {stats.standout.map(({ subject, attended, counted, rank }) => (
                    <div key={subject.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subject.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-text">{subject.name}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
                        <span className="text-text-muted">
                          {attended}/{counted}
                        </span>
                        <span className={cn("tag py-0 text-[10px]", RANK_PILL_CLASS[rank])}>
                          {formatRankDisplay(rank)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
