"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { cn } from "@/components/ui";
import {
  dmyToIso,
  formatMonthYear,
  isoToDmy,
  isValidDateString,
  pad2,
  todayInBucharest
} from "@/lib/time";

const POPOVER_WIDTH = 280;
const POPOVER_ESTIMATED_HEIGHT = 340;
const VIEWPORT_MARGIN = 12;
const POPOVER_GAP = 6;

type PopoverPosition = {
  top: number;
  left: number;
  width: number;
};

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function isClippedByScrollParent(anchor: HTMLElement, rect: DOMRect): boolean {
  let parent = anchor.parentElement;
  while (parent && parent !== document.body) {
    const style = window.getComputedStyle(parent);
    if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
      const parentRect = parent.getBoundingClientRect();
      if (rect.bottom <= parentRect.top || rect.top >= parentRect.bottom) {
        return true;
      }
    }
    parent = parent.parentElement;
  }
  return false;
}

function computePopoverPosition(
  anchor: HTMLElement,
  popoverHeight: number
): PopoverPosition | null {
  const rect = anchor.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  if (
    rect.bottom < 0 ||
    rect.top > viewportHeight ||
    rect.right < 0 ||
    rect.left > viewportWidth ||
    isClippedByScrollParent(anchor, rect)
  ) {
    return null;
  }

  const width = Math.min(POPOVER_WIDTH, Math.max(220, viewportWidth - VIEWPORT_MARGIN * 2));

  // Prefer keeping the popover horizontally aligned within its dialog when one exists
  const dialog = anchor.closest<HTMLElement>('[role="dialog"]');
  const dialogRect = dialog?.getBoundingClientRect() ?? null;
  const preferredLeftLimit = dialogRect
    ? Math.max(VIEWPORT_MARGIN, dialogRect.left + VIEWPORT_MARGIN)
    : VIEWPORT_MARGIN;
  const preferredRightLimit = dialogRect
    ? Math.min(viewportWidth - VIEWPORT_MARGIN, dialogRect.right - VIEWPORT_MARGIN)
    : viewportWidth - VIEWPORT_MARGIN;

  let left = rect.left;
  if (left + width > preferredRightLimit) {
    const rightAligned = rect.right - width;
    if (rightAligned >= preferredLeftLimit) {
      left = rightAligned;
    } else {
      left = preferredRightLimit - width;
    }
  }

  const maxLeft = Math.max(VIEWPORT_MARGIN, viewportWidth - VIEWPORT_MARGIN - width);
  left = Math.min(Math.max(left, VIEWPORT_MARGIN), maxLeft);

  const spaceBelow = viewportHeight - rect.bottom - VIEWPORT_MARGIN - POPOVER_GAP;
  const spaceAbove = rect.top - VIEWPORT_MARGIN - POPOVER_GAP;

  let top: number;
  if (spaceBelow >= popoverHeight || spaceBelow >= spaceAbove) {
    top = rect.bottom + POPOVER_GAP;
  } else {
    top = rect.top - POPOVER_GAP - popoverHeight;
  }

  const maxTop = Math.max(VIEWPORT_MARGIN, viewportHeight - VIEWPORT_MARGIN - popoverHeight);
  top = Math.min(Math.max(top, VIEWPORT_MARGIN), maxTop);

  return { top, left, width };
}

function autoFormatDmy(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function buildMonthGrid(year: number, monthIndex: number): Array<{ iso: string; day: number; inMonth: boolean }> {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const jsWeekday = firstOfMonth.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = jsWeekday === 0 ? 6 : jsWeekday - 1;
  const start = new Date(Date.UTC(year, monthIndex, 1 - mondayOffset));
  const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(start.getTime() + i * 86400000);
    const iso = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    cells.push({
      iso,
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === monthIndex
    });
  }
  return cells;
}

export function DateInput({
  id,
  value,
  onChange,
  disabled = false,
  required = false,
  className,
  "data-autofocus": dataAutofocus
}: {
  id?: string;
  value: string;
  onChange: (nextIso: string) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  "data-autofocus"?: boolean;
}) {
  const { locale, copy } = useI18n();
  const [text, setText] = useState(() => isoToDmy(value));
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const todayIso = useMemo(() => todayInBucharest(), []);
  const anchorIso = isValidDateString(value) ? value : todayIso;
  const [viewYear, setViewYear] = useState(() => Number(anchorIso.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(anchorIso.slice(5, 7)) - 1);

  useEffect(() => {
    setText(isoToDmy(value));
    if (isValidDateString(value)) {
      setViewYear(Number(value.slice(0, 4)));
      setViewMonth(Number(value.slice(5, 7)) - 1);
    }
  }, [value]);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  const updatePosition = useCallback(() => {
    if (!rootRef.current) {
      return;
    }
    const measuredHeight = popoverRef.current?.offsetHeight || POPOVER_ESTIMATED_HEIGHT;
    const next = computePopoverPosition(rootRef.current, measuredHeight);
    if (!next) {
      setOpen(false);
      return;
    }
    setPosition((prev) =>
      prev && prev.top === next.top && prev.left === next.left && prev.width === next.width ? prev : next
    );
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!open) {
      return;
    }
    updatePosition();
  }, [open, viewYear, viewMonth, value, updatePosition]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    }
    function handleScroll(event: Event) {
      if (popoverRef.current && event.target instanceof Node && popoverRef.current.contains(event.target)) {
        return;
      }
      updatePosition();
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open, updatePosition]);

  function toggleCalendar() {
    if (disabled) {
      return;
    }
    if (!open) {
      if (rootRef.current) {
        const next = computePopoverPosition(rootRef.current, POPOVER_ESTIMATED_HEIGHT);
        if (next) {
          setPosition(next);
        }
      }
      setOpen(true);
    } else {
      setOpen(false);
    }
  }

  function handleTextChange(raw: string) {
    if (!raw.trim()) {
      setText("");
      onChange("");
      return;
    }
    // Allow pasting ISO YYYY-MM-DD directly
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      const iso = dmyToIso(raw.trim());
      if (iso) {
        setText(isoToDmy(iso));
        onChange(iso);
        return;
      }
    }
    const formatted = autoFormatDmy(raw);
    setText(formatted);
    if (formatted.length === 10) {
      const parsed = dmyToIso(formatted);
      if (parsed) {
        onChange(parsed);
      }
    }
  }

  function handleBlur() {
    if (!text.trim()) {
      onChange("");
      return;
    }
    const parsed = dmyToIso(text);
    if (parsed) {
      setText(isoToDmy(parsed));
      onChange(parsed);
    } else {
      setText(isoToDmy(value));
    }
  }

  function stepMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

  function pickDate(iso: string) {
    onChange(iso);
    setText(isoToDmy(iso));
    setOpen(false);
  }

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const monthLabel = formatMonthYear(`${viewYear}-${pad2(viewMonth + 1)}-01`, locale);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className="input pr-10 font-mono tabular-nums"
          placeholder={copy.datePicker.placeholder}
          value={text}
          onChange={(event) => handleTextChange(event.target.value)}
          onBlur={handleBlur}
          disabled={disabled}
          required={required}
          data-autofocus={dataAutofocus ? true : undefined}
        />
        <button
          type="button"
          onClick={toggleCalendar}
          disabled={disabled}
          aria-label={copy.datePicker.openCalendar}
          aria-expanded={open}
          className="absolute right-1 flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CalendarDays size={16} aria-hidden="true" />
        </button>
      </div>

      {open && position && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              style={{
                top: position.top,
                left: position.left,
                width: position.width
              }}
              className="fixed z-[80] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-lg border border-border bg-surface p-3 shadow-2xl"
              role="dialog"
              aria-label={monthLabel}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-bg text-text-secondary hover:bg-surface-hover hover:text-text"
                  aria-label={copy.datePicker.prevMonth}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                </button>
                <span className="font-mono text-xs font-semibold text-text">{monthLabel}</span>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-bg text-text-secondary hover:bg-surface-hover hover:text-text"
                  aria-label={copy.datePicker.nextMonth}
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 gap-1 text-center font-mono text-[10px] text-text-muted">
                {copy.datePicker.weekdaysShort.map((day, idx) => (
                  <span key={`${day}-${idx}`} className="py-1">
                    {day}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {cells.map((cell) => {
                  const isSelected = cell.iso === value;
                  const isToday = cell.iso === todayIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => pickDate(cell.iso)}
                      className={cn(
                        "flex h-8 w-full items-center justify-center rounded-md font-mono text-xs tabular-nums transition-colors",
                        isSelected
                          ? "bg-accent font-semibold text-white"
                          : isToday
                            ? "border border-accent text-accent-ink hover:bg-surface-hover"
                            : cell.inMonth
                              ? "text-text hover:bg-surface-hover"
                              : "text-text-muted opacity-45 hover:bg-surface-hover"
                      )}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2">
                <button
                  type="button"
                  className="rounded px-2 py-1 font-mono text-[11px] font-medium text-accent-ink hover:bg-surface-hover"
                  onClick={() => pickDate(todayIso)}
                >
                  {copy.datePicker.today}
                </button>
                {!required && value ? (
                  <button
                    type="button"
                    className="rounded px-2 py-1 font-mono text-[11px] text-text-muted hover:bg-surface-hover hover:text-text"
                    onClick={() => {
                      onChange("");
                      setText("");
                      setOpen(false);
                    }}
                  >
                    {copy.datePicker.clear}
                  </button>
                ) : null}
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
