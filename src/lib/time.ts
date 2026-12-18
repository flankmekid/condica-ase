export const BUCHAREST_TZ = "Europe/Bucharest";
export const DAY_MS = 86400000;
export type DateLocale = "ro-RO" | "en-GB";

export function isoToDmy(value: string | null | undefined): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "";
  }
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function dmyToIso(value: string): string | null {
  const clean = value.trim();
  if (!clean) {
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return isValidDateString(clean) ? clean : null;
  }
  const match = clean.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const iso = `${year}-${pad2(month)}-${pad2(day)}`;
  return isValidDateString(iso) ? iso : null;
}

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const partsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUCHAREST_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23"
});

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function getZonedParts(date: Date = new Date()): ZonedParts {
  const values: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }
  const hour = values.hour === 24 ? 0 : values.hour;
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour,
    minute: values.minute,
    second: values.second
  };
}

export function partsToDateString(parts: Pick<ZonedParts, "year" | "month" | "day">): string {
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function todayInBucharest(now: Date = new Date()): string {
  return partsToDateString(getZonedParts(now));
}

export function timeInBucharest(now: Date = new Date()): string {
  const parts = getZonedParts(now);
  return `${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

export function nowPartsInBucharest(now: Date = new Date()): { date: string; time: string; minutes: number } {
  const parts = getZonedParts(now);
  return {
    date: partsToDateString(parts),
    time: `${pad2(parts.hour)}:${pad2(parts.minute)}`,
    minutes: parts.hour * 60 + parts.minute
  };
}

export function normalizeTime(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  return value.slice(0, 5);
}

export function timeToMinutes(value: string): number {
  const [hours, minutes] = normalizeTime(value).split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export function minutesToTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(normalized / 60))}:${pad2(normalized % 60)}`;
}

export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function isValidDateString(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = parseDateOnly(value);
  return !Number.isNaN(date.getTime()) && toDateString(date) === value;
}

export function toDateString(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function addDays(value: string, amount: number): string {
  const date = parseDateOnly(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDateString(date);
}

export function diffCalendarDays(later: string, earlier: string): number {
  return Math.round((parseDateOnly(later).getTime() - parseDateOnly(earlier).getTime()) / DAY_MS);
}

export function isoDayOfWeek(value: string): number {
  const day = parseDateOnly(value).getUTCDay();
  return day === 0 ? 7 : day;
}

export function mondayOf(value: string): string {
  return addDays(value, 1 - isoDayOfWeek(value));
}

export function weekDatesFrom(value: string): string[] {
  const monday = mondayOf(value);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Preserve an in-range day; otherwise show today, or Monday in other weeks. */
export function resolveWeekSelection(today: string, weekOffset: number, selectedDay: string | null) {
  if (!today) return { weekStart: "", weekEnd: "", activeSelectedDay: "" };
  const weekStart = addDays(mondayOf(today), weekOffset * 7);
  const weekEnd = addDays(weekStart, 6);
  const activeSelectedDay = selectedDay && selectedDay >= weekStart && selectedDay <= weekEnd
    ? selectedDay
    : today >= weekStart && today <= weekEnd
      ? today
      : weekStart;
  return { weekStart, weekEnd, activeSelectedDay };
}

export function isDateInRange(value: string, start: string, end: string): boolean {
  return value >= start && value <= end;
}

export type DateRange = {
  start_date: string;
  end_date: string;
};

export function isDateInBreaks(value: string, breaks: ReadonlyArray<DateRange>): boolean {
  return breaks.some((item) => value >= item.start_date && value <= item.end_date);
}

/**
 * Returns the covering break if every weekday (Mon–Fri) of the week containing `value`
 * falls inside `breaks`. Single/two-day public holidays do not pause the week counter.
 */
export function vacationBreakForWeek<T extends DateRange>(
  value: string,
  breaks: ReadonlyArray<T>
): T | null {
  if (breaks.length === 0) {
    return null;
  }
  const monday = mondayOf(value);
  for (let offset = 0; offset < 5; offset += 1) {
    const day = addDays(monday, offset);
    if (!isDateInBreaks(day, breaks)) {
      return null;
    }
  }
  return breaks.find((item) => monday >= item.start_date && monday <= item.end_date) ?? breaks[0] ?? null;
}

export function isVacationWeek(value: string, breaks: ReadonlyArray<DateRange>): boolean {
  return vacationBreakForWeek(value, breaks) !== null;
}

export function weekNumberInSemester(
  semesterStart: string,
  value: string,
  breaks: ReadonlyArray<DateRange> = []
): number {
  const startMonday = mondayOf(semesterStart);
  const targetMonday = mondayOf(value);
  const rawWeeks = Math.floor(diffCalendarDays(targetMonday, startMonday) / 7);
  if (rawWeeks < 0 || breaks.length === 0) {
    return rawWeeks + 1;
  }
  let teachingWeeks = 0;
  for (let step = 0; step <= rawWeeks; step += 1) {
    const weekMonday = addDays(startMonday, step * 7);
    if (!isVacationWeek(weekMonday, breaks)) {
      teachingWeeks += 1;
    }
  }
  return teachingWeeks;
}

function capitalize(value: string): string {
  if (!value) {
    return value;
  }
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function dateFormatter(options: Intl.DateTimeFormatOptions, locale: DateLocale = "ro-RO"): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
}

export function formatDateLong(value: string, locale: DateLocale = "ro-RO"): string {
  return capitalize(
    dateFormatter({ weekday: "long", day: "numeric", month: "long", year: "numeric" }, locale).format(parseDateOnly(value))
  );
}

export function formatDateMedium(value: string, locale: DateLocale = "ro-RO"): string {
  return dateFormatter({ weekday: "short", day: "numeric", month: "short", year: "numeric" }, locale).format(parseDateOnly(value));
}

export function formatDateShort(value: string, locale: DateLocale = "ro-RO"): string {
  return dateFormatter({ day: "numeric", month: "short" }, locale).format(parseDateOnly(value));
}

export function formatWeekdayShort(value: string, locale: DateLocale = "ro-RO"): string {
  return dateFormatter({ weekday: "short" }, locale).format(parseDateOnly(value)).replace(".", "");
}

export function formatWeekdayLong(value: string, locale: DateLocale = "ro-RO"): string {
  return capitalize(dateFormatter({ weekday: "long" }, locale).format(parseDateOnly(value)));
}

export function formatWeekRange(start: string, end: string, locale: DateLocale = "ro-RO"): string {
  const startDate = parseDateOnly(start);
  const endDate = parseDateOnly(end);
  const sameMonth = startDate.getUTCMonth() === endDate.getUTCMonth();
  const sameYear = startDate.getUTCFullYear() === endDate.getUTCFullYear();
  if (sameMonth && sameYear) {
    const monthYear = dateFormatter({ month: "long", year: "numeric" }, locale).format(startDate);
    return `${startDate.getUTCDate()}–${endDate.getUTCDate()} ${monthYear}`;
  }
  return `${formatDateShort(start, locale)} – ${formatDateShort(end, locale)} ${endDate.getUTCFullYear()}`;
}

export function formatMonthYear(value: string, locale: DateLocale = "ro-RO"): string {
  return capitalize(dateFormatter({ month: "long", year: "numeric" }, locale).format(parseDateOnly(value)));
}

export function formatTimestamp(value: string, now: Date = new Date(), locale: DateLocale = "ro-RO"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const options: Intl.DateTimeFormatOptions = {
    timeZone: BUCHAREST_TZ,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  };
  if (getZonedParts(date).year !== getZonedParts(now).year) {
    options.year = "numeric";
  }
  return new Intl.DateTimeFormat(locale, options).format(date);
}

export function formatTimestampLong(value: string, locale: DateLocale = "ro-RO"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone: BUCHAREST_TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

export function bucharestDateTimeParts(value: string): { date: string; time: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: "", time: "" };
  }
  const parts = getZonedParts(date);
  return {
    date: partsToDateString(parts),
    time: `${pad2(parts.hour)}:${pad2(parts.minute)}`
  };
}

export function formatExamTimestamp(value: string, locale: DateLocale = "ro-RO"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone: BUCHAREST_TZ,
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

export function formatExamTime(value: string, locale: DateLocale = "ro-RO"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone: BUCHAREST_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

export function toBucharestDateTimeInput(value: string | null): string {
  if (!value) {
    return "";
  }
  const parts = bucharestDateTimeParts(value);
  if (!parts.date) {
    return "";
  }
  return `${parts.date}T${parts.time}`;
}

export function localBucharestToUtc(value: string): Date {
  const [datePart, timePart = "00:00"] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = normalizeTime(timePart).split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let index = 0; index < 4; index += 1) {
    const parts = getZonedParts(new Date(guess));
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const difference = target - asUtc;
    if (difference === 0) {
      break;
    }
    guess += difference;
  }
  return new Date(guess);
}

export function bucharestDateAndTimeToIso(date: string, time: string): string {
  return localBucharestToUtc(`${date}T${normalizeTime(time) || "00:00"}`).toISOString();
}

export function toZonedIsoString(date: Date = new Date()): string {
  const parts = getZonedParts(date);
  const datePart = partsToDateString(parts);
  const timePart = `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
  const zonedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const roundedUtc = date.getTime() - date.getMilliseconds();
  const offsetMinutes = Math.round((zonedAsUtc - roundedUtc) / 60000);
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  return `${datePart}T${timePart}${sign}${pad2(Math.floor(absolute / 60))}:${pad2(absolute % 60)}`;
}

export function daysUntil(targetDate: string, fromDate: string): number {
  return diffCalendarDays(targetDate, fromDate);
}

export function relativeDayLabel(targetDate: string, fromDate: string): string {
  const difference = diffCalendarDays(targetDate, fromDate);
  if (difference === 0) {
    return "today";
  }
  if (difference === 1) {
    return "tomorrow";
  }
  if (difference === -1) {
    return "yesterday";
  }
  if (difference > 0) {
    return `in ${difference} days`;
  }
  return `${Math.abs(difference)} days ago`;
}
