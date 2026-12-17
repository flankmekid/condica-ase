import type {
  ComponentKind,
  ExceptionType,
  RoomRow,
  ScheduleExceptionRow,
  ScheduleSlotRow,
  SemesterBreakRow,
  SemesterRow,
  SubjectComponentRow,
  SubjectRow,
  WeekParity
} from "@/types/db";
import {
  addDays,
  isoDayOfWeek,
  mondayOf,
  normalizeTime,
  parseDateOnly,
  timeToMinutes,
  weekNumberInSemester,
  type DateRange
} from "@/lib/time";

export type OccurrenceSource = "regular" | "moved" | "makeup";

export interface EffectiveOccurrence {
  key: string;
  date: string;
  startTime: string;
  endTime: string;
  componentId: string;
  subjectId: string;
  subjectName: string;
  subjectShortName: string | null;
  subjectColor: string;
  subjectIsPersonal: boolean;
  professorName: string | null;
  componentKind: ComponentKind;
  componentLabel: string | null;
  roomId: string | null;
  roomLabel: string;
  isCancelled: boolean;
  source: OccurrenceSource;
  slotId: string | null;
  exceptionId: string | null;
  exceptionType: ExceptionType | null;
  exceptionReason: string | null;
  exceptionOwnerId: string | null;
  isPersonalException: boolean;
  parity: WeekParity;
}

export interface ResolveOccurrencesArgs {
  startDate: string;
  endDate: string;
  semester: Pick<SemesterRow, "start_date" | "end_date" | "first_week_parity">;
  breaks: SemesterBreakRow[];
  slots: ScheduleSlotRow[];
  exceptions: ScheduleExceptionRow[];
  components: SubjectComponentRow[];
  subjects: SubjectRow[];
  rooms: RoomRow[];
  userId: string;
}

export function weekParityForDate(
  semester: Pick<SemesterRow, "start_date" | "first_week_parity">,
  targetDate: string,
  breaks: ReadonlyArray<DateRange> = []
): WeekParity {
  let weeksElapsed: number;
  if (breaks.length > 0 && mondayOf(targetDate) >= mondayOf(semester.start_date)) {
    weeksElapsed = Math.max(0, weekNumberInSemester(semester.start_date, targetDate, breaks) - 1);
  } else {
    const startMonday = parseDateOnly(mondayOf(semester.start_date)).getTime();
    const targetMonday = parseDateOnly(mondayOf(targetDate)).getTime();
    weeksElapsed = Math.floor((targetMonday - startMonday) / 604800000);
  }
  if (((weeksElapsed % 2) + 2) % 2 === 0) {
    return semester.first_week_parity;
  }
  return semester.first_week_parity === "odd" ? "even" : "odd";
}

export function oppositeParity(parity: WeekParity): WeekParity {
  return parity === "odd" ? "even" : "odd";
}

export function slotMatchesDate(
  slot: Pick<ScheduleSlotRow, "day_of_week" | "parity" | "valid_from" | "valid_until">,
  date: string,
  parity: WeekParity
): boolean {
  if (slot.day_of_week !== isoDayOfWeek(date)) {
    return false;
  }
  if (slot.parity !== "all" && slot.parity !== parity) {
    return false;
  }
  if (slot.valid_from && date < slot.valid_from) {
    return false;
  }
  if (slot.valid_until && date > slot.valid_until) {
    return false;
  }
  return true;
}

function resolveRoom(
  roomsById: Map<string, RoomRow>,
  roomId: string | null,
  fallback: string | null | undefined
): { roomId: string | null; roomLabel: string } {
  const resolvedId = roomId ?? null;
  const code = resolvedId ? roomsById.get(resolvedId)?.code : null;
  return {
    roomId: resolvedId,
    roomLabel: code || fallback || "Room TBD"
  };
}

export function resolveOccurrences(args: ResolveOccurrencesArgs): EffectiveOccurrence[] {
  const { startDate, endDate, semester, breaks, components, subjects, rooms, userId } = args;
  if (startDate > endDate) {
    return [];
  }

  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const subjectsById = new Map(
    subjects
      .filter((subject) => subject.deleted_at === null)
      .filter((subject) => !subject.is_personal || subject.owner_id === userId)
      .map((subject) => [subject.id, subject])
  );
  const componentsById = new Map(
    components
      .filter((component) => component.deleted_at === null)
      .filter((component) => {
        const subject = subjectsById.get(component.subject_id);
        return Boolean(subject);
      })
      .map((component) => [component.id, component])
  );
  const slots = args.slots
    .filter((slot) => slot.deleted_at === null)
    .filter((slot) => componentsById.has(slot.component_id));
  const slotsById = new Map(slots.map((slot) => [slot.id, slot]));
  const exceptions = args.exceptions
    .filter((exception) => exception.deleted_at === null)
    .filter((exception) => componentsById.has(exception.component_id))
    .filter((exception) => exception.owner_id === null || exception.owner_id === userId);

  const grouped = new Map<string, ScheduleExceptionRow[]>();
  for (const exception of exceptions) {
    if (!exception.slot_id) {
      continue;
    }
    const key = `${exception.slot_id}|${exception.target_date}`;
    const list = grouped.get(key);
    if (list) {
      list.push(exception);
    } else {
      grouped.set(key, [exception]);
    }
  }

  function effectiveException(slotId: string, targetDate: string): ScheduleExceptionRow | null {
    const list = grouped.get(`${slotId}|${targetDate}`);
    if (!list) {
      return null;
    }
    const candidates = list.filter((item) => item.exception_type !== "makeup");
    return (
      candidates.find((item) => item.owner_id === userId) ??
      candidates.find((item) => item.owner_id === null) ??
      null
    );
  }

  function buildOccurrence(input: {
    componentId: string;
    date: string;
    startTime: string;
    endTime: string;
    roomId: string | null;
    roomFallback: string | null | undefined;
    slotId: string | null;
    source: OccurrenceSource;
    exception: ScheduleExceptionRow | null;
    isCancelled: boolean;
    key: string;
  }): EffectiveOccurrence | null {
    const component = componentsById.get(input.componentId);
    if (!component) {
      return null;
    }
    const subject = subjectsById.get(component.subject_id);
    if (!subject) {
      return null;
    }
    const room = resolveRoom(roomsById, input.roomId, input.roomFallback);
    return {
      key: input.key,
      date: input.date,
      startTime: normalizeTime(input.startTime),
      endTime: normalizeTime(input.endTime),
      componentId: component.id,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectShortName: subject.short_name,
      subjectColor: subject.color,
      subjectIsPersonal: subject.is_personal,
      professorName: subject.professor_name?.trim() || null,
      componentKind: component.kind,
      componentLabel: component.label,
      roomId: room.roomId,
      roomLabel: room.roomLabel,
      isCancelled: input.isCancelled,
      source: input.source,
      slotId: input.slotId,
      exceptionId: input.exception?.id ?? null,
      exceptionType: input.exception?.exception_type ?? null,
      exceptionReason: input.exception?.reason ?? null,
      exceptionOwnerId: input.exception?.owner_id ?? null,
      isPersonalException: Boolean(input.exception && input.exception.owner_id === userId),
      parity: weekParityForDate(semester, input.date, breaks)
    };
  }

  const occurrences: EffectiveOccurrence[] = [];
  const dateIsBreak = (date: string) => breaks.some((item) => date >= item.start_date && date <= item.end_date);

  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    const parity = weekParityForDate(semester, date, breaks);
    if (dateIsBreak(date)) {
      continue;
    }
    if (date > semester.end_date) {
      continue;
    }
    for (const slot of slots) {
      if (!slotMatchesDate(slot, date, parity)) {
        continue;
      }
      const exception = effectiveException(slot.id, date);
      if (exception?.exception_type === "cancelled") {
        const cancelled = buildOccurrence({
          componentId: slot.component_id,
          date,
          startTime: slot.start_time,
          endTime: slot.end_time,
          roomId: slot.room_id,
          roomFallback: slot.room_label_fallback,
          slotId: slot.id,
          source: "regular",
          exception,
          isCancelled: true,
          key: `slot:${slot.id}:${date}`
        });
        if (cancelled) {
          occurrences.push(cancelled);
        }
        continue;
      }
      if (exception?.exception_type === "moved") {
        if (exception.new_date && exception.new_date !== date) {
          continue;
        }
        const moved = buildOccurrence({
          componentId: slot.component_id,
          date,
          startTime: exception.new_start_time || slot.start_time,
          endTime: exception.new_end_time || slot.end_time,
          roomId: exception.new_room_id ?? slot.room_id,
          roomFallback: exception.new_room_label_fallback ?? slot.room_label_fallback,
          slotId: slot.id,
          source: "moved",
          exception,
          isCancelled: false,
          key: `slot:${slot.id}:${date}`
        });
        if (moved) {
          occurrences.push(moved);
        }
        continue;
      }
      const roomChange = exception?.exception_type === "room_change" ? exception : null;
      const occurrence = buildOccurrence({
        componentId: slot.component_id,
        date,
        startTime: slot.start_time,
        endTime: slot.end_time,
        roomId: roomChange
          ? roomChange.new_room_id ?? (roomChange.new_room_label_fallback ? null : slot.room_id)
          : slot.room_id,
        roomFallback: roomChange ? roomChange.new_room_label_fallback ?? slot.room_label_fallback : slot.room_label_fallback,
        slotId: slot.id,
        source: "regular",
        exception: roomChange,
        isCancelled: false,
        key: `slot:${slot.id}:${date}`
      });
      if (occurrence) {
        occurrences.push(occurrence);
      }
    }
  }

  const movedPairs = new Set<string>();
  for (const exception of exceptions) {
    if (exception.exception_type !== "moved" || !exception.slot_id || !exception.new_date) {
      continue;
    }
    if (exception.new_date >= startDate && exception.new_date <= endDate && exception.new_date !== exception.target_date) {
      movedPairs.add(`${exception.slot_id}|${exception.target_date}`);
    }
  }

  for (const pair of movedPairs) {
    const [slotId, targetDate] = pair.split("|");
    const chosen = effectiveException(slotId, targetDate);
    if (!chosen || chosen.exception_type !== "moved" || !chosen.new_date) {
      continue;
    }
    if (chosen.new_date === targetDate || chosen.new_date < startDate || chosen.new_date > endDate) {
      continue;
    }
    const slot = slotsById.get(slotId);
    if (!slot) {
      continue;
    }
    const moved = buildOccurrence({
      componentId: slot.component_id,
      date: chosen.new_date,
      startTime: chosen.new_start_time || slot.start_time,
      endTime: chosen.new_end_time || slot.end_time,
      roomId: chosen.new_room_id ?? slot.room_id,
      roomFallback: chosen.new_room_label_fallback ?? slot.room_label_fallback,
      slotId: slot.id,
      source: "moved",
      exception: chosen,
      isCancelled: false,
      key: `exception:${chosen.id}:${chosen.new_date}`
    });
    if (moved) {
      occurrences.push(moved);
    }
  }

  for (const exception of exceptions) {
    if (exception.exception_type !== "makeup") {
      continue;
    }
    if (exception.target_date < startDate || exception.target_date > endDate) {
      continue;
    }
    const slot = exception.slot_id ? slotsById.get(exception.slot_id) ?? null : null;
    const startTime = exception.new_start_time || slot?.start_time || "";
    const endTime = exception.new_end_time || slot?.end_time || "";
    if (!startTime || !endTime) {
      continue;
    }
    const makeup = buildOccurrence({
      componentId: exception.component_id,
      date: exception.target_date,
      startTime,
      endTime,
      roomId: exception.new_room_id ?? slot?.room_id ?? null,
      roomFallback: exception.new_room_label_fallback ?? slot?.room_label_fallback,
      slotId: exception.slot_id,
      source: "makeup",
      exception,
      isCancelled: false,
      key: `exception:${exception.id}:${exception.target_date}`
    });
    if (makeup) {
      occurrences.push(makeup);
    }
  }

  return occurrences.sort((left, right) => {
    if (left.date !== right.date) {
      return left.date < right.date ? -1 : 1;
    }
    const timeDifference = timeToMinutes(left.startTime) - timeToMinutes(right.startTime);
    if (timeDifference !== 0) {
      return timeDifference;
    }
    return left.subjectName.localeCompare(right.subjectName, "ro");
  });
}

export function countOccurrencesByComponent(
  occurrences: EffectiveOccurrence[]
): Map<string, EffectiveOccurrence[]> {
  const grouped = new Map<string, EffectiveOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = grouped.get(occurrence.componentId);
    if (list) {
      list.push(occurrence);
    } else {
      grouped.set(occurrence.componentId, [occurrence]);
    }
  }
  return grouped;
}
