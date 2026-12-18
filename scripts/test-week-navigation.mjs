import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatDateShort,
  resolveWeekSelection,
  vacationBreakForWeek,
  weekDatesFrom,
  weekNumberInSemester
} from "../src/lib/time.ts";

const today = "2026-12-18";

test("the current week defaults to today and preserves an explicitly selected day", () => {
  assert.deepEqual(resolveWeekSelection(today, 0, null), {
    weekStart: "2026-12-14",
    weekEnd: "2026-12-20",
    activeSelectedDay: today
  });
  assert.equal(resolveWeekSelection(today, 0, "2026-12-20").activeSelectedDay, "2026-12-20");
});

test("moving between weeks selects Monday and returning to this week selects today", () => {
  assert.equal(resolveWeekSelection(today, -1, null).activeSelectedDay, "2026-12-07");
  assert.equal(resolveWeekSelection(today, 1, null).activeSelectedDay, "2026-12-21");
  assert.equal(resolveWeekSelection(today, 1, "2026-12-20").activeSelectedDay, "2026-12-21");
  assert.equal(resolveWeekSelection(today, 1, "2026-12-27").activeSelectedDay, "2026-12-27");
  assert.equal(resolveWeekSelection(today, 0, null).activeSelectedDay, today);
});

test("the seven-day sequence handles month and year boundaries", () => {
  const { weekStart, weekEnd } = resolveWeekSelection(today, 2, null);
  assert.equal(weekStart, "2026-12-28");
  assert.equal(weekEnd, "2027-01-03");
  assert.deepEqual(weekDatesFrom(weekStart), [
    "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
    "2027-01-01", "2027-01-02", "2027-01-03"
  ]);
  assert.ok(formatDateShort(weekEnd, "ro-RO").length > 0);
  assert.ok(formatDateShort(weekEnd, "en-GB").length > 0);
});

test("vacations pause the academic week count without preventing calendar navigation", () => {
  const semesterStart = "2026-09-28";
  const breaks = [{ start_date: "2026-12-21", end_date: "2027-01-03" }];
  const current = resolveWeekSelection(today, 0, null);
  const vacation = resolveWeekSelection(today, 1, null);
  const afterVacation = resolveWeekSelection(today, 3, null);
  assert.equal(weekNumberInSemester(semesterStart, current.weekStart, breaks), 12);
  assert.ok(vacationBreakForWeek(vacation.weekStart, breaks));
  assert.equal(weekNumberInSemester(semesterStart, vacation.weekStart, breaks), 12);
  assert.equal(weekNumberInSemester(semesterStart, afterVacation.weekStart, breaks), 13);
});

test("navigation does not clamp semester boundaries, and missing today is safe", () => {
  assert.equal(resolveWeekSelection(today, -12, null).weekStart, "2026-09-21");
  assert.equal(resolveWeekSelection(today, 6, null).weekStart, "2027-01-25");
  assert.deepEqual(resolveWeekSelection("", 0, null), {
    weekStart: "", weekEnd: "", activeSelectedDay: ""
  });
});
