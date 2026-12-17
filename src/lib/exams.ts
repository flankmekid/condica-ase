import type { ExamRow, ExamType, SubjectRow } from "@/types/db";

export const EXAM_TYPES: ExamType[] = ["partial", "sesiune", "verificare", "activitate"];

export const EXAM_TYPE_LABEL: Record<ExamType, string> = {
  partial: "Parțial",
  sesiune: "Sesiune",
  verificare: "Verificare",
  activitate: "Activitate"
};

export const EXAM_TYPE_TAG: Record<ExamType, string> = {
  partial: "PARȚIAL",
  sesiune: "SESIUNE",
  verificare: "VERIFICARE",
  activitate: "ACTIVITATE"
};

export type GradeTone = "safe" | "min" | "avg" | "need" | "danger" | "graded" | "warning";

export interface SubjectGradeSummary {
  hasExams: boolean;
  totalWeight: number;
  remainingWeight: number;
  remainingCount: number;
  missingWeightCount: number;
  ungradedCount: number;
  bankedPoints: number;
  needed: number | null;
  requiredGrade: number | null;
  minGrade: number | null;
  maxPossible: number;
  finalized: boolean;
  passPrimary: string;
  passDetail: string | null;
  passTone: GradeTone;
}

export interface BursaProjection {
  possible: boolean;
  secured: boolean;
  complete: boolean;
  target: number;
  needed: number | null;
  maxPossible: number;
  message: string;
}

export function formatExamTag(exam: Pick<ExamRow, "exam_type" | "weight">): string {
  return exam.weight === null
    ? EXAM_TYPE_TAG[exam.exam_type]
    : `${EXAM_TYPE_TAG[exam.exam_type]} · ${exam.weight}%`;
}

export function formatGrade(value: number): string {
  return value.toFixed(2);
}

export function formatCompactGrade(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const fixed = rounded.toFixed(2);
  return fixed.endsWith("0") ? fixed.slice(0, -1) : fixed;
}

export function summarizeSubjectGrades(exams: ExamRow[]): SubjectGradeSummary {
  const totalWeight = exams.reduce((total, exam) => total + (exam.weight ?? 0), 0);
  const bankedPoints = exams.reduce((total, exam) => {
    if (exam.weight === null || exam.obtained_grade === null) {
      return total;
    }
    return total + (exam.obtained_grade * exam.weight) / 100;
  }, 0);
  const ungraded = exams.filter((exam) => exam.obtained_grade === null);
  const remaining = ungraded.filter((exam): exam is ExamRow & { weight: number } => exam.weight !== null);
  const remainingWeight = remaining.reduce((total, exam) => total + exam.weight, 0);
  const remainingCount = remaining.length;
  const missingWeightCount = exams.filter((exam) => exam.weight === null).length;
  const minGrade = remaining.reduce<number | null>((current, exam) => {
    if (exam.min_grade === null || exam.min_grade <= 0) {
      return current;
    }
    return current === null ? exam.min_grade : Math.max(current, exam.min_grade);
  }, null);
  const needed = remainingWeight > 0 ? (5 - bankedPoints) / (remainingWeight / 100) : null;
  const requiredGrade = needed === null ? null : Math.max(needed, minGrade ?? 0);
  const maxPossible = bankedPoints + remainingWeight / 10;
  const finalized = exams.length > 0 && ungraded.length === 0;
  const hasExams = exams.length > 0;

  let passPrimary = "weight missing";
  let passDetail: string | null = null;
  let passTone: GradeTone = "warning";

  if (!hasExams) {
    passPrimary = "no exams";
    passTone = "warning";
  } else if (totalWeight <= 0) {
    passPrimary = "weight missing";
    passDetail = ungraded.length === 0 ? "weights needed" : null;
    passTone = "warning";
  } else if (remainingWeight <= 0) {
    if (ungraded.length > 0) {
      passPrimary = "weight missing";
      passDetail = bankedPoints > 0 ? `obtained ${formatGrade(bankedPoints)}` : null;
      passTone = "warning";
    } else {
      passPrimary = `obtained ${formatGrade(bankedPoints)}`;
      passTone = "graded";
    }
  } else if (needed !== null) {
    const averageDetail =
      remainingCount > 1
        ? `avg ${formatGrade(Math.max(needed, 0))} across ${remainingCount} remaining`
        : null;

    if (needed > 10 + 1e-9) {
      passPrimary = `restanță (max ${formatGrade(maxPossible)})`;
      passTone = "danger";
      passDetail = remainingCount > 1 ? `avg ${formatGrade(needed)} across ${remainingCount} remaining` : null;
    } else if (needed <= 0 && minGrade === null) {
      passPrimary = "passed (safe)";
      passTone = "safe";
      passDetail = averageDetail;
    } else if (minGrade !== null && minGrade > needed + 1e-9) {
      passPrimary = `need ${formatGrade(requiredGrade ?? minGrade)} (min. req)`;
      passTone = "min";
      passDetail = averageDetail;
    } else if (remainingCount > 1) {
      passPrimary = `avg ${formatGrade(Math.max(needed, 0))} across ${remainingCount} remaining`;
      passTone = "avg";
      passDetail = null;
    } else {
      passPrimary = `need ${formatGrade(Math.max(requiredGrade ?? needed, 0))} to pass`;
      passTone = "need";
    }
  }

  return {
    hasExams,
    totalWeight,
    remainingWeight,
    remainingCount,
    missingWeightCount,
    ungradedCount: ungraded.length,
    bankedPoints,
    needed,
    requiredGrade,
    minGrade,
    maxPossible,
    finalized,
    passPrimary,
    passDetail,
    passTone
  };
}

export function summarizeBursaTarget(summary: SubjectGradeSummary, target: number): BursaProjection {
  const epsilon = 1e-9;
  const targetLabel = formatCompactGrade(target);
  const complete = summary.totalWeight === 100 && summary.missingWeightCount === 0;

  if (!complete) {
    return {
      possible: false,
      secured: false,
      complete,
      target,
      needed: null,
      maxPossible: summary.maxPossible,
      message: `target ${targetLabel} needs complete weights`
    };
  }

  if (summary.bankedPoints >= target - epsilon) {
    return {
      possible: true,
      secured: true,
      complete,
      target,
      needed: 0,
      maxPossible: summary.maxPossible,
      message: `secured for ${targetLabel}`
    };
  }

  if (summary.remainingWeight <= 0) {
    return {
      possible: false,
      secured: false,
      complete,
      target,
      needed: null,
      maxPossible: summary.maxPossible,
      message: `impossible for ${targetLabel} (max ${formatCompactGrade(summary.maxPossible)})`
    };
  }

  const needed = (target - summary.bankedPoints) / (summary.remainingWeight / 100);

  if (needed > 10 + epsilon) {
    return {
      possible: false,
      secured: false,
      complete,
      target,
      needed,
      maxPossible: summary.maxPossible,
      message: `impossible for ${targetLabel} (max ${formatCompactGrade(summary.maxPossible)})`
    };
  }

  if (needed <= 0) {
    return {
      possible: true,
      secured: true,
      complete,
      target,
      needed: 0,
      maxPossible: summary.maxPossible,
      message: `secured for ${targetLabel}`
    };
  }

  return {
    possible: true,
    secured: false,
    complete,
    target,
    needed,
    maxPossible: summary.maxPossible,
    message: `need ${formatGrade(needed)} for ${targetLabel}`
  };
}

export function projectedSubjectGrade(
  exams: ExamRow[],
  simulations: Record<string, number>
): number | null {
  let points = 0;
  let weighted = false;
  for (const exam of exams) {
    if (exam.weight === null) {
      continue;
    }
    const grade = exam.obtained_grade ?? simulations[exam.id];
    if (grade === undefined) {
      return null;
    }
    weighted = true;
    points += (grade * exam.weight) / 100;
  }
  return weighted ? points : null;
}

export function subjectCreditWeight(subject: Pick<SubjectRow, "ects_credits">): number {
  return subject.ects_credits !== null ? subject.ects_credits : 1;
}
