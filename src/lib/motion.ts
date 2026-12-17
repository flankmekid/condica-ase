"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, Flip, ScrollTrigger, SplitText);
  gsap.config({ nullTargetWarn: false });
}

export { gsap, useGSAP, Flip, ScrollTrigger, SplitText };

export type MotionPreference = "system" | "full" | "reduced";

export const MOTION_STORAGE_KEY = "condica-motion";

export const MOTION = {
  duration: {
    fast: 0.16,
    ui: 0.24,
    editorial: 0.38,
    hero: 0.56,
    juice: 0.34,
    counter: 0.45
  },
  ease: {
    fast: "power2.out",
    ui: "power3.out",
    exit: "power2.in",
    editorial: "expo.out",
    hero: "expo.out",
    juice: "back.out(1.65)",
    counter: "power2.out"
  },
  stagger: {
    tight: 0.035,
    list: 0.048,
    section: 0.07
  }
} as const;

export function isReducedMotionActive(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const attr = document.documentElement.dataset.motion;
  if (attr === "reduced") {
    return true;
  }
  if (attr === "full") {
    return false;
  }
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function refreshScrollTriggers(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.requestAnimationFrame(() => {
    ScrollTrigger.refresh();
  });
}

export function setupScrollBatch(
  targets: gsap.DOMTarget,
  options?: {
    reduced?: boolean;
    y?: number;
    stagger?: number;
    duration?: number;
    start?: string;
  }
): ScrollTrigger[] {
  const reduced = options?.reduced ?? isReducedMotionActive();
  const elements = gsap.utils.toArray<HTMLElement>(targets);
  if (elements.length === 0) {
    return [];
  }
  if (reduced) {
    gsap.set(elements, { clearProps: "opacity,transform" });
    return [];
  }

  const y = options?.y ?? 14;
  const stagger = options?.stagger ?? MOTION.stagger.list;
  const duration = options?.duration ?? MOTION.duration.editorial;
  const start = options?.start ?? "top 92%";

  gsap.set(elements, { opacity: 0, y });

  return ScrollTrigger.batch(elements, {
    start,
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration,
        ease: MOTION.ease.editorial,
        stagger,
        overwrite: "auto",
        clearProps: "transform,opacity"
      });
    }
  });
}

export function pulseElement(
  target: HTMLElement | null,
  options?: { scale?: number; duration?: number; reduced?: boolean }
): gsap.core.Timeline | null {
  if (!target || (options?.reduced ?? isReducedMotionActive())) {
    return null;
  }
  const peak = options?.scale ?? 1.1;
  const duration = options?.duration ?? MOTION.duration.juice;
  const tl = gsap.timeline();
  tl.fromTo(
    target,
    { scale: 0.92 },
    { scale: peak, duration: duration * 0.45, ease: "power2.out" }
  ).to(target, {
    scale: 1,
    duration: duration * 0.55,
    ease: MOTION.ease.juice,
    clearProps: "transform"
  });
  return tl;
}

export function playCheckinBurst(
  cardEl: HTMLElement | null,
  glowEl: HTMLElement | null,
  popEl: HTMLElement | null,
  reduced = isReducedMotionActive()
): gsap.core.Timeline | null {
  if (reduced || (!cardEl && !glowEl && !popEl)) {
    return null;
  }
  const tl = gsap.timeline();

  if (cardEl) {
    tl.fromTo(
      cardEl,
      { scale: 0.992 },
      { scale: 1, duration: 0.28, ease: "back.out(2)", clearProps: "transform" },
      0
    );
  }

  if (glowEl) {
    tl.fromTo(
      glowEl,
      { clipPath: "inset(0 0 100% 0)", opacity: 0 },
      { clipPath: "inset(0 0 0% 0)", opacity: 1, duration: 0.22, ease: "power2.out" },
      0
    ).to(
      glowEl,
      { opacity: 0, duration: 0.34, ease: "power2.in" },
      0.22
    );
  }

  if (popEl) {
    tl.fromTo(
      popEl,
      { opacity: 0, y: 10, scale: 0.78 },
      { opacity: 1, y: -4, scale: 1.08, duration: 0.24, ease: "back.out(2.2)" },
      0.04
    ).to(
      popEl,
      { opacity: 0, y: -30, scale: 1.02, duration: 0.42, ease: "power2.in" },
      0.3
    );
  }

  return tl;
}
