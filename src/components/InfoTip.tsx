"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useMotion } from "@/components/MotionProvider";
import { cn } from "@/components/ui";
import { gsap, MOTION, useGSAP } from "@/lib/motion";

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
  const { reducedMotion } = useMotion();
  const [open, setOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const visible = open || hoverOpen;
  const [rendered, setRendered] = useState(visible);
  const rootRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();

  useEffect(() => {
    if (visible) {
      setRendered(true);
    }
  }, [visible]);

  useGSAP(
    () => {
      const el = tipRef.current;
      if (!el) {
        return;
      }
      gsap.killTweensOf(el);
      if (reducedMotion) {
        if (!visible) {
          setRendered(false);
        } else {
          gsap.set(el, { clearProps: "opacity,transform" });
        }
        return;
      }
      if (visible) {
        gsap.fromTo(
          el,
          { opacity: 0, y: -4, scale: 0.97 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: MOTION.duration.fast,
            ease: MOTION.ease.fast,
            clearProps: "opacity,y,scale"
          }
        );
      } else {
        gsap.to(el, {
          opacity: 0,
          y: -3,
          scale: 0.98,
          duration: 0.12,
          ease: MOTION.ease.exit,
          onComplete: () => setRendered(false)
        });
      }
    },
    { dependencies: [visible, rendered, reducedMotion] }
  );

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
        className="inline-flex cursor-help items-center rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface"
      >
        {children}
      </button>
      {rendered ? (
        <span
          id={tipId}
          role="tooltip"
          className={cn("pointer-events-none absolute top-full z-[60] mt-1.5", alignClass)}
        >
          <span
            ref={tipRef}
            className="pointer-events-auto block w-60 max-w-[80vw] rounded-md border border-border bg-surface px-3 py-2 text-left font-sans text-xs font-normal leading-5 text-text-secondary shadow-lg"
          >
            {tip}
          </span>
        </span>
      ) : null}
    </span>
  );
}
