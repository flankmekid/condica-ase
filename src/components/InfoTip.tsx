"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui";

export function InfoTip({
  tip,
  children,
  align = "center",
  className
}: {
  tip: string;
  children: ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();
  const visible = open || hoverOpen;

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const alignClass =
    align === "left"
      ? "left-0"
      : align === "right"
        ? "right-0"
        : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={rootRef}
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setHoverOpen(true)}
      onMouseLeave={() => setHoverOpen(false)}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        aria-expanded={visible}
        aria-describedby={visible ? tipId : undefined}
        className="inline-flex cursor-help items-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface rounded"
      >
        {children}
      </button>
      {visible ? (
        <span
          id={tipId}
          role="tooltip"
          className={cn(
            "absolute top-full z-[60] mt-1.5 w-60 max-w-[80vw] rounded-md border border-border bg-surface px-3 py-2 text-left font-sans text-xs font-normal leading-5 text-text-secondary shadow-lg",
            alignClass
          )}
        >
          {tip}
        </span>
      ) : null}
    </span>
  );
}
