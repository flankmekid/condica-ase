"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMotion } from "@/components/MotionProvider";
import { gsap, MOTION, refreshScrollTriggers, setupScrollBatch, useGSAP } from "@/lib/motion";

export function AnimatedNumber({
  value,
  format,
  className,
  duration = MOTION.duration.counter
}: {
  value: number;
  format?: (val: number) => string;
  className?: string;
  duration?: number;
}) {
  const { reducedMotion } = useMotion();
  const spanRef = useRef<HTMLSpanElement>(null);
  const currentRef = useRef<number>(reducedMotion ? value : 0);
  const mountedRef = useRef(false);
  const formatRef = useRef(format);
  formatRef.current = format;

  const formatValue = (n: number) =>
    formatRef.current ? formatRef.current(n) : String(Math.round(n));

  useGSAP(
    () => {
      const el = spanRef.current;
      if (!el) {
        return;
      }
      if (reducedMotion) {
        currentRef.current = value;
        el.textContent = formatValue(value);
        return;
      }

      const startValue = mountedRef.current ? currentRef.current : 0;
      mountedRef.current = true;
      if (startValue === value) {
        el.textContent = formatValue(value);
        return;
      }

      const proxy = { val: startValue };
      gsap.to(proxy, {
        val: value,
        duration,
        ease: MOTION.ease.counter,
        onUpdate: () => {
          currentRef.current = proxy.val;
          if (spanRef.current) {
            spanRef.current.textContent = formatValue(proxy.val);
          }
        },
        onComplete: () => {
          currentRef.current = value;
          if (spanRef.current) {
            spanRef.current.textContent = formatValue(value);
          }
        }
      });
    },
    { dependencies: [value, reducedMotion, duration] }
  );

  return (
    <span ref={spanRef} className={className}>
      {format ? format(value) : String(Math.round(value))}
    </span>
  );
}

export function Collapsible({
  open,
  children,
  className
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { reducedMotion } = useMotion();
  const [rendered, setRendered] = useState(open);
  const outerRef = useRef<HTMLDivElement>(null);
  const skipInitialOpenRef = useRef(open);

  useEffect(() => {
    if (open) {
      setRendered(true);
    }
  }, [open]);

  useGSAP(
    () => {
      const el = outerRef.current;
      if (!el) {
        return;
      }

      if (skipInitialOpenRef.current) {
        skipInitialOpenRef.current = false;
        gsap.set(el, { height: "auto", opacity: 1 });
        return;
      }

      gsap.killTweensOf(el);

      if (reducedMotion) {
        if (open) {
          gsap.set(el, { height: "auto", opacity: 1, clearProps: "height,overflow" });
        } else {
          setRendered(false);
        }
        refreshScrollTriggers();
        return;
      }

      if (open) {
        gsap.fromTo(
          el,
          { height: 0, opacity: 0, overflow: "hidden" },
          {
            height: "auto",
            opacity: 1,
            duration: MOTION.duration.ui,
            ease: MOTION.ease.ui,
            clearProps: "height,overflow",
            onComplete: () => refreshScrollTriggers()
          }
        );
      } else {
        gsap.to(el, {
          height: 0,
          opacity: 0,
          overflow: "hidden",
          duration: MOTION.duration.fast,
          ease: MOTION.ease.exit,
          onComplete: () => {
            setRendered(false);
            refreshScrollTriggers();
          }
        });
      }
    },
    { dependencies: [open, rendered, reducedMotion] }
  );

  if (!rendered) {
    return null;
  }

  return (
    <div ref={outerRef} className={className}>
      {children}
    </div>
  );
}

export function ScrollBatchContainer({
  children,
  selector = "[data-batch-item]",
  className,
  deps = []
}: {
  children: ReactNode;
  selector?: string;
  className?: string;
  deps?: unknown[];
}) {
  const { reducedMotion } = useMotion();
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!ref.current) {
        return;
      }
      const items = ref.current.querySelectorAll<HTMLElement>(selector);
      setupScrollBatch(items, { reduced: reducedMotion });
      refreshScrollTriggers();
    },
    { scope: ref, dependencies: [reducedMotion, ...deps] }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function StaggerReveal({
  children,
  selector = "[data-reveal]",
  className,
  deps = [],
  y = 12,
  stagger = MOTION.stagger.list
}: {
  children: ReactNode;
  selector?: string;
  className?: string;
  deps?: unknown[];
  y?: number;
  stagger?: number;
}) {
  const { reducedMotion } = useMotion();
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!ref.current || reducedMotion) {
        return;
      }
      const items = ref.current.querySelectorAll<HTMLElement>(selector);
      if (items.length === 0) {
        return;
      }
      gsap.from(items, {
        opacity: 0,
        y,
        duration: MOTION.duration.editorial,
        ease: MOTION.ease.editorial,
        stagger,
        clearProps: "transform,opacity"
      });
    },
    { scope: ref, dependencies: [reducedMotion, ...deps] }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
