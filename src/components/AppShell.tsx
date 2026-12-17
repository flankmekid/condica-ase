"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  Ellipsis,
  GraduationCap,
  History,
  LogOut,
  NotebookPen,
  Settings,
  WifiOff,
  type LucideIcon
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { BrandWordmark } from "@/components/BrandWordmark";
import { Drawer } from "@/components/Drawer";
import { useOnline } from "@/components/OfflineProvider";
import { buttonClass, cn, Spinner } from "@/components/ui";
import { getGroupLabel } from "@/lib/env";
import { loadProfile } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type NavItem = {
  index: string;
  label: string;
  href: string;
  icon: LucideIcon;
};

const NAV_ITEMS: NavItem[] = [
  { index: "01", label: "today", href: "/", icon: CalendarDays },
  { index: "02", label: "week", href: "/week", icon: CalendarRange },
  { index: "03", label: "attendance", href: "/attendance", icon: BarChart3 },
  { index: "04", label: "exams", href: "/exams", icon: GraduationCap },
  { index: "05", label: "rooms", href: "/rooms", icon: Building2 },
  { index: "06", label: "subjects", href: "/subjects", icon: BookOpen },
  { index: "07", label: "history", href: "/history", icon: History },
  { index: "08", label: "settings", href: "/settings", icon: Settings }
];

const MORE_ITEMS: NavItem[] = [
  { index: "05", label: "rooms", href: "/rooms", icon: Building2 },
  { index: "06", label: "subjects", href: "/subjects", icon: BookOpen },
  { index: "07", label: "history", href: "/history", icon: History },
  { index: "08", label: "settings", href: "/settings", icon: Settings },
  { index: "log", label: "quick log", href: "/log", icon: NotebookPen }
];

const MOBILE_TABS: NavItem[] = [
  { index: "01", label: "Today", href: "/", icon: CalendarDays },
  { index: "02", label: "Week", href: "/week", icon: CalendarRange },
  { index: "03", label: "Attendance", href: "/attendance", icon: BarChart3 },
  { index: "04", label: "Exams", href: "/exams", icon: GraduationCap }
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function isMoreActive(pathname: string): boolean {
  return MORE_ITEMS.some((item) => isRouteActive(pathname, item.href));
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const online = useOnline();
  const [moreOpen, setMoreOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const groupLabel = getGroupLabel();

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    async function loadAccount() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data } = await supabase.auth.getUser();
        if (!active || !data.user) {
          return;
        }
        setEmail(data.user.email ?? "");
        const profile = await loadProfile(supabase, data.user.id);
        if (active) {
          setDisplayName(profile?.display_name ?? data.user.email?.split("@")[0] ?? "student");
        }
      } catch (error) {
        void error;
      }
    }
    void loadAccount();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ displayName?: string }>).detail;
      if (detail?.displayName) {
        setDisplayName(detail.displayName);
      }
    };
    window.addEventListener("condica:profile-updated", handleProfileUpdated);
    return () => window.removeEventListener("condica:profile-updated", handleProfileUpdated);
  }, []);

  async function signOut() {
    setSigningOut(true);
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
      if ("caches" in window) {
        try {
          await window.caches.delete("condica-pages-v3");
        } catch (cacheError) {
          void cacheError;
        }
      }
      setMoreOpen(false);
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const moreActive = isMoreActive(pathname);

  return (
    <div className="min-h-dvh bg-bg text-text">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-border bg-surface lg:flex">
        <div className="px-5 pb-5 pt-6">
          <Link href="/" className="flex items-center gap-3" aria-label="apocrypha ase home">
            <BrandMark size={36} className="shrink-0" />
            <span className="min-w-0">
              <BrandWordmark primary="apocrypha" size="md" />
              <span className="mt-2 block truncate font-mono text-[10px] leading-none text-text-muted">{groupLabel}</span>
            </span>
          </Link>
        </div>
        <div className="hairline mx-5" />
        <nav className="mt-5 flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm transition-colors",
                  active
                    ? "border-border bg-surface-hover font-semibold text-text"
                    : "border-transparent text-text-muted hover:bg-surface-hover hover:text-text"
                )}
              >
                <span className="w-5 font-mono text-[10px] tabular-nums text-text-muted">{item.index}</span>
                <span>{item.label}</span>
                {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border px-5 py-4">
          <p className="truncate text-sm font-medium text-text">{displayName || " "}</p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-text-muted">{email || " "}</p>
          <button
            type="button"
            className={buttonClass("ghost", "sm", "mt-3 w-full justify-start")}
            onClick={() => void signOut()}
            disabled={signingOut}
          >
            {signingOut ? <Spinner size={14} /> : <LogOut size={14} aria-hidden="true" />}
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-[236px]">
        <header
          className="sticky top-0 z-40 border-b border-border bg-bg px-4 sm:px-6 lg:hidden"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="flex h-14 items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5" aria-label="condica ase home">
              <BrandMark size={27} knockout="var(--bg)" className="shrink-0" />
              <BrandWordmark primary="condica" size="sm" />
            </Link>
            <Link href="/log" className="btn btn-ghost btn-icon" aria-label="Open quick log">
              <NotebookPen size={18} aria-hidden="true" />
            </Link>
          </div>
        </header>

        {!online ? (
          <div
            role="status"
            className="offline-banner sticky z-30 flex items-center justify-center gap-2 border-b border-border bg-surface px-4 py-2 text-xs leading-5 text-text-muted"
          >
            <WifiOff size={13} aria-hidden="true" />
            Offline. Shared edits are locked until the connection returns.
          </div>
        ) : null}

        <main id="main" className="mx-auto w-full max-w-[1360px] px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-9 xl:px-10">
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 pb-[env(safe-area-inset-bottom)]">
          {MOBILE_TABS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors",
                  active ? "text-text" : "text-text-muted hover:text-text"
                )}
              >
                {active ? <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" aria-hidden="true" /> : null}
                <Icon size={19} strokeWidth={active ? 2.2 : 1.7} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={cn(
              "relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors",
              moreActive || moreOpen ? "text-text" : "text-text-muted hover:text-text"
            )}
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
          >
            {moreActive || moreOpen ? <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" aria-hidden="true" /> : null}
            <Ellipsis size={20} strokeWidth={1.9} aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} eyebrow={`${groupLabel}`} title="More">
        <div className="flex flex-col gap-1">
          {MORE_ITEMS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 items-center gap-3 rounded-md border px-3 py-2.5 transition-colors",
                  active ? "border-border bg-surface-hover text-text" : "border-transparent text-text-secondary hover:bg-surface-hover"
                )}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-bg text-text-muted">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="flex-1 text-sm font-medium">{item.label}</span>
                <span className="font-mono text-[10px] text-text-muted">{item.index}</span>
              </Link>
            );
          })}
        </div>
        <div className="mt-6 border-t border-border pt-5">
          <p className="eyebrow">signed in</p>
          <p className="mt-2 truncate text-sm font-medium text-text">{displayName || " "}</p>
          <p className="mt-1 truncate font-mono text-[10px] text-text-muted">{email || " "}</p>
          <button
            type="button"
            className={buttonClass("secondary", "md", "mt-4 w-full")}
            onClick={() => void signOut()}
            disabled={signingOut}
          >
            {signingOut ? <Spinner size={15} /> : <LogOut size={15} aria-hidden="true" />}
            Sign out
          </button>
        </div>
      </Drawer>
    </div>
  );
}
