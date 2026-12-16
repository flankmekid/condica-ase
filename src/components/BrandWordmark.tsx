type WordmarkSize = "sm" | "md" | "lg";

const SIZES: Record<WordmarkSize, { main: string; sub: string }> = {
  sm: { main: "text-[15px]", sub: "text-[11.5px]" },
  md: { main: "text-[17px]", sub: "text-[13px]" },
  lg: { main: "text-[26px]", sub: "text-[17px]" }
};

export function BrandWordmark({
  primary,
  suffix = "ase",
  size = "md",
  className
}: {
  primary: string;
  suffix?: string;
  size?: WordmarkSize;
  className?: string;
}) {
  const sizing = SIZES[size];
  return (
    <span className={`inline-flex min-w-0 items-baseline whitespace-nowrap leading-none ${className ?? ""}`}>
      <span className={`font-display ${sizing.main} font-semibold tracking-[-0.045em] text-text`}>{primary}</span>
      {suffix ? (
        <>
          <span className={`ml-1.5 font-mono ${sizing.sub} font-medium text-accent-ink`}>/</span>
          <span className={`ml-1.5 font-mono ${sizing.sub} font-medium tracking-[-0.03em] text-text-muted`}>
            {suffix}
          </span>
        </>
      ) : null}
    </span>
  );
}
