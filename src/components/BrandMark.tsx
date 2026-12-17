"use client";

import { useRef } from "react";
import { useMotion } from "@/components/MotionProvider";
import { gsap, MOTION, useGSAP } from "@/lib/motion";

const CRESCENT_PATH =
  "M1 24a23 23 0 1 0 46 0a23 23 0 1 0-46 0ZM7.828 21.172a19 19 0 1 0 38 0a19 19 0 1 0-38 0Z";

const PEN_SHAPES = [
  "M20.275 13.2 23.675 56 27.075 13.2Z",
  "M22.375 -5H24.975V10H22.375Z",
  "M19.25 9.9Q21 9.2 22 8.2L23.675 7.4 25.35 8.2Q26.35 9.2 28.1 9.9Q26.35 10.6 25.35 11.6L23.675 12.4 22 11.6Q21 10.6 19.25 9.9Z",
  "M21.5 -4.9 21.45 -7.3 22.55 -8.1H25L25.9 -7.3 25.85 -4.9Z"
];

const SLIT_PATH = "M23.275 13.2H24.075V40.4H23.275Z";

type BrandMarkProps = {
  size?: number;
  mono?: boolean;
  knockout?: string;
  className?: string;
  title?: string;
  animated?: boolean;
};

export function BrandMark({
  size = 32,
  mono = false,
  knockout = "var(--surface)",
  className,
  title,
  animated = false
}: BrandMarkProps) {
  const { reducedMotion } = useMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const crescentColor = mono ? "currentColor" : "var(--mark-body, #e2e3ea)";
  const nibColor = mono ? "currentColor" : "var(--mark-nib, #7f6ea6)";

  useGSAP(
    () => {
      if (!animated || reducedMotion || !svgRef.current) {
        return;
      }
      const crescent = svgRef.current.querySelector<SVGPathElement>("[data-mark-crescent]");
      const nib = svgRef.current.querySelector<SVGGElement>("[data-mark-nib]");
      const tl = gsap.timeline();
      if (crescent) {
        tl.from(
          crescent,
          {
            opacity: 0,
            scale: 0.86,
            svgOrigin: "24 24",
            duration: 0.48,
            ease: MOTION.ease.hero,
            clearProps: "opacity,transform"
          },
          0
        );
      }
      if (nib) {
        tl.from(
          nib,
          {
            opacity: 0,
            y: -15,
            duration: 0.52,
            ease: MOTION.ease.hero,
            clearProps: "opacity,transform"
          },
          0.12
        );
      }
    },
    { scope: svgRef, dependencies: [animated, reducedMotion] }
  );

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      shapeRendering="geometricPrecision"
    >
      <path
        data-mark-crescent
        d={CRESCENT_PATH}
        fill={crescentColor}
        fillRule="evenodd"
        clipRule="evenodd"
      />
      <g transform="rotate(45 24 24)">
        <g data-mark-nib>
          <g fill={knockout} stroke={knockout} strokeWidth="2.2" strokeLinejoin="round">
            {PEN_SHAPES.map((shape) => (
              <path key={`halo-${shape}`} d={shape} />
            ))}
          </g>
          <g fill={nibColor} stroke={nibColor} strokeWidth="0.35" strokeLinejoin="round">
            {PEN_SHAPES.map((shape) => (
              <path key={`pen-${shape}`} d={shape} />
            ))}
          </g>
          <path d={SLIT_PATH} fill={knockout} />
        </g>
      </g>
    </svg>
  );
}
