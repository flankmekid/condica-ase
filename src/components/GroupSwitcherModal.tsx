"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, KeyRound, Plus, Search, Shield, Users } from "lucide-react";
import { useGroup } from "@/components/GroupProvider";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { formatGroupFull, GROUP_ROLE_LABEL, GROUP_ROLE_TONE } from "@/lib/groups";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { BrowseGroupRow } from "@/types/db";
import { createGroupSchema, joinInviteSchema } from "@/lib/validation";

type SwitcherTab = "mine" | "join" | "browse" | "create";

export function GroupSwitcherModal({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { memberships, activeGroup, isAdmin, switching, switchGroup, refreshGroups } = useGroup();
  const online = useOnline();
  const { notify } = useToast();

  const [tab, setTab] = useState<SwitcherTab>("mine");
  const [inviteCode, setInviteCode] = useState("");
  const [query, setQuery] = useState("");
  const [directory, setDirectory] = useState<BrowseGroupRow[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [faculty, setFaculty] = useState("CSIE");
  const [series, setSeries] = useState("Seria ");
  const [groupCode, setGroupCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadDirectory = useCallback(async (search: string) => {
    setLoadingDirectory(true);
    setFormError(null);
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
    if (open && tab === "browse") {
      void loadDirectory(query);
    }
  }, [open, tab, query, loadDirectory]);

  useEffect(() => {
    if (!open) {
      setFormError(null);
      setTab("mine");
    }
  }, [open]);

  async function handleSelectGroup(groupId: string, label: string) {
    if (groupId === activeGroup?.id) {
      onClose();
      return;
    }
    setBusyId(groupId);
    setFormError(null);
    try {
      await switchGroup(groupId);
      notify(`Switched to ${label}.`);
      onClose();
    } catch (switchError) {
      setFormError(getErrorMessage(switchError));
    } finally {
      setBusyId(null);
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
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("join_group_by_invite", { p_code: parsed.data.code });
      if (error) {
        throw new Error(error.message);
      }
      const joined = data as { faculty: string; series: string; group_code: string };
      setInviteCode("");
      notify(`Joined ${formatGroupFull(joined)}.`);
      await refreshGroups();
      onClose();
    } catch (joinError) {
      setFormError(getErrorMessage(joinError));
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestJoin(groupId: string) {
    setBusyId(groupId);
    setFormError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.rpc("request_join_group", { p_group_id: groupId, p_note: null });
      if (error) {
        throw new Error(error.message);
      }
      notify("Join request sent to Șef de grupă.");
      await loadDirectory(query);
    } catch (reqError) {
      setFormError(getErrorMessage(reqError));
    } finally {
      setBusyId(null);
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
    setBusy(true);
    try {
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
      setGroupCode("");
      notify(`Created ${formatGroupFull(created)}.`);
      await refreshGroups();
      onClose();
    } catch (createError) {
      setFormError(getErrorMessage(createError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ASE groups"
      description={
        activeGroup
          ? `Active: ${formatGroupFull(activeGroup)} (${activeGroup.code})`
          : "Switch groups, enter an invite code, or browse ASE."
      }
      size="lg"
    >
      <div className="mb-4 grid grid-cols-4 gap-1.5" role="tablist" aria-label="Group switcher tabs">
        {(
          [
            { id: "mine", label: "My groups", icon: Users },
            { id: "join", label: "Invite", icon: KeyRound },
            { id: "browse", label: "Browse", icon: Search },
            { id: "create", label: "Create", icon: Plus }
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={cn(
                "flex min-h-10 items-center justify-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors",
                active
                  ? "border-accent bg-accent-soft text-text"
                  : "border-border bg-bg text-text-muted hover:bg-surface-hover hover:text-text"
              )}
              onClick={() => {
                setTab(item.id);
                setFormError(null);
              }}
            >
              <Icon size={13} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {formError ? (
        <div className="mb-4">
          <FormError message={formError} />
        </div>
      ) : null}

      {tab === "mine" ? (
        <div className="space-y-2">
          {memberships.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-4 py-5 text-center text-sm text-text-muted">
              You haven&apos;t joined a group yet.
            </p>
          ) : (
            memberships.map(({ group, role }) => {
              const isActive = activeGroup?.id === group.id;
              const isBusy = busyId === group.id || switching;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => void handleSelectGroup(group.id, formatGroupFull(group))}
                  disabled={!online || isBusy}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors",
                    isActive
                      ? "border-accent bg-accent-soft text-text"
                      : "border-border bg-bg text-text-secondary hover:bg-surface-hover hover:text-text"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-text">{formatGroupFull(group)}</span>
                      <span className={cn("tag", GROUP_ROLE_TONE[role])}>{GROUP_ROLE_LABEL[role]}</span>
                      {isAdmin ? <span className="tag tone-danger">Admin</span> : null}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-text-muted">{group.code}</p>
                  </div>
                  <span className="shrink-0">
                    {busyId === group.id ? (
                      <Spinner size={15} />
                    ) : isActive ? (
                      <Check size={16} className="text-accent-ink" aria-hidden="true" />
                    ) : null}
                  </span>
                </button>
              );
            })
          )}
          {isAdmin ? (
            <p className="hint pt-2 flex items-center gap-1.5">
              <Shield size={12} aria-hidden="true" />
              Platform Admin: use the Browse tab to inspect or switch into any ASE group.
            </p>
          ) : null}
        </div>
      ) : null}

      {tab === "join" ? (
        <form onSubmit={(event) => void handleJoinInvite(event)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="switcher-invite-code" className="label">
              invite code
            </label>
            <input
              id="switcher-invite-code"
              className="input font-mono uppercase tracking-wider"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              placeholder="1025-A8F2C1"
              maxLength={40}
              data-autofocus
              disabled={busy}
              required
            />
            <p className="hint">Paste a code generated by a group&apos;s Șef de grupă to join immediately.</p>
          </div>
          <button type="submit" className={buttonClass("primary", "md", "w-full sm:w-auto")} disabled={busy || !online}>
            {busy ? <Spinner size={15} /> : <KeyRound size={15} aria-hidden="true" />}
            Join group
          </button>
        </form>
      ) : null}

      {tab === "browse" ? (
        <div className="space-y-3">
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
              placeholder="Search faculty, series, or group…"
              aria-label="Search ASE groups"
            />
          </div>
          {loadingDirectory ? (
            <div className="space-y-2">
              <div className="skeleton h-14 w-full" />
              <div className="skeleton h-14 w-full" />
            </div>
          ) : directory.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-4 py-5 text-center text-sm text-text-muted">
              No ASE groups match that search.
            </p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {directory.map((group) => {
                const isMember = Boolean(group.my_role);
                const isPending = group.my_request_status === "pending";
                const isActive = activeGroup?.id === group.id;
                return (
                  <li
                    key={group.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-bg px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-text">{formatGroupFull(group)}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-text-muted">
                        {group.code} / {group.member_count} {group.member_count === 1 ? "member" : "members"}
                      </p>
                    </div>
                    {isMember || isAdmin ? (
                      <button
                        type="button"
                        className={buttonClass(isActive ? "primary" : "secondary", "sm")}
                        onClick={() => void handleSelectGroup(group.id, formatGroupFull(group))}
                        disabled={!online || busyId === group.id}
                      >
                        {busyId === group.id ? <Spinner size={13} /> : null}
                        {isActive ? "Active" : "Open"}
                      </button>
                    ) : isPending ? (
                      <span className="tag tone-warn">pending</span>
                    ) : (
                      <button
                        type="button"
                        className={buttonClass("secondary", "sm")}
                        onClick={() => void handleRequestJoin(group.id)}
                        disabled={!online || busyId === group.id}
                      >
                        {busyId === group.id ? <Spinner size={13} /> : null}
                        Request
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
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="switcher-faculty" className="label">
                faculty
              </label>
              <input
                id="switcher-faculty"
                className="input"
                value={faculty}
                onChange={(event) => setFaculty(event.target.value)}
                placeholder="CSIE"
                maxLength={40}
                disabled={busy}
                required
              />
            </div>
            <div>
              <label htmlFor="switcher-series" className="label">
                series
              </label>
              <input
                id="switcher-series"
                className="input"
                value={series}
                onChange={(event) => setSeries(event.target.value)}
                placeholder="Seria F"
                maxLength={40}
                disabled={busy}
                required
              />
            </div>
            <div>
              <label htmlFor="switcher-group-code" className="label">
                group
              </label>
              <input
                id="switcher-group-code"
                className="input font-mono"
                value={groupCode}
                onChange={(event) => setGroupCode(event.target.value)}
                placeholder="1026"
                maxLength={30}
                disabled={busy}
                required
              />
            </div>
          </div>
          <p className="hint">You will become this group&apos;s Șef de grupă and can invite classmates right away.</p>
          <button type="submit" className={buttonClass("primary", "md", "w-full sm:w-auto")} disabled={busy || !online}>
            {busy ? <Spinner size={15} /> : <Plus size={15} aria-hidden="true" />}
            Create group
          </button>
        </form>
      ) : null}
    </Modal>
  );
}
