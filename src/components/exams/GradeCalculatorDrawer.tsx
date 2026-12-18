"use client";

import { useMemo, useState } from "react";
import { Lock, RotateCcw, Target } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { useI18n } from "@/components/LanguageProvider";
import { useOnline } from "@/components/OfflineProvider";
import { AnimatedNumber } from "@/components/Reveal";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import {
  projectedSubjectGrade,
  subjectCreditWeight,
  summarizeSubjectGrades
} from "@/lib/exams";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ExamRow, SubjectRow } from "@/types/db";
import { subjectBursaSchema } from "@/lib/validation";

function initialSimulations(exams: ExamRow[]): Record<string, number> {
  const values: Record<string, number> = {};
  for (const exam of exams) {
    if (exam.obtained_grade === null) {
      values[exam.id] = 5;
    }
  }
  return values;
}

export function GradeCalculatorDrawer({
  subjects,
  exams,
  userId,
  onClose,
  onChanged
}: {
  subjects: SubjectRow[];
  exams: ExamRow[];
  userId: string;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}) {
  const [simulations, setSimulations] = useState<Record<string, number>>(() => initialSimulations(exams));
  const [busySubjectId, setBusySubjectId] = useState<string | null>(null);
  const { copy, formatExamTag: fmtTag } = useI18n();
  const online = useOnline();
  const { notify } = useToast();

  const rows = useMemo(
    () =>
      subjects.map((subject) => {
        const subjectExams = exams.filter((exam) => exam.subject_id === subject.id);
        const summary = summarizeSubjectGrades(subjectExams);
        const projected = projectedSubjectGrade(subjectExams, simulations);
        return {
          subject,
          exams: subjectExams,
          summary,
          projected,
          credits: subjectCreditWeight(subject)
        };
      }),
    [subjects, exams, simulations]
  );

  const projectedRows = rows.filter((row) => row.projected !== null);
  const totalCredits = projectedRows.reduce((total, row) => total + row.credits, 0);
  const weightedTotal = projectedRows.reduce((total, row) => total + (row.projected ?? 0) * row.credits, 0);
  const projectedAverage = totalCredits > 0 ? weightedTotal / totalCredits : null;

  function updateSimulation(examId: string, value: number) {
    if (!Number.isFinite(value)) {
      return;
    }
    setSimulations((current) => ({
      ...current,
      [examId]: Math.min(10, Math.max(0, Math.round(value * 100) / 100))
    }));
  }

  function resetSimulation() {
    setSimulations(initialSimulations(exams));
  }

  async function handleToggleBursa(subject: SubjectRow) {
    if (!online || busySubjectId) {
      return;
    }
    const parsed = subjectBursaSchema.safeParse({
      bursa_enabled: !subject.bursa_enabled,
      bursa_target: subject.bursa_target
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message ?? "Check the bursă target.", "error");
      return;
    }
    setBusySubjectId(subject.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("user_subject_prefs").upsert(
        {
          user_id: userId,
          subject_id: subject.id,
          bursa_enabled: parsed.data.bursa_enabled,
          bursa_target: parsed.data.bursa_target
        },
        { onConflict: "user_id,subject_id" }
      );
      if (error) {
        throw new Error(error.message);
      }
      notify(`${subject.name}: bursă ${parsed.data.bursa_enabled ? "enabled" : "disabled"}.`);
      await onChanged();
    } catch (toggleError) {
      notify(getErrorMessage(toggleError), "error");
    } finally {
      setBusySubjectId(null);
    }
  }

  async function handleTargetCommit(subject: SubjectRow, value: string): Promise<boolean> {
    const parsed = subjectBursaSchema.safeParse({
      bursa_enabled: subject.bursa_enabled,
      bursa_target: value
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message ?? "Check the bursă target.", "error");
      return false;
    }
    if (parsed.data.bursa_target === Number(subject.bursa_target)) {
      return true;
    }
    if (!online || busySubjectId) {
      return false;
    }
    setBusySubjectId(subject.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("user_subject_prefs").upsert(
        {
          user_id: userId,
          subject_id: subject.id,
          bursa_enabled: subject.bursa_enabled,
          bursa_target: parsed.data.bursa_target
        },
        { onConflict: "user_id,subject_id" }
      );
      if (error) {
        throw new Error(error.message);
      }
      notify(`${subject.name}: bursă target ${parsed.data.bursa_target.toFixed(2)}.`);
      await onChanged();
      return true;
    } catch (targetError) {
      notify(getErrorMessage(targetError), "error");
      return false;
    } finally {
      setBusySubjectId(null);
    }
  }

  return (
    <Drawer open onClose={onClose} eyebrow={copy.calculator.eyebrow} title={copy.calculator.title}>
      <div className="space-y-4">
        <section className="rounded-lg border border-border bg-bg p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
            <div>
              <p className="eyebrow inline-flex items-center gap-1.5">
                <Lock size={11} aria-hidden="true" />
                {copy.calculator.projectedAvg}
              </p>
              <p className="mt-2 font-mono text-4xl font-semibold leading-none tracking-[-0.05em] tabular-nums text-text">
                {projectedAverage === null ? (
                  "—"
                ) : (
                  <AnimatedNumber value={projectedAverage} format={(n) => n.toFixed(2)} duration={0.35} />
                )}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className="tag tone-accent">{copy.calculator.creditWeighted}</span>
              <button
                type="button"
                className={buttonClass("ghost", "sm")}
                onClick={resetSimulation}
              >
                <RotateCcw size={13} aria-hidden="true" />
                {copy.calculator.resetSimulation}
              </button>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-text-muted">
            {copy.calculator.simulationOnlyNote}
          </p>
          <p className="mt-1 text-xs leading-5 text-text-muted">
            {projectedRows.length} of {rows.length} subjects have a projected grade. ECTS credits weight the average;
            subjects without ECTS use 1 credit.
          </p>
        </section>

        {rows.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm leading-6 text-text-muted">
            Add a subject first, then schedule exams to simulate the average.
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const recorded = row.exams.filter((exam) => exam.obtained_grade !== null);
              const ungraded = row.exams.filter((exam) => exam.obtained_grade === null);
              const busy = busySubjectId === row.subject.id;
              const bankedPct = Math.min(100, Math.max(0, (row.summary.bankedPoints / 10) * 100));
              const simulatedPoints = Math.max(0, (row.projected ?? row.summary.bankedPoints) - row.summary.bankedPoints);
              const simulatedPct = Math.min(100 - bankedPct, Math.max(0, (simulatedPoints / 10) * 100));
              return (
                <section key={row.subject.id} className="rounded-lg border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: row.subject.color }}
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-semibold leading-5 text-text">{row.subject.name}</h3>
                      </div>
                      <p className="mt-1 font-mono text-[11px] leading-5 text-text-muted">
                        {row.subject.ects_credits !== null
                          ? `${row.subject.ects_credits} ECTS`
                          : "ECTS unset / 1 credit fallback"}
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-xl font-semibold leading-none tabular-nums text-text">
                      {row.projected === null ? (
                        "—"
                      ) : (
                        <AnimatedNumber value={row.projected} format={(n) => n.toFixed(2)} duration={0.3} />
                      )}
                    </p>
                  </div>

                  {row.projected !== null ? (
                    <div className="mt-3">
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-bg">
                        {bankedPct > 0 ? (
                          <div
                            className="h-full bg-status-safe"
                            style={{ width: `${bankedPct}%` }}
                            title={`${copy.calculator.bankedLabel}: ${row.summary.bankedPoints.toFixed(2)}`}
                          />
                        ) : null}
                        {simulatedPct > 0 ? (
                          <div
                            className="h-full border-l border-bg bg-accent/65"
                            style={{ width: `${simulatedPct}%` }}
                            title={`${copy.calculator.projectedLabel}: +${simulatedPoints.toFixed(2)}`}
                          />
                        ) : null}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-text-muted">
                        <span>
                          {copy.calculator.bankedLabel} {row.summary.bankedPoints.toFixed(2)}
                        </span>
                        {simulatedPoints > 0 ? (
                          <span className="text-accent-ink">
                            + {copy.calculator.projectedLabel} {simulatedPoints.toFixed(2)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <p className="mt-2 font-mono text-[11px] leading-5 text-text-muted">
                    {row.summary.passPrimary}
                    {row.summary.passDetail ? ` · ${row.summary.passDetail}` : ""}
                    {row.summary.totalWeight !== 100 ? ` · ${row.summary.totalWeight}% allocated` : ""}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={row.subject.bursa_enabled}
                      className={cn("chip", row.subject.bursa_enabled ? "tone-accent" : "")}
                      onClick={() => void handleToggleBursa(row.subject)}
                      disabled={!online || busySubjectId !== null}
                    >
                      <Target size={13} aria-hidden="true" />
                      {copy.calculator.bursaWord} {row.subject.bursa_enabled ? copy.calculator.on : copy.calculator.off}
                    </button>
                    <label
                      className={cn(
                        "flex min-h-11 items-center gap-2 transition-opacity duration-150",
                        row.subject.bursa_enabled ? "opacity-100" : "opacity-30"
                      )}
                    >
                      <span className="font-mono text-[10px] uppercase text-text-muted">{copy.calculator.target}</span>
                      <input
                        key={`${row.subject.id}:${row.subject.bursa_target}:${row.subject.bursa_enabled}`}
                        type="number"
                        inputMode="decimal"
                        enterKeyHint="done"
                        min={0}
                        max={10}
                        step={0.01}
                        defaultValue={Number(row.subject.bursa_target).toFixed(2)}
                        className="input w-24 shrink-0 scroll-m-4 sm:w-20 px-2 text-right font-mono tabular-nums"
                        disabled={!online || !row.subject.bursa_enabled || busy}
                        onBlur={(event) => {
                          const input = event.currentTarget;
                          void handleTargetCommit(row.subject, input.value).then((saved) => {
                            if (!saved) {
                              input.value = Number(row.subject.bursa_target).toFixed(2);
                            }
                          });
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.currentTarget.blur();
                          }
                        }}
                        aria-label={`Bursă target for ${row.subject.name}`}
                      />
                    </label>
                  </div>

                  {recorded.length > 0 ? (
                    <div className="mt-3 space-y-1.5">
                      {recorded.map((exam) => (
                        <div
                          key={exam.id}
                          className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap rounded-md border border-border bg-bg px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="tag tone-safe py-0 text-[10px]">{copy.calculator.recordedTag}</span>
                            <span className="font-mono text-[11px] text-text-secondary">{fmtTag(exam)}</span>
                          </div>
                          <span className="font-mono text-sm font-semibold tabular-nums text-text">
                            {Number(exam.obtained_grade).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {row.exams.length === 0 ? (
                    <p className="mt-3 rounded-md border border-dashed border-border px-3 py-2 font-mono text-[11px] leading-4 text-text-muted">
                      {copy.calculator.noExams}
                    </p>
                  ) : ungraded.length === 0 ? (
                    <p className="mt-3 font-mono text-[11px] leading-5 text-status-safe-ink">{copy.calculator.allGraded}</p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {ungraded.map((exam) => {
                        const value = simulations[exam.id] ?? 5;
                        if (exam.weight === null) {
                          return (
                            <div key={exam.id} className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap rounded-md border border-dashed border-border px-3 py-2">
                              <span className="font-mono text-[11px] leading-5 text-text-muted">
                                {fmtTag(exam)}
                              </span>
                              <span className="tag tone-warn">weight missing</span>
                            </div>
                          );
                        }
                        return (
                          <div key={exam.id} className="rounded-md border border-dashed border-accent/45 bg-bg/60 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="tag tone-accent py-0 text-[10px]">{copy.calculator.simulatedTag}</span>
                                <span className="font-mono text-[11px] leading-5 text-text-secondary">
                                  {fmtTag(exam)}
                                </span>
                              </div>
                              <span className="font-mono text-xs font-semibold tabular-nums text-accent-ink">
                                {value.toFixed(2)}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <input
                                type="range"
                                min={0}
                                max={10}
                                step={0.1}
                                value={value}
                                onChange={(event) => updateSimulation(exam.id, Number(event.target.value))}
                                className="h-11 min-w-0 flex-1 cursor-pointer sm:h-2 accent-accent"
                                aria-label={`Simulated grade for ${fmtTag(exam)}`}
                              />
                              <input
                                type="number"
                                inputMode="decimal"
                                enterKeyHint="done"
                                min={0}
                                max={10}
                                step={0.01}
                                value={value}
                                onChange={(event) => updateSimulation(exam.id, Number(event.target.value))}
                                className="input w-24 shrink-0 scroll-m-4 sm:w-20 px-2 text-right font-mono tabular-nums"
                                aria-label={`Simulated grade input for ${fmtTag(exam)}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </Drawer>
  );
}
