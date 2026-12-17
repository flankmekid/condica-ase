"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, KeyRound, Languages, Plus, Search, Shield, Users } from "lucide-react";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { useMotion } from "@/components/MotionProvider";
import { useOnline } from "@/components/OfflineProvider";
import type { LanguageMode } from "@/lib/i18n";
import { gsap, MOTION, useGSAP } from "@/lib/motion";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { formatGroupFull } from "@/lib/groups";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { BrowseGroupRow } from "@/types/db";
import { createGroupSchema, joinInviteSchema, profileSchema } from "@/lib/validation";

type OnboardingTab = "invite" | "browse" | "create";

const TAB_INDEX: Record<OnboardingTab, number> = {
  invite: 0,
  browse: 1,
  create: 2
};

export function OnboardingView() {
  const { userId, profile, refreshGroups } = useGroup();
  const { mode: langMode, setMode: setLangMode, copy } = useI18n();
  const { reducedMotion } = useMotion();
  const online = useOnline();
  const { notify } = useToast();

  const rootRef = useRef<HTMLDivElement>(null);
  const tabPanelRef = useRef<HTMLElement>(null);
  const tabDirRef = useRef<number>(0);
  const tabMountedRef = useRef(false);

  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [nameSaved, setNameSaved] = useState(false);
  const [savingName, setSavingName] = useState(false);

  const [tab, setTab] = useState<OnboardingTab>("invite");
  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);

  const [query, setQuery] = useState("");
  const [directory, setDirectory] = useState<BrowseGroupRow[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [requestNote, setRequestNote] = useState("");
  const [requestingGroupId, setRequestingGroupId] = useState<string | null>(null);

  const [faculty, setFaculty] = useState("CSIE");
  const [series, setSeries] = useState("Seria ");
  const [groupCode, setGroupCode] = useState("");
  const [creating, setCreating] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);

  function selectTab(next: OnboardingTab) {
    tabDirRef.current = TAB_INDEX[next] > TAB_INDEX[tab] ? 1 : -1;
    setTab(next);
    setFormError(null);
  }

  useGSAP(
    () => {
      if (!rootRef.current || reducedMotion) {
        return;
      }
      gsap.from("[data-onboard-reveal]", {
        opacity: 0,
        y: 12,
        duration: MOTION.duration.editorial,
        ease: MOTION.ease.editorial,
        stagger: MOTION.stagger.section,
        clearProps: "opacity,transform"
      });
    },
    { scope: rootRef, dependencies: [reducedMotion] }
  );

  useGSAP(
    () => {
      if (!tabMountedRef.current) {
        tabMountedRef.current = true;
        return;
      }
      if (!tabPanelRef.current || reducedMotion) {
        return;
      }
      const dir = tabDirRef.current || 1;
      gsap.fromTo(
        tabPanelRef.current,
        { opacity: 0, x: dir * 20 },
        {
          opacity: 1,
          x: 0,
          duration: MOTION.duration.ui,
          ease: MOTION.ease.ui,
          clearProps: "opacity,transform"
        }
      );
    },
    { dependencies: [tab, reducedMotion] }
  );

  useEffect(() => {
    if (profile?.display_name && !displayName) {
      setDisplayName(profile.display_name);
    }
  }, [profile?.display_name, displayName]);

  const loadDirectory = useCallback(async (search: string) => {
    setLoadingDirectory(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("browse_groups", { p_query: search.trim() || null });
      if (error) {
        throw new Error(error.message);
      }
      setDirectory((data ?? []) as BrowseGroupRow[]);
    } catch (loadError) {
      setFormError(getErrorMessage(loadError));
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "browse") {
      void loadDirectory(query);
    }
  }, [tab, query, loadDirectory]);

  async function saveNameIfNeeded() {
    if (!userId || !displayName.trim() || displayName.trim() === profile?.display_name) {
      return;
    }
    const parsed = profileSchema.safeParse({ display_name: displayName });
    if (!parsed.success) {
      return;
    }
    setSavingName(true);
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.from("profiles").update({ display_name: parsed.data.display_name }).eq("id", userId);
      setNameSaved(true);
    } finally {
      setSavingName(false);
    }
  }

  async function handleJoinInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = joinInviteSchema.safeParse({ code: inviteCode });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Enter an invite code.");
      return;
    }
    setJoining(true);
    try {
      await saveNameIfNeeded();
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("join_group_by_invite", { p_code: parsed.data.code });
      if (error) {
        throw new Error(error.message);
      }
      const joined = data as { faculty: string; series: string; group_code: string };
      notify(`Joined ${formatGroupFull(joined)}.`);
      await refreshGroups();
    } catch (joinError) {
      setFormError(getErrorMessage(joinError));
    } finally {
      setJoining(false);
    }
  }

  async function handleRequestJoin(groupId: string) {
    setFormError(null);
    setRequestingGroupId(groupId);
    try {
      await saveNameIfNeeded();
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.rpc("request_join_group", {
        p_group_id: groupId,
        p_note: requestNote.trim() || null
      });
      if (error) {
        throw new Error(error.message);
      }
      notify("Join request sent to the group's Șef de grupă.");
      await loadDirectory(query);
    } catch (requestError) {
      setFormError(getErrorMessage(requestError));
    } finally {
      setRequestingGroupId(null);
    }
  }

  async function handleCreateGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = createGroupSchema.safeParse({
      faculty,
      series,
      group_code: groupCode
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the group details.");
      return;
    }
    setCreating(true);
    try {
      await saveNameIfNeeded();
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("create_group", {
        p_faculty: parsed.data.faculty,
        p_series: parsed.data.series,
        p_group_code: parsed.data.group_code
      });
      if (error) {
        throw new Error(error.message);
      }
      const created = data as { faculty: string; series: string; group_code: string };
      notify(`Created ${formatGroupFull(created)} as Șef de grupă.`);
      await refreshGroups();
    } catch (createError) {
      setFormError(getErrorMessage(createError));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div ref={rootRef} className="mx-auto max-w-2xl py-4 sm:py-8">
      <div data-onboard-reveal className="section-heading">
        <span className="index">00</span>
        <span>welcome / onboarding</span>
      </div>
      <h1 data-onboard-reveal className="mt-2 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-text sm:text-4xl">
        Pick your ASE group.
      </h1>
      <p data-onboard-reveal className="mt-3 text-sm leading-6 text-text-muted">
        Join your classmates with an invite code, request access from the ASE directory, or start a new group if you are
        your group&apos;s <span className="text-text-secondary">Șef de grupă</span>.
      </p>

      <section data-onboard-reveal className="panel mt-6 p-5">
        <label htmlFor="onboarding-display-name" className="label">
          your name
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="onboarding-display-name"
            className="input flex-1"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setNameSaved(false);
            }}
            placeholder="Prenume Nume"
            maxLength={80}
            disabled={savingName}
          />
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={() => void saveNameIfNeeded()}
            disabled={savingName || !online || !displayName.trim() || displayName.trim() === profile?.display_name}
          >
            {savingName ? <Spinner size={14} /> : nameSaved ? <Check size={14} /> : null}
            {nameSaved ? "Saved" : "Save name"}
          </button>
        </div>
        <p className="hint">Shown to your Șef de grupă on join requests and beside wiki resource contributions.</p>
        <div className="mt-4 border-t border-border pt-4">
          <p className="label flex items-center gap-1.5">
            <Languages size={12} aria-hidden="true" />
            {copy.settings.language}
          </p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label={copy.settings.language}>
            {(
              [
                { value: "hybrid", title: copy.settings.langHybrid, sub: copy.settings.langHybridSub },
                { value: "en", title: copy.settings.langEn, sub: copy.settings.langEnSub },
                { value: "ro", title: copy.settings.langRo, sub: copy.settings.langRoSub }
              ] as Array<{ value: LanguageMode; title: string; sub: string }>
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={langMode === option.value}
                className={cn(
                  "flex min-h-14 flex-col items-start justify-between rounded-md border p-2 text-left transition-colors",
                  langMode === option.value
                    ? "border-accent bg-accent-soft text-text"
                    : "border-border bg-bg text-text-muted hover:bg-surface-hover hover:text-text"
                )}
                onClick={() => setLangMode(option.value)}
              >
                <span className="text-xs font-semibold leading-4">{option.title}</span>
                <span className="mt-1 font-mono text-[10px] leading-3 text-text-muted">{option.sub}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div data-onboard-reveal className="mt-6 grid grid-cols-3 gap-2" role="tablist" aria-label="Onboarding options">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "invite"}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:text-sm",
            tab === "invite"
              ? "border-accent bg-accent-soft text-text"
              : "border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text"
          )}
          onClick={() => selectTab("invite")}
        >
          <KeyRound size={15} aria-hidden="true" />
          <span>Invite code</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "browse"}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:text-sm",
            tab === "browse"
              ? "border-accent bg-accent-soft text-text"
              : "border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text"
          )}
          onClick={() => selectTab("browse")}
        >
          <Users size={15} aria-hidden="true" />
          <span>Browse groups</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "create"}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:text-sm",
            tab === "create"
              ? "border-accent bg-accent-soft text-text"
              : "border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text"
          )}
          onClick={() => selectTab("create")}
        >
          <Shield size={15} aria-hidden="true" />
          <span>Șef de grupă</span>
        </button>
      </div>

      <section ref={tabPanelRef} data-onboard-reveal className="panel mt-4 p-5 sm:p-6">
        {tab === "invite" ? (
          <form onSubmit={(event) => void handleJoinInvite(event)} className="space-y-4" noValidate>
            <div>
              <h2 className="text-base font-semibold text-text">Join with an invite code</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Ask your Șef de grupă for the group invite code. You&apos;ll join as a student immediately with your own
                private attendance ledger, personal grades, and bursă tracker.
              </p>
            </div>
            <div>
              <label htmlFor="onboarding-invite-code" className="label">
                invite code
              </label>
              <input
                id="onboarding-invite-code"
                className="input font-mono uppercase tracking-wider"
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
                placeholder="1025-A8F2C1"
                maxLength={40}
                disabled={joining}
                required
              />
            </div>
            {formError ? <FormError message={formError} /> : null}
            <button type="submit" className={buttonClass("primary", "md", "w-full sm:w-auto")} disabled={joining || !online}>
              {joining ? <Spinner size={15} /> : <KeyRound size={15} aria-hidden="true" />}
              Join group
            </button>
          </form>
        ) : null}

        {tab === "browse" ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-text">Browse ASE groups</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Search by faculty, series, or group number and send a join request to the group&apos;s Șef de grupă.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="input pl-9"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="CSIE, Seria F, 1025…"
                  aria-label="Search ASE groups"
                />
              </div>
              <input
                className="input"
                value={requestNote}
                onChange={(event) => setRequestNote(event.target.value)}
                placeholder="Optional note (e.g. Subgrupa 1)"
                maxLength={300}
                aria-label="Optional note for Șef de grupă"
              />
            </div>
            {formError ? <FormError message={formError} /> : null}
            {loadingDirectory ? (
              <div className="space-y-2">
                <div className="skeleton h-14 w-full" />
                <div className="skeleton h-14 w-full" />
              </div>
            ) : directory.length === 0 ? (
              <p className="rounded-md border border-dashed border-border px-4 py-5 text-center text-sm text-text-muted">
                No matching groups yet. Switch to the <strong className="text-text">Șef de grupă</strong> tab to create
                yours.
              </p>
            ) : (
              <ul className="space-y-2">
                {directory.map((group) => {
                  const pending = group.my_request_status === "pending";
                  const busy = requestingGroupId === group.id;
                  return (
                    <li
                      key={group.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-bg px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-text">{formatGroupFull(group)}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-text-muted">
                          {group.code} / {group.member_count} {group.member_count === 1 ? "member" : "members"}
                        </p>
                      </div>
                      {pending ? (
                        <span className="tag tone-warn">request pending</span>
                      ) : (
                        <button
                          type="button"
                          className={buttonClass("secondary", "sm")}
                          onClick={() => void handleRequestJoin(group.id)}
                          disabled={!online || busy}
                        >
                          {busy ? <Spinner size={13} /> : null}
                          Request to join
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {tab === "create" ? (
          <form onSubmit={(event) => void handleCreateGroup(event)} className="space-y-4" noValidate>
            <div>
              <h2 className="text-base font-semibold text-text">Create a new ASE group</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                You will start as <strong className="text-text">Șef de grupă</strong>: you can set up the timetable,
                generate invite codes, approve classmates, and promote co-editors.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="create-group-faculty" className="label">
                  faculty
                </label>
                <input
                  id="create-group-faculty"
                  className="input"
                  value={faculty}
                  onChange={(event) => setFaculty(event.target.value)}
                  placeholder="CSIE"
                  maxLength={40}
                  disabled={creating}
                  required
                />
              </div>
              <div>
                <label htmlFor="create-group-series" className="label">
                  series
                </label>
                <input
                  id="create-group-series"
                  className="input"
                  value={series}
                  onChange={(event) => setSeries(event.target.value)}
                  placeholder="Seria F"
                  maxLength={40}
                  disabled={creating}
                  required
                />
              </div>
              <div>
                <label htmlFor="create-group-code" className="label">
                  group number
                </label>
                <input
                  id="create-group-code"
                  className="input font-mono"
                  value={groupCode}
                  onChange={(event) => setGroupCode(event.target.value)}
                  placeholder="1025"
                  maxLength={30}
                  disabled={creating}
                  required
                />
              </div>
            </div>
            {formError ? <FormError message={formError} /> : null}
            <button type="submit" className={buttonClass("primary", "md", "w-full sm:w-auto")} disabled={creating || !online}>
              {creating ? <Spinner size={15} /> : <Plus size={15} aria-hidden="true" />}
              Create group as Șef de grupă
            </button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
