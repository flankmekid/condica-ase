"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useMotion } from "@/components/MotionProvider";
import { OverlayCloseProvider } from "@/components/OverlayContext";
import { useDialogLifecycle } from "@/components/useDialogLifecycle";
import { gsap, MOTION, useGSAP } from "@/lib/motion";

function offscreenPosition() {
  return window.matchMedia("(max-width: 639px)").matches ? { yPercent: 100 } : { xPercent: 100 };
}

export function Drawer({
  open,
  onClose,
  eyebrow,
  title,
  children,
  dismissible = true
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: ReactNode;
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
      const tl = gsap.timeline({ onComplete: onDone });
      tl.to(panel, { ...offscreenPosition(), duration: 0.2, ease: MOTION.ease.exit }, 0);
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
        const tl = gsap.timeline();
        tl.fromTo(
          backdrop,
          { opacity: 0 },
          { opacity: 1, duration: 0.22, ease: MOTION.ease.fast, clearProps: "opacity" },
          0
        );
        tl.fromTo(
          panel,
          offscreenPosition(),
          { xPercent: 0, yPercent: 0, duration: 0.28, ease: MOTION.ease.ui, clearProps: "transform" },
          0
        );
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

  return (
    <OverlayCloseProvider value={requestClose}>
      <div
        ref={backdropRef}
        className="fixed inset-0 z-[65] flex items-end justify-end bg-black/70"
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
          className="flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-lg border-t sm:h-full sm:max-w-md sm:rounded-none sm:border-l sm:border-t-0 border-border bg-surface outline-none"
        >
          <div
            className="flex items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-5 sm:py-5"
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
              onClick={requestClose}
              data-dialog-close
              className="btn btn-ghost btn-icon -mr-2 -mt-1 shrink-0"
              aria-label="Close drawer"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5"
            style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
          >
            {children}
          </div>
        </div>
      </div>
    </OverlayCloseProvider>
  );
}
