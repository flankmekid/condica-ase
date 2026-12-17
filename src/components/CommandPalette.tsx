"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  GraduationCap,
  History,
  Languages,
  MapPin,
  Moon,
  NotebookPen,
  Search,
  Settings,
  Sun,
  Users,
  X,
  type LucideIcon
} from "lucide-react";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { cn, Spinner } from "@/components/ui";
import type { LanguageMode } from "@/lib/i18n";
import { loadScheduleContext, type ScheduleContext } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { RoomRow } from "@/types/db";

type CommandItem = {
  id: string;
  group: "pages" | "subjects" | "rooms" | "actions";
  label: string;
  sublabel?: string;
  index?: string;
  color?: string;
  icon: LucideIcon;
  keywords: string;
  onSelect: () => void;
};

const LANGUAGE_CYCLE: LanguageMode[] = ["hybrid", "en", "ro"];

export function CommandPalette({
  open,
  onClose,
  onOpenGroupSwitcher
}: {
  open: boolean;
  onClose: () => void;
  onOpenGroupSwitcher: () => void;
}) {
  const router = useRouter();
  const { activeGroup, userId } = useGroup();
  const { copy, mode, setMode } = useI18n();
  const groupId = activeGroup?.id ?? null;

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [loadedGroupId, setLoadedGroupId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [previewRoom, setPreviewRoom] = useState<RoomRow | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setQuery("");
      setActiveIndex(0);
      setPreviewRoom(null);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus({ preventScroll: true });
      previousFocusRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open || !groupId || !userId || loadedGroupId === groupId) {
      return;
    }
    let cancelled = false;
    setLoadingData(true);
    const supabase = getSupabaseBrowserClient();
    loadScheduleContext(supabase, userId, groupId)
      .then((data) => {
        if (!cancelled) {
          setContext(data);
          setLoadedGroupId(groupId);
        }
      })
      .catch(() => {
        // Command palette still works for navigation & actions even if offline
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingData(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, groupId, userId, loadedGroupId]);

  const items = useMemo<CommandItem[]>(() => {
    const navigate = (href: string) => {
      onClose();
      router.push(href);
    };

    const toggleTheme = () => {
      const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      const next = current === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem("condica-theme", next);
      } catch {
        // ignore storage errors
      }
      onClose();
    };

    const cycleLanguage = () => {
      const idx = LANGUAGE_CYCLE.indexOf(mode);
      const next = LANGUAGE_CYCLE[(idx + 1) % LANGUAGE_CYCLE.length];
      setMode(next);
      onClose();
    };

    const pages: CommandItem[] = [
      { id: "page:today", group: "pages", index: "01", label: copy.nav.today, sublabel: "/", icon: CalendarDays, keywords: "today astazi agenda acasa home", onSelect: () => navigate("/") },
      { id: "page:week", group: "pages", index: "02", label: copy.nav.week, sublabel: "/week", icon: CalendarRange, keywords: "week saptamana orar timetable schedule", onSelect: () => navigate("/week") },
      { id: "page:attendance", group: "pages", index: "03", label: copy.nav.attendance, sublabel: "/attendance", icon: BarChart3, keywords: "attendance prezente condica combo skips", onSelect: () => navigate("/attendance") },
      { id: "page:exams", group: "pages", index: "04", label: copy.nav.exams, sublabel: "/exams", icon: GraduationCap, keywords: "exams sesiune partial note grades calculator bursa", onSelect: () => navigate("/exams") },
      { id: "page:rooms", group: "pages", index: "05", label: copy.nav.rooms, sublabel: "/rooms", icon: Building2, keywords: "rooms sali cladire building", onSelect: () => navigate("/rooms") },
      { id: "page:subjects", group: "pages", index: "06", label: copy.nav.subjects, sublabel: "/subjects", icon: BookOpen, keywords: "subjects materii cursuri resurse links", onSelect: () => navigate("/subjects") },
      { id: "page:history", group: "pages", index: "07", label: copy.nav.history, sublabel: "/history", icon: History, keywords: "history istoric audit changes modificari", onSelect: () => navigate("/history") },
      { id: "page:settings", group: "pages", index: "08", label: copy.nav.settings, sublabel: "/settings", icon: Settings, keywords: "settings setari profil grupa calendar", onSelect: () => navigate("/settings") },
      { id: "page:log", group: "pages", index: "log", label: copy.nav.quickLog, sublabel: "/log", icon: NotebookPen, keywords: "quick log prezenta dovada proof note", onSelect: () => navigate("/log") }
    ];

    const subjects: CommandItem[] = (context?.subjects ?? []).map((subject) => ({
      id: `subject:${subject.id}`,
      group: "subjects",
      label: subject.name,
      sublabel: [
        subject.short_name,
        subject.ects_credits !== null ? `${subject.ects_credits} ECTS` : null,
        subject.professor_name
      ]
        .filter(Boolean)
        .join(" · "),
      color: subject.color,
      icon: BookOpen,
      keywords: [subject.name, subject.short_name, subject.professor_name].filter(Boolean).join(" ").toLowerCase(),
      onSelect: () => navigate("/subjects")
    }));

    const rooms: CommandItem[] = (context?.rooms ?? []).map((room) => ({
      id: `room:${room.id}`,
      group: "rooms",
      label: room.code,
      sublabel: [room.building, room.floor ? `${copy.rooms.floor} ${room.floor}` : null].filter(Boolean).join(" · ") || copy.rooms.buildingUnset,
      icon: MapPin,
      keywords: [room.code, room.building, room.floor, room.address, room.notes].filter(Boolean).join(" ").toLowerCase(),
      onSelect: () => setPreviewRoom(room)
    }));

    const isLight = typeof document !== "undefined" && document.documentElement.dataset.theme === "light";
    const actions: CommandItem[] = [
      {
        id: "action:group",
        group: "actions",
        label: copy.command.switchGroup,
        icon: Users,
        keywords: "switch group schimba grupa serie csie",
        onSelect: () => {
          onClose();
          onOpenGroupSwitcher();
        }
      },
      {
        id: "action:theme",
        group: "actions",
        label: copy.command.toggleTheme,
        icon: isLight ? Moon : Sun,
        keywords: "theme dark light tema intunecat luminos",
        onSelect: toggleTheme
      },
      {
        id: "action:lang",
        group: "actions",
        label: copy.command.switchLanguage,
        sublabel: mode.toUpperCase(),
        icon: Languages,
        keywords: "language limba romana english hybrid",
        onSelect: cycleLanguage
      }
    ];

    return [...pages, ...subjects, ...rooms, ...actions];
  }, [context, copy, mode, onClose, onOpenGroupSwitcher, router, setMode]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return items.filter((item) => item.group === "pages" || item.group === "actions");
    }
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(needle) ||
        (item.sublabel?.toLowerCase().includes(needle) ?? false) ||
        item.keywords.includes(needle)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (previewRoom) {
          setPreviewRoom(null);
          window.requestAnimationFrame(() => inputRef.current?.focus());
        } else {
          onClose();
        }
        return;
      }
      if (previewRoom) {
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => (filtered.length > 0 ? (current + 1) % filtered.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) => (filtered.length > 0 ? (current - 1 + filtered.length) % filtered.length : 0));
      } else if (event.key === "Enter" && filtered[activeIndex]) {
        event.preventDefault();
        filtered[activeIndex].onSelect();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIndex, onClose, previewRoom]);

  if (!open) {
    return null;
  }

  const groupLabels: Record<CommandItem["group"], string> = {
    pages: copy.command.pagesGroup,
    subjects: copy.command.subjectsGroup,
    rooms: copy.command.roomsGroup,
    actions: copy.command.actionsGroup
  };

  const sections: Array<{ group: CommandItem["group"]; entries: Array<{ item: CommandItem; flatIndex: number }> }> = [];
  let flatIndex = 0;
  for (const group of ["pages", "subjects", "rooms", "actions"] as const) {
    const matching = filtered.filter((item) => item.group === group);
    if (matching.length > 0) {
      sections.push({
        group,
        entries: matching.map((item) => ({ item, flatIndex: flatIndex++ }))
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={copy.nav.quickSearch}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-3">
          <Search size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setPreviewRoom(null);
              setQuery(event.target.value);
            }}
            placeholder={copy.command.placeholder}
            className="w-full bg-transparent text-sm text-text placeholder:text-text-muted focus:outline-none"
            aria-label={copy.command.placeholder}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
          />
          {loadingData ? <Spinner size={14} className="shrink-0 text-text-muted" /> : null}
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-hover hover:text-text"
            aria-label="Close"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {previewRoom ? (
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">{copy.rooms.roomOne}</p>
                <h2 className="mt-1 font-mono text-2xl font-semibold text-text">{previewRoom.code}</h2>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onClose();
                  router.push("/rooms");
                }}
              >
                {copy.rooms.title}
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 space-y-1.5 text-sm text-text-secondary">
              <p>{previewRoom.building || copy.rooms.buildingUnset}</p>
              <p>{previewRoom.floor ? `${copy.rooms.floor} ${previewRoom.floor}` : copy.rooms.floorUnset}</p>
              {previewRoom.address ? <p>{previewRoom.address}</p> : null}
              {previewRoom.notes ? <p className="border-t border-border pt-2 text-text-muted">{previewRoom.notes}</p> : null}
            </div>
            <button
              type="button"
              className="mt-4 text-xs font-medium text-accent-ink hover:underline"
              onClick={() => {
                setPreviewRoom(null);
                window.requestAnimationFrame(() => inputRef.current?.focus());
              }}
            >
              ← Back to search
            </button>
          </div>
        ) : (
          <div id="command-palette-list" role="listbox" className="max-h-[55vh] overflow-y-auto p-2">
            {sections.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-text-muted">{copy.command.empty}</p>
            ) : (
              sections.map((section) => (
                <div key={section.group} className="mb-2 last:mb-0">
                  <p className="px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-text-muted">
                    {groupLabels[section.group]}
                  </p>
                  <div className="space-y-0.5">
                    {section.entries.map(({ item, flatIndex: idx }) => {
                      const Icon = item.icon;
                      const selected = idx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={item.onSelect}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                            selected ? "bg-surface-hover text-text" : "text-text-secondary hover:bg-surface-hover hover:text-text"
                          )}
                        >
                          {item.index ? (
                            <span className="w-6 shrink-0 font-mono text-[11px] tabular-nums text-text-muted">
                              {item.index}
                            </span>
                          ) : item.color ? (
                            <span
                              className="mx-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: item.color }}
                              aria-hidden="true"
                            />
                          ) : (
                            <Icon size={15} className="mx-0.5 shrink-0 text-text-muted" aria-hidden="true" />
                          )}
                          <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                          {item.sublabel ? (
                            <span className="max-w-[45%] truncate font-mono text-[11px] text-text-muted">
                              {item.sublabel}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border bg-bg px-3.5 py-2 font-mono text-[11px] text-text-muted">
          <span>{copy.command.shortcutHint}</span>
        </div>
      </div>
    </div>
  );
}
