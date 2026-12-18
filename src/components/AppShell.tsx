"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  Ellipsis,
  Eye,
  EyeOff,
  GraduationCap,
  History,
  LogOut,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  WifiOff,
  type LucideIcon
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { BrandWordmark } from "@/components/BrandWordmark";
import { CommandPalette } from "@/components/CommandPalette";
import { Drawer } from "@/components/Drawer";
import { useGroup } from "@/components/GroupProvider";
import { GroupSwitcherModal } from "@/components/GroupSwitcherModal";
import { useI18n } from "@/components/LanguageProvider";
import { MobileRouteFooterContext } from "@/components/MobileRouteFooter";
import { useMotion } from "@/components/MotionProvider";
import { useOnline } from "@/components/OfflineProvider";
import { OnboardingView } from "@/components/OnboardingView";
import { UserAvatar } from "@/components/UserAvatar";
import { buttonClass, cn, PageLoader, Spinner } from "@/components/ui";
import { getGroupLabel } from "@/lib/env";
import { formatGroupCompact, formatGroupFull } from "@/lib/groups";
import { Flip, gsap, MOTION, useGSAP } from "@/lib/motion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type NavItem = {
  index: string;
  label: string;
  href: string;
  icon: LucideIcon;
  section: "workspace" | "knowledge" | "preferences";
};

const NAV_ITEMS: NavItem[] = [
  { index: "01", label: "today", href: "/", icon: CalendarDays, section: "workspace" },
  { index: "02", label: "week", href: "/week", icon: CalendarRange, section: "workspace" },
  { index: "03", label: "attendance", href: "/attendance", icon: BarChart3, section: "workspace" },
  { index: "04", label: "exams", href: "/exams", icon: GraduationCap, section: "workspace" },
  { index: "05", label: "rooms", href: "/rooms", icon: Building2, section: "knowledge" },
  { index: "06", label: "subjects", href: "/subjects", icon: BookOpen, section: "knowledge" },
  { index: "07", label: "history", href: "/history", icon: History, section: "knowledge" },
  { index: "08", label: "settings", href: "/settings", icon: Settings, section: "preferences" }
];

const SIDEBAR_STORAGE_KEY = "apocrypha-sidebar-collapsed";

function routeMaxWidthClass(pathname: string): string {
  if (pathname === "/week" || pathname.startsWith("/week/")) {
    return "max-w-[1680px]";
  }
  if (
    pathname === "/attendance" ||
    pathname.startsWith("/attendance/") ||
    pathname === "/exams" ||
    pathname.startsWith("/exams/") ||
    pathname === "/rooms" ||
    pathname.startsWith("/rooms/")
  ) {
    return "max-w-[1440px]";
  }
  if (pathname === "/history" || pathname.startsWith("/history/")) {
    return "max-w-[1120px]";
  }
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return "max-w-[980px]";
  }
  if (pathname === "/log" || pathname.startsWith("/log/")) {
    return "max-w-[960px]";
  }
  return "max-w-[1320px]";
}

const MORE_ITEMS: Omit<NavItem, "section">[] = [
  { index: "05", label: "rooms", href: "/rooms", icon: Building2 },
  { index: "06", label: "subjects", href: "/subjects", icon: BookOpen },
  { index: "07", label: "history", href: "/history", icon: History },
  { index: "08", label: "settings", href: "/settings", icon: Settings },
  { index: "log", label: "quick log", href: "/log", icon: NotebookPen }
];

const MOBILE_TABS: Omit<NavItem, "section">[] = [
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
  const { copy } = useI18n();
  const { reducedMotion } = useMotion();
  const { profile, email, activeGroup, loading: groupLoading, isAdmin } = useGroup();
  const [moreOpen, setMoreOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileRouteFooter, setMobileRouteFooter] = useState<HTMLDivElement | null>(null);
  const isWeekRoute = pathname === "/week";

  useEffect(() => {
    try {
      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const sidebarNavRef = useRef<HTMLElement>(null);
  const sidebarDotRef = useRef<HTMLSpanElement>(null);
  const sidebarReadyRef = useRef(false);

  const mobileNavRef = useRef<HTMLDivElement>(null);
  const mobileBarRef = useRef<HTMLSpanElement>(null);
  const mobileReadyRef = useRef(false);

  const routeRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);

  const navLabelMap: Record<string, string> = {
    "/": copy.nav.today,
    "/week": copy.nav.week,
    "/attendance": copy.nav.attendance,
    "/exams": copy.nav.exams,
    "/rooms": copy.nav.rooms,
    "/subjects": copy.nav.subjects,
    "/history": copy.nav.history,
    "/settings": copy.nav.settings,
    "/log": copy.nav.quickLog
  };
  const mobileLabelMap: Record<string, string> = {
    "/": copy.mobileTabs.today,
    "/week": copy.mobileTabs.week,
    "/attendance": copy.mobileTabs.attendance,
    "/exams": copy.mobileTabs.exams
  };

  const displayName = profile?.display_name ?? email.split("@")[0] ?? "";
  const fullGroupLabel = activeGroup ? formatGroupFull(activeGroup) : getGroupLabel();
  const compactGroupLabel = activeGroup ? formatGroupCompact(activeGroup) : "ASE";

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useGSAP(
    () => {
      const nav = sidebarNavRef.current;
      const dot = sidebarDotRef.current;
      if (!nav || !dot) {
        return;
      }
      const target = nav.querySelector<HTMLElement>("[data-nav-slot-active='true']");
      if (!target) {
        gsap.set(dot, { autoAlpha: 0 });
        sidebarReadyRef.current = false;
        return;
      }
      const animate = sidebarReadyRef.current && !reducedMotion;
      gsap.set(dot, { autoAlpha: 1 });
      Flip.fit(dot, target, {
        duration: animate ? MOTION.duration.editorial : 0,
        ease: MOTION.ease.editorial,
        absolute: true
      });
      sidebarReadyRef.current = true;
    },
    { dependencies: [pathname, sidebarCollapsed, reducedMotion] }
  );

  useGSAP(
    () => {
      const nav = mobileNavRef.current;
      const bar = mobileBarRef.current;
      if (!nav || !bar) {
        return;
      }
      const target = nav.querySelector<HTMLElement>("[data-tab-slot-active='true']");
      if (!target) {
        gsap.set(bar, { autoAlpha: 0 });
        mobileReadyRef.current = false;
        return;
      }
      const animate = mobileReadyRef.current && !reducedMotion;
      gsap.set(bar, { autoAlpha: 1 });
      Flip.fit(bar, target, {
        duration: animate ? MOTION.duration.editorial : 0,
        ease: MOTION.ease.editorial,
        absolute: true
      });
      mobileReadyRef.current = true;
    },
    { dependencies: [pathname, moreOpen, reducedMotion] }
  );

  useEffect(() => {
    function syncIndicators() {
      const sTarget = sidebarNavRef.current?.querySelector<HTMLElement>("[data-nav-slot-active='true']");
      if (sidebarDotRef.current && sTarget) {
        Flip.fit(sidebarDotRef.current, sTarget, { duration: 0, absolute: true });
      }
      const mTarget = mobileNavRef.current?.querySelector<HTMLElement>("[data-tab-slot-active='true']");
      if (mobileBarRef.current && mTarget) {
        Flip.fit(mobileBarRef.current, mTarget, { duration: 0, absolute: true });
      }
    }
    window.addEventListener("resize", syncIndicators);
    return () => window.removeEventListener("resize", syncIndicators);
  }, []);

  useGSAP(
    () => {
      if (!routeRef.current || reducedMotion) {
        return;
      }
      gsap.fromTo(
        routeRef.current,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.14,
          ease: MOTION.ease.ui,
          clearProps: "opacity"
        }
      );
    },
    { dependencies: [pathname, reducedMotion] }
  );

  useGSAP(
    () => {
      if (online || !offlineRef.current || reducedMotion) {
        return;
      }
      gsap.from(offlineRef.current, {
        opacity: 0,
        y: -8,
        duration: MOTION.duration.ui,
        ease: MOTION.ease.ui,
        clearProps: "transform,opacity"
      });
    },
    { dependencies: [online, reducedMotion] }
  );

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
  const needsOnboarding = !groupLoading && !activeGroup && !isAdmin;
  const navGroups: Array<{ key: NavItem["section"]; label: string; items: NavItem[] }> = [
    { key: "workspace", label: copy.nav.workspaceGroup, items: NAV_ITEMS.filter((item) => item.section === "workspace") },
    { key: "knowledge", label: copy.nav.knowledgeGroup, items: NAV_ITEMS.filter((item) => item.section === "knowledge") },
    { key: "preferences", label: copy.nav.preferencesGroup, items: NAV_ITEMS.filter((item) => item.section === "preferences") }
  ];

  return (
    <div className={cn("min-h-dvh bg-bg text-text", isWeekRoute && "mobile-week-shell")}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-surface transition-[width] duration-150 lg:flex",
          sidebarCollapsed ? "w-[74px]" : "w-[232px]"
        )}
      >
        <div className={cn("pb-3.5 pt-4", sidebarCollapsed ? "px-3" : "px-4")}>
          <div className={cn("flex items-center", sidebarCollapsed ? "flex-col gap-2.5" : "justify-between gap-2")}>
            <Link
              href="/"
              className={cn("flex items-center gap-2.5", sidebarCollapsed ? "justify-center" : "min-w-0 px-0.5")}
              aria-label="apocrypha ase home"
            >
              <BrandMark size={30} className="shrink-0" />
              {!sidebarCollapsed ? <BrandWordmark primary="apocrypha" size="md" /> : null}
            </Link>
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
              aria-label={sidebarCollapsed ? copy.nav.expandSidebar : copy.nav.collapseSidebar}
              title={sidebarCollapsed ? copy.nav.expandSidebar : copy.nav.collapseSidebar}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} aria-hidden="true" /> : <PanelLeftClose size={15} aria-hidden="true" />}
            </button>
          </div>

          {!sidebarCollapsed ? (
            <>
              <button
                type="button"
                onClick={() => setSwitcherOpen(true)}
                className="mt-3.5 flex min-h-10 w-full items-center justify-between gap-2 rounded-md border border-border bg-bg px-2.5 py-2 text-left transition-colors hover:border-text-muted hover:bg-surface-hover"
                aria-label={`Switch group. Current: ${fullGroupLabel}`}
                aria-haspopup="dialog"
              >
                <span className="min-w-0 truncate font-mono text-[11px] font-medium leading-4 text-text-secondary">
                  {activeGroup ? fullGroupLabel : copy.nav.chooseGroup}
                </span>
                <ChevronDown size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="mt-2 flex min-h-9 w-full items-center justify-between gap-2 rounded-md border border-border bg-bg/70 px-2.5 py-1.5 text-left text-xs text-text-muted transition-colors hover:border-text-muted hover:bg-surface-hover hover:text-text"
                aria-label={copy.nav.quickSearch}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search size={13} aria-hidden="true" />
                  <span className="truncate">{copy.nav.quickSearch}</span>
                </span>
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-text-muted">
                  Ctrl K
                </kbd>
              </button>
            </>
          ) : (
            <div className="mt-3 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-bg text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                aria-label={copy.nav.quickSearch}
                title={`${copy.nav.quickSearch} (Ctrl+K)`}
              >
                <Search size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        <div className={cn("hairline", sidebarCollapsed ? "mx-3" : "mx-4")} />
        <nav
          ref={sidebarNavRef}
          className={cn("relative mt-3 flex-1 overflow-y-auto pb-4", sidebarCollapsed ? "space-y-1 px-2.5" : "space-y-4 px-3")}
          aria-label="Main navigation"
        >
          <span
            ref={sidebarDotRef}
            className="pointer-events-none invisible absolute left-0 top-0 z-10 h-1.5 w-1.5 rounded-full bg-accent"
            aria-hidden="true"
          />
          {navGroups.map((group) => (
            <div key={group.key} className="space-y-0.5">
              {!sidebarCollapsed ? (
                <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.08em] text-text-muted/80">
                  {group.label}
                </p>
              ) : null}
              {group.items.map((item) => {
                const active = isRouteActive(pathname, item.href);
                const Icon = item.icon;
                const label = navLabelMap[item.href] ?? item.label;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={sidebarCollapsed ? `${item.index} ${label}` : undefined}
                    aria-label={sidebarCollapsed ? label : undefined}
                    className={cn(
                      "flex min-h-10 items-center rounded-md border text-sm transition-colors",
                      sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3",
                      active
                        ? "border-border bg-surface-hover font-semibold text-text"
                        : "border-transparent text-text-muted hover:bg-surface-hover hover:text-text"
                    )}
                  >
                    {sidebarCollapsed ? (
                      <Icon size={17} strokeWidth={active ? 2.1 : 1.7} aria-hidden="true" />
                    ) : (
                      <>
                        <span className="w-5 font-mono text-[11px] tabular-nums text-text-muted">{item.index}</span>
                        <span className="truncate">{label}</span>
                        <span
                          data-nav-slot-active={active ? "true" : "false"}
                          className="ml-auto h-1.5 w-1.5 shrink-0"
                          aria-hidden="true"
                        />
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className={cn("border-t border-border py-3.5", sidebarCollapsed ? "flex flex-col items-center gap-2 px-2.5" : "px-4")}>
          {sidebarCollapsed ? (
            <>
              <UserAvatar name={displayName} avatarPath={profile?.avatar_path} size={32} />
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                onClick={() => void signOut()}
                disabled={signingOut}
                aria-label={copy.nav.signOut}
                title={copy.nav.signOut}
              >
                {signingOut ? <Spinner size={14} /> : <LogOut size={15} aria-hidden="true" />}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <UserAvatar name={displayName} avatarPath={profile?.avatar_path} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{displayName || " "}</p>
                  {showEmail && email ? (
                    <p className="mt-0.5 truncate font-mono text-[10px] text-text-muted">{email}</p>
                  ) : null}
                </div>
                {email ? (
                  <button
                    type="button"
                    onClick={() => setShowEmail((current) => !current)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                    aria-label={showEmail ? copy.nav.hideEmail : copy.nav.showEmail}
                    title={showEmail ? copy.nav.hideEmail : copy.nav.showEmail}
                  >
                    {showEmail ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                className={buttonClass("ghost", "sm", "mt-2.5 w-full justify-start")}
                onClick={() => void signOut()}
                disabled={signingOut}
              >
                {signingOut ? <Spinner size={14} /> : <LogOut size={14} aria-hidden="true" />}
                {copy.nav.signOut}
              </button>
            </>
          )}
        </div>
      </aside>

      <div className={cn("transition-[padding-left] duration-150", sidebarCollapsed ? "lg:pl-[74px]" : "lg:pl-[232px]", isWeekRoute && "mobile-week-content")}>
        <header
          className="mobile-app-header sticky top-0 z-40 border-b border-border bg-bg px-4 sm:px-6 lg:hidden"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="mobile-app-header-row flex h-14 items-center justify-between gap-2">
            <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="apocrypha ase home">
              <BrandMark size={27} knockout="var(--bg)" className="mobile-brand-mark shrink-0" />
              <BrandWordmark primary="apocrypha" size="sm" />
            </Link>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setSwitcherOpen(true)}
                className="mobile-group-switcher inline-flex min-h-9 items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-[11px] font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text"
                aria-label={`Switch group. Current: ${fullGroupLabel}`}
                aria-haspopup="dialog"
              >
                <span>{activeGroup ? compactGroupLabel : "Group"}</span>
                <ChevronDown size={13} className="text-text-muted" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="btn btn-ghost btn-icon"
                aria-label={copy.nav.quickSearch}
              >
                <Search size={17} aria-hidden="true" />
              </button>
              <Link href="/log" className="btn btn-ghost btn-icon" aria-label="Open quick log">
                <NotebookPen size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        {!online ? (
          <div
            ref={offlineRef}
            role="status"
            className="offline-banner sticky z-30 flex items-center justify-center gap-2 border-b border-border bg-surface px-4 py-2 text-xs leading-5 text-text-muted"
          >
            <WifiOff size={13} aria-hidden="true" />
            {copy.nav.offline}
          </div>
        ) : null}

        <main
          id="main"
          tabIndex={isWeekRoute ? -1 : undefined}
          className={cn(
            "mx-auto w-full px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8 xl:px-10",
            routeMaxWidthClass(pathname),
            isWeekRoute && "mobile-week-main"
          )}
        >
          {groupLoading ? (
            <PageLoader />
          ) : needsOnboarding ? (
            <OnboardingView />
          ) : (
            <div key={pathname} ref={routeRef}>
              <MobileRouteFooterContext.Provider value={mobileRouteFooter}>
                {children}
              </MobileRouteFooterContext.Provider>
            </div>
          )}
        </main>
      </div>

      <div className={cn("fixed inset-x-0 bottom-0 z-50 bg-surface lg:hidden", isWeekRoute && "mobile-week-footer")}>
        {isWeekRoute ? <div ref={setMobileRouteFooter} /> : null}
        <nav className="mobile-global-nav border-t border-border bg-surface" aria-label="Mobile navigation">
          <div ref={mobileNavRef} className="relative mx-auto grid max-w-2xl grid-cols-5 pb-[env(safe-area-inset-bottom)]">
            <span
              ref={mobileBarRef}
              className="pointer-events-none invisible absolute left-0 top-0 z-10 h-0.5 w-8 rounded-full bg-accent"
              aria-hidden="true"
            />
            {MOBILE_TABS.map((item) => {
              const active = isRouteActive(pathname, item.href) && !moreOpen;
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
                  <span
                    data-tab-slot-active={active ? "true" : "false"}
                    className="pointer-events-none absolute top-0 h-0.5 w-8"
                    aria-hidden="true"
                  />
                  <Icon size={19} strokeWidth={active ? 2.2 : 1.7} aria-hidden="true" />
                  <span>{mobileLabelMap[item.href] ?? item.label}</span>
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
              <span
                data-tab-slot-active={moreActive || moreOpen ? "true" : "false"}
                className="pointer-events-none absolute top-0 h-0.5 w-8"
                aria-hidden="true"
              />
              <Ellipsis size={20} strokeWidth={1.9} aria-hidden="true" />
              <span>{copy.mobileTabs.more}</span>
            </button>
          </div>
        </nav>
      </div>

      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} eyebrow={fullGroupLabel} title={copy.nav.more}>
        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            setSwitcherOpen(true);
          }}
          className="mb-4 flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-border bg-bg px-3 py-2 text-left transition-colors hover:bg-surface-hover"
        >
          <span className="font-mono text-xs font-medium text-text">{fullGroupLabel}</span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-accent-ink">
            {copy.nav.switchGroup}
            <ChevronDown size={13} aria-hidden="true" />
          </span>
        </button>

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
                <span className="min-w-0 flex-1 text-sm font-medium">{navLabelMap[item.href] ?? item.label}</span>
                <span className="font-mono text-[10px] text-text-muted">{item.index}</span>
              </Link>
            );
          })}
        </div>
        <div className="mt-6 border-t border-border pt-5">
          <p className="eyebrow">{copy.nav.signedIn}</p>
          <div className="mt-2.5 flex items-center gap-3">
            <UserAvatar name={displayName} avatarPath={profile?.avatar_path} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text">{displayName || " "}</p>
              {showEmail && email ? (
                <p className="mt-0.5 truncate font-mono text-[10px] text-text-muted">{email}</p>
              ) : null}
            </div>
            {email ? (
              <button
                type="button"
                onClick={() => setShowEmail((current) => !current)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-hover hover:text-text"
                aria-label={showEmail ? copy.nav.hideEmail : copy.nav.showEmail}
              >
                {showEmail ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className={buttonClass("secondary", "md", "mt-4 w-full")}
            onClick={() => void signOut()}
            disabled={signingOut}
          >
            {signingOut ? <Spinner size={15} /> : <LogOut size={15} aria-hidden="true" />}
            {copy.nav.signOut}
          </button>
        </div>
      </Drawer>

      <GroupSwitcherModal open={switcherOpen} onClose={() => setSwitcherOpen(false)} />
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenGroupSwitcher={() => setSwitcherOpen(true)}
      />
    </div>
  );
}
