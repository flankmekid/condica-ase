import type { SemesterRow } from "@/types/db";

type SemesterWindow = Pick<SemesterRow, "end_date" | "exam_session_start" | "exam_session_end">;

export function isAfterSemester(semester: SemesterWindow, date: string): boolean {
  return date > semester.end_date;
}

export function isInExamSessionWindow(semester: SemesterWindow, date: string): boolean {
  if (!semester.exam_session_start || !semester.exam_session_end) {
    return false;
  }
  return date >= semester.exam_session_start && date <= semester.exam_session_end;
}

export function isExamSessionMode(semester: SemesterWindow, date: string): boolean {
  return isAfterSemester(semester, date) || isInExamSessionWindow(semester, date);
}
