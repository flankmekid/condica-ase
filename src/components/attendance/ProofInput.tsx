"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/components/LanguageProvider";

export function ProofInput({ file, onChange, disabled }: {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled: boolean;
}) {
  const { mode } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!file && inputRef.current) inputRef.current.value = "";
  }, [file]);
  const ro = mode === "ro";
  return (
    <div className="min-w-0">
      <label className="block">
        <span className="label">{ro ? "Dovadă foto" : "Photo proof"}</span>
        <input
          type="file"
          accept="image/*"
          className="block min-h-11 w-full min-w-0 cursor-pointer rounded-md border border-border bg-bg p-2 text-sm text-text-secondary file:mr-2 file:rounded file:border-0 file:bg-surface-hover file:px-2 file:py-1.5 file:text-xs file:text-text-secondary"
          onChange={event => {
            const selected = event.currentTarget.files?.[0];
            if (selected) onChange(selected);
          }}
          ref={inputRef}
          disabled={disabled}
        />
      </label>
      {file ? (
        <div className="flex items-center justify-between gap-2">
          <span className="hint min-w-0 [overflow-wrap:anywhere]">{file.name}</span>
          <button type="button" className="btn btn-ghost btn-sm shrink-0" disabled={disabled} onClick={() => onChange(null)}>
            {ro ? "Deselectează" : "Clear selection"}
          </button>
        </div>
      ) : (
        <p className="hint">
          {ro ? "Opțional. Imaginea este redimensionată, convertită în WebP și păstrată privat." : "Optional. Resized to WebP before upload and stored privately."}
        </p>
      )}
    </div>
  );
}
