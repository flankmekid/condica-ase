"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useMotion } from "@/components/MotionProvider";
import { cn } from "@/components/ui";
import { Flip, gsap, MOTION } from "@/lib/motion";

type ToastTone = "success" | "error" | "info";

type ToastAction = {
  label: string;
  onClick: () => void | Promise<void>;
};

type ToastItem = {
  id: string;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
};

type ToastContextValue = {
  notify: (message: string, tone?: ToastTone, action?: ToastAction) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const toneClass: Record<ToastTone, string> = {
  success: "tone-safe",
  error: "tone-danger",
  info: "tone-accent"
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const { reducedMotion } = useMotion();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const stackRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const enteringIdsRef = useRef<Set<string>>(new Set());
  const exitingIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, number>>(new Map());
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const captureFlipState = useCallback(() => {
    if (reducedRef.current || !stackRef.current) {
      flipStateRef.current = null;
      return;
    }
    const items = stackRef.current.querySelectorAll<HTMLElement>("[data-toast-item]");
    if (items.length > 0) {
      flipStateRef.current = Flip.getState(items);
    } else {
      flipStateRef.current = null;
    }
  }, []);

  const removeNow = useCallback(
    (id: string) => {
      const timer = timersRef.current.get(id);
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timersRef.current.delete(id);
      }
      exitingIdsRef.current.delete(id);
      enteringIdsRef.current.delete(id);
      captureFlipState();
      setToasts((current) => current.filter((toast) => toast.id !== id));
    },
    [captureFlipState]
  );

  const dismiss = useCallback(
    (id: string) => {
      if (exitingIdsRef.current.has(id)) {
        return;
      }
      const timer = timersRef.current.get(id);
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timersRef.current.delete(id);
      }
      const el = stackRef.current?.querySelector<HTMLElement>(`[data-toast-id="${id}"]`);
      if (!el || reducedRef.current) {
        removeNow(id);
        return;
      }
      exitingIdsRef.current.add(id);
      const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
      gsap.killTweensOf(el);
      gsap.to(el, {
        opacity: 0,
        x: isDesktop ? 20 : 0,
        y: isDesktop ? 0 : 10,
        scale: 0.97,
        duration: 0.18,
        ease: MOTION.ease.exit,
        onComplete: () => removeNow(id)
      });
    },
    [removeNow]
  );

  const notify = useCallback(
    (message: string, tone: ToastTone = "success", action?: ToastAction) => {
      counter.current += 1;
      const id = `${Date.now()}-${counter.current}`;
      enteringIdsRef.current.add(id);
      captureFlipState();
      setToasts((current) => [...current.slice(-3), { id, message, tone, action }]);
      const timer = window.setTimeout(() => dismiss(id), action ? 6500 : 4800);
      timersRef.current.set(id, timer);
    },
    [captureFlipState, dismiss]
  );

  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!stack) {
      return;
    }
    const previousState = flipStateRef.current;
    flipStateRef.current = null;

    if (!reducedMotion && previousState) {
      Flip.from(previousState, {
        duration: MOTION.duration.ui,
        ease: MOTION.ease.ui,
        targets: stack.querySelectorAll<HTMLElement>("[data-toast-item]"),
        prune: true
      });
    }

    if (enteringIdsRef.current.size > 0) {
      const entering = Array.from(enteringIdsRef.current);
      enteringIdsRef.current.clear();
      if (!reducedMotion) {
        for (const id of entering) {
          const el = stack.querySelector<HTMLElement>(`[data-toast-id="${id}"]`);
          if (el) {
            gsap.fromTo(
              el,
              { opacity: 0, y: 14, scale: 0.97 },
              {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: MOTION.duration.ui,
                ease: MOTION.ease.ui,
                clearProps: "transform,opacity"
              }
            );
          }
        }
      }
    }
  }, [toasts, reducedMotion]);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        ref={stackRef}
        data-toast-stack
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-4 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:items-end lg:px-0"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            data-toast-item
            data-toast-id={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg border px-4 py-3 text-sm leading-5 shadow-none",
              toneClass[toast.tone]
            )}
          >
            {toast.tone === "success" ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : null}
            {toast.tone === "error" ? <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : null}
            {toast.tone === "info" ? <Info size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : null}
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => dismiss(toast.id)}>
              {toast.message}
            </button>
            {toast.action ? (
              <button
                type="button"
                className="shrink-0 rounded border border-current/35 bg-bg/60 px-2.5 py-1 font-sans text-xs font-semibold transition-colors hover:bg-bg"
                onClick={() => {
                  const action = toast.action;
                  dismiss(toast.id);
                  void action?.onClick();
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider.");
  }
  return context;
}
