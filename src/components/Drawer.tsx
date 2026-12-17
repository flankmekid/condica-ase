"use client";

import { useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useDialogLifecycle } from "@/components/useDialogLifecycle";

export function Drawer({
  open,
  onClose,
  eyebrow,
  title,
  children
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useDialogLifecycle(open, onClose, panelRef);
  if (!open) {
    return null;
  }
  return (
    <div
      className="fixed inset-0 z-[65] flex justify-end bg-black/70"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="animate-sheet-in flex h-full w-full max-w-md flex-col overflow-hidden border-l border-border bg-surface outline-none"
      >
        <div
          className="flex items-start justify-between gap-4 border-b border-border px-5 py-5"
          style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top))" }}
        >
          <div className="min-w-0">
            {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
            <h2 id={titleId} className="text-xl font-semibold leading-tight tracking-[-0.025em] text-text">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-dialog-close
            className="btn btn-ghost btn-icon -mr-2 -mt-1 shrink-0"
            aria-label="Close drawer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto px-5 py-5"
          style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
