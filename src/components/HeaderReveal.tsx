"use client";

import { useRef, type ReactNode } from "react";
import { useMotion } from "@/components/MotionProvider";
import { gsap, MOTION, useGSAP } from "@/lib/motion";

export function HeaderReveal({
  className,
  children
}: {
  className?: string;
  children: ReactNode;
}) {
  const { reducedMotion } = useMotion();
  const headerRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!headerRef.current || reducedMotion) {
        return;
      }
      const targets = headerRef.current.querySelectorAll<HTMLElement>("[data-header-item]");
      if (targets.length === 0) {
        return;
      }
      gsap.from(targets, {
        opacity: 0,
        y: 10,
        duration: MOTION.duration.editorial,
        ease: MOTION.ease.editorial,
        stagger: MOTION.stagger.tight,
        clearProps: "transform,opacity"
      });
    },
    { scope: headerRef, dependencies: [reducedMotion] }
  );

  return (
    <header ref={headerRef} className={className}>
      {children}
    </header>
  );
}
