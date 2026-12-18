import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function SettingsSection({
  id,
  icon: Icon,
  title,
  description,
  children,
  className
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`panel p-4 lg:p-6 ${className ?? ""}`}>
      <div className="flex items-start gap-3">
        <span className="tone-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-md border">
          <Icon size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-tight tracking-[-0.025em] text-text">{title}</h2>
          {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-text-muted">{description}</p> : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}
