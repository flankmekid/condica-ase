"use client";

import { createContext, useContext, type ReactNode } from "react";

const OverlayCloseContext = createContext<(() => void) | null>(null);

export const OverlayCloseProvider = OverlayCloseContext.Provider;

export function useOverlayClose(fallback?: () => void): () => void {
  const ctxClose = useContext(OverlayCloseContext);
  return ctxClose ?? fallback ?? (() => undefined);
}

export function OverlayCancelButton({
  className,
  disabled,
  children
}: {
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const close = useOverlayClose();
  return (
    <button type="button" className={className} onClick={close} disabled={disabled}>
      {children}
    </button>
  );
}
