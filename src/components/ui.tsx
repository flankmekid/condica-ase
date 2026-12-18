import type { ReactNode } from "react";
import { LoaderCircle, Lock, Radio, Users, type LucideIcon } from "lucide-react";
import { HeaderReveal } from "@/components/HeaderReveal";

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function buttonClass(
  variant: "primary" | "secondary" | "ghost" | "danger" = "secondary",
  size: "md" | "sm" = "md",
  extra?: string
): string {
  return cn("btn", `btn-${variant}`, size === "sm" && "btn-sm", extra);
}

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return <LoaderCircle size={size} className={cn("animate-spin", className)} aria-hidden="true" />;
}

export function PageHeader({
  index,
  label,
  title,
  description,
  meta,
  metaClassName,
  actions,
  compact = false
}: {
  index: string;
  label: string;
  title: string;
  description?: string;
  meta?: ReactNode;
  metaClassName?: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <HeaderReveal className={compact ? "mb-3 sm:mb-4" : "mb-7"}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div data-header-item className="section-heading">
            <span className="index">{index}</span>
            <span>{label}</span>
          </div>
          <h1
            data-header-item
            className={
              compact
                ? "mt-1.5 text-balance text-2xl font-semibold leading-[1.08] tracking-[-0.035em] text-text sm:text-3xl"
                : "mt-2 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-text sm:text-[2.6rem]"
            }
          >
            {title}
          </h1>
          {description ? (
            <p
              data-header-item
              className={
                compact
                  ? "mt-2 hidden max-w-2xl text-sm leading-6 text-text-muted sm:block"
                  : "mt-3 max-w-2xl text-sm leading-6 text-text-muted"
              }
            >
              {description}
            </p>
          ) : null}
        </div>
        {meta || actions ? (
          <div data-header-item className={cn("flex shrink-0 flex-wrap items-center gap-2", metaClassName)}>
            {meta}
            {actions}
          </div>
        ) : null}
      </div>
    </HeaderReveal>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("panel border-dashed p-5 sm:p-6", className)}>
      <div className="flex items-start gap-4">
        {Icon ? (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface-hover text-accent-ink">
            <Icon size={18} aria-hidden="true" />
          </div>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-[-0.015em] text-text">{title}</h2>
          {description ? <p className="mt-1 max-w-xl text-sm leading-6 text-text-muted">{description}</p> : null}
          {children ? <div className="mt-4">{children}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="tone-danger rounded-md border px-3 py-2 text-sm leading-5">
      {message}
    </p>
  );
}

export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  return (
    <div className="panel p-5" aria-label="Loading">
      <div className="skeleton h-3 w-24" />
      <div className="mt-5 space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="skeleton h-16 w-full" />
        ))}
      </div>
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-text-muted">
      <Spinner size={20} />
      <span className="meta">loading</span>
    </div>
  );
}

export function MetaSlash() {
  return (
    <span className="slash" aria-hidden="true">
      /
    </span>
  );
}

export function ScopeBanner({
  scope,
  label,
  detail,
  className
}: {
  scope: "personal" | "group" | "series";
  label: string;
  detail: string;
  className?: string;
}) {
  const Icon = scope === "personal" ? Lock : scope === "series" ? Radio : Users;
  const tone =
    scope === "personal"
      ? "border-accent/40 bg-accent-soft text-accent-ink"
      : scope === "series"
        ? "border-status-warn/40 bg-status-warn/10 text-status-warn-ink"
        : "border-border bg-bg text-text-secondary";
  return (
    <div className={cn("flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-xs leading-5", tone, className)}>
      <Icon size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <span className="font-semibold">{label}</span>
        <span className="mx-1.5 opacity-60">·</span>
        <span className="text-text-secondary">{detail}</span>
      </div>
    </div>
  );
}
