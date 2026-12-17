"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  const [openUp, setOpenUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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
    if (!open) {
      return;
    }
    function handleOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function toggleCalendar() {
    if (disabled) {
      return;
    }
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 320 && rect.top > 320);
    }
    setOpen((current) => !current);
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

      {open ? (
        <div
          className={cn(
            "absolute left-0 z-[80] w-[280px] rounded-lg border border-border bg-surface p-3 shadow-lg",
            openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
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
        </div>
      ) : null}
    </div>
  );
}
