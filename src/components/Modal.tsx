"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useMotion } from "@/components/MotionProvider";
import { OverlayCloseProvider } from "@/components/OverlayContext";
import { cn } from "@/components/ui";
import { useDialogLifecycle } from "@/components/useDialogLifecycle";
import { gsap, MOTION, useGSAP } from "@/lib/motion";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  dismissible = true
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  dismissible?: boolean;
}) {
  const { reducedMotion } = useMotion();
  const [rendered, setRendered] = useState(open);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const mountedRef = useRef(true);
  const openRef = useRef(open);
  openRef.current = open;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const titleId = useId();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (open) {
      closingRef.current = false;
      setRendered(true);
    }
  }, [open]);

  const animateOut = useCallback(
    (onDone: () => void) => {
      const backdrop = backdropRef.current;
      const panel = panelRef.current;
      if (!backdrop || !panel || reducedMotion) {
        onDone();
        return;
      }
      gsap.killTweensOf([backdrop, panel]);
      const isMobile = window.matchMedia("(max-width: 639px)").matches;
      const tl = gsap.timeline({
        onComplete: onDone
      });
      if (isMobile) {
        tl.to(panel, { yPercent: 100, duration: 0.2, ease: MOTION.ease.exit }, 0);
      } else {
        tl.to(
          panel,
          { opacity: 0, y: 10, scale: 0.97, duration: MOTION.duration.fast, ease: MOTION.ease.exit },
          0
        );
      }
      tl.to(backdrop, { opacity: 0, duration: 0.18, ease: MOTION.ease.exit }, 0);
    },
    [reducedMotion]
  );

  const requestClose = useCallback(() => {
    if (!dismissible || closingRef.current) {
      return;
    }
    closingRef.current = true;
    animateOut(() => {
      onCloseRef.current();
      window.requestAnimationFrame(() => {
        if (!mountedRef.current) {
          return;
        }
        if (openRef.current) {
          closingRef.current = false;
          if (backdropRef.current && panelRef.current) {
            gsap.set([backdropRef.current, panelRef.current], { clearProps: "all" });
          }
        }
      });
    });
  }, [animateOut, dismissible]);

  useGSAP(
    () => {
      if (!rendered) {
        return;
      }
      const backdrop = backdropRef.current;
      const panel = panelRef.current;
      if (!backdrop || !panel) {
        return;
      }

      if (open) {
        closingRef.current = false;
        gsap.killTweensOf([backdrop, panel]);
        if (reducedMotion) {
          gsap.set([backdrop, panel], { clearProps: "all" });
          return;
        }
        const isMobile = window.matchMedia("(max-width: 639px)").matches;
        const tl = gsap.timeline();
        tl.fromTo(
          backdrop,
          { opacity: 0 },
          { opacity: 1, duration: 0.2, ease: MOTION.ease.fast, clearProps: "opacity" },
          0
        );
        if (isMobile) {
          tl.fromTo(
            panel,
            { yPercent: 100 },
            { yPercent: 0, duration: 0.28, ease: MOTION.ease.ui, clearProps: "transform" },
            0
          );
        } else {
          tl.fromTo(
            panel,
            { opacity: 0, y: 12, scale: 0.97 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: MOTION.duration.ui,
              ease: MOTION.ease.ui,
              clearProps: "opacity,transform"
            },
            0
          );
        }
      } else {
        if (closingRef.current) {
          setRendered(false);
          return;
        }
        closingRef.current = true;
        animateOut(() => {
          closingRef.current = false;
          if (mountedRef.current && !openRef.current) {
            setRendered(false);
          }
        });
      }
    },
    { dependencies: [open, rendered, reducedMotion] }
  );

  useDialogLifecycle(open && rendered, requestClose, panelRef);

  if (!rendered) {
    return null;
  }

  const width = size === "sm" ? "sm:max-w-md" : size === "lg" ? "sm:max-w-2xl" : "sm:max-w-lg";
  return (
    <OverlayCloseProvider value={requestClose}>
      <div
        ref={backdropRef}
        className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            requestClose();
          }
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={cn(
            "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-lg border border-border bg-surface outline-none sm:rounded-lg",
            width
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2 id={titleId} className="text-lg font-semibold tracking-[-0.02em] text-text">
                {title}
              </h2>
              {description ? <p className="mt-1 text-sm leading-6 text-text-muted">{description}</p> : null}
            </div>
            <button
              type="button"
              onClick={requestClose}
              data-dialog-close
              className="btn btn-ghost btn-icon -mr-2 -mt-1 shrink-0"
              aria-label="Close dialog"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5"
            style={footer ? undefined : { paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
          >
            {children}
          </div>
          {footer ? (
            <div
              className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-4 py-4 sm:px-5"
              style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
            >
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </OverlayCloseProvider>
  );
}
