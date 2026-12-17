"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, Plus, Shield, Trash2, UserCheck, UserMinus, Users, X } from "lucide-react";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { useOnline } from "@/components/OfflineProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { useToast } from "@/components/ToastProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import {
  assignableRolesFor,
  formatGroupFull,
  GROUP_ROLE_LABEL,
  GROUP_ROLE_TONE
} from "@/lib/groups";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatTimestamp } from "@/lib/time";
import type {
  GroupInviteRow,
  GroupJoinRequestDetailRow,
  GroupMemberDetailRow,
  GroupRole
} from "@/types/db";

const EXPIRY_OPTIONS = [
  { value: "", label: "Never expires" },
  { value: "24", label: "24 hours" },
  { value: "168", label: "7 days" },
  { value: "720", label: "30 days" }
];

const MAX_USE_OPTIONS = [
  { value: "", label: "Unlimited uses" },
  { value: "1", label: "1 use (one-time)" },
  { value: "5", label: "5 uses" },
  { value: "35", label: "35 uses (full group)" },
  { value: "custom", label: "Custom…" }
];

export function SettingsGroup() {
  const { userId, activeGroup, activeRole, isAdmin, canManage } = useGroup();
  const { copy, locale } = useI18n();
  const online = useOnline();
  const { notify } = useToast();

  const [members, setMembers] = useState<GroupMemberDetailRow[]>([]);
  const [invites, setInvites] = useState<GroupInviteRow[]>([]);
  const [requests, setRequests] = useState<GroupJoinRequestDetailRow[]>([]);
  const [showMemberEmails, setShowMemberEmails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [maxUsesPreset, setMaxUsesPreset] = useState("35");
  const [customMaxUses, setCustomMaxUses] = useState("10");
  const [expiresHours, setExpiresHours] = useState("168");
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (!activeGroup) {
        setLoading(false);
        return;
      }
      if (!quiet) {
        setLoading(true);
      }
      setError(null);
      try {
        const supabase = getSupabaseBrowserClient();
        const membersPromise = supabase.rpc("list_group_members", { p_group_id: activeGroup.id });
        const invitesPromise = canManage
          ? supabase
              .from("group_invites")
              .select("*")
              .eq("group_id", activeGroup.id)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [] as GroupInviteRow[], error: null });
        const requestsPromise = canManage
          ? supabase.rpc("list_group_join_requests", { p_group_id: activeGroup.id })
          : Promise.resolve({ data: [] as GroupJoinRequestDetailRow[], error: null });

        const [membersRes, invitesRes, requestsRes] = await Promise.all([
          membersPromise,
          invitesPromise,
          requestsPromise
        ]);

        if (membersRes.error) {
          throw new Error(membersRes.error.message);
        }
        if (invitesRes.error) {
          throw new Error(invitesRes.error.message);
        }
        if (requestsRes.error) {
          throw new Error(requestsRes.error.message);
        }

        setMembers((membersRes.data ?? []) as GroupMemberDetailRow[]);
        setInvites((invitesRes.data ?? []) as GroupInviteRow[]);
        setRequests((requestsRes.data ?? []) as GroupJoinRequestDetailRow[]);
      } catch (loadError) {
        setError(getErrorMessage(loadError));
      } finally {
        if (!quiet) {
          setLoading(false);
        }
      }
    },
    [activeGroup, canManage]
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeGroup || !canManage) {
      return;
    }
    let parsedMaxUses: number | null = null;
    if (maxUsesPreset === "custom") {
      const value = Number(customMaxUses);
      if (!Number.isInteger(value) || value < 1) {
        notify("Max uses must be a whole number >= 1.", "error");
        return;
      }
      parsedMaxUses = value;
    } else if (maxUsesPreset !== "") {
      parsedMaxUses = Number(maxUsesPreset);
    }

    const parsedExpires = expiresHours ? Number(expiresHours) : null;
    setCreatingInvite(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: rpcError } = await supabase.rpc("create_group_invite", {
        p_group_id: activeGroup.id,
        p_max_uses: parsedMaxUses,
        p_expires_in_hours: parsedExpires
      });
      if (rpcError) {
        throw new Error(rpcError.message);
      }
      const created = data as GroupInviteRow;
      notify(`Invite code ${created.code} created.`);
      await load(true);
    } catch (createError) {
      notify(getErrorMessage(createError), "error");
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    setBusyId(inviteId);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: rpcError } = await supabase.rpc("revoke_group_invite", { p_invite_id: inviteId });
      if (rpcError) {
        throw new Error(rpcError.message);
      }
      notify("Invite code revoked.");
      await load(true);
    } catch (revokeError) {
      notify(getErrorMessage(revokeError), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReviewRequest(requestId: string, approve: boolean) {
    setBusyId(requestId);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: rpcError } = await supabase.rpc("review_join_request", {
        p_request_id: requestId,
        p_approve: approve
      });
      if (rpcError) {
        throw new Error(rpcError.message);
      }
      notify(approve ? "Student approved and added to group." : "Join request declined.");
      await load(true);
    } catch (reviewError) {
      notify(getErrorMessage(reviewError), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(targetUserId: string, nextRole: GroupRole) {
    if (!activeGroup) {
      return;
    }
    setBusyId(targetUserId);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: rpcError } = await supabase.rpc("set_member_role", {
        p_group_id: activeGroup.id,
        p_target_user_id: targetUserId,
        p_role: nextRole
      });
      if (rpcError) {
        throw new Error(rpcError.message);
      }
      notify(`Role updated to ${GROUP_ROLE_LABEL[nextRole]}.`);
      await load(true);
    } catch (roleError) {
      notify(getErrorMessage(roleError), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveMember(targetUserId: string, name: string) {
    if (!activeGroup) {
      return;
    }
    setBusyId(targetUserId);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: rpcError } = await supabase.rpc("remove_group_member", {
        p_group_id: activeGroup.id,
        p_target_user_id: targetUserId
      });
      if (rpcError) {
        throw new Error(rpcError.message);
      }
      notify(`${name} removed from the group.`);
      await load(true);
    } catch (removeError) {
      notify(getErrorMessage(removeError), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      notify(`Copied ${code}.`);
      setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), 2000);
    } catch {
      notify("Could not copy to clipboard.", "error");
    }
  }

  if (!activeGroup) {
    return null;
  }

  return (
    <SettingsSection icon={Users} title={copy.settings.groupTitle}>
      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-16 w-full" />
          <div className="skeleton h-24 w-full" />
        </div>
      ) : error ? (
        <div className="space-y-3">
          <FormError message={error} />
          <button type="button" className={buttonClass("secondary", "sm")} onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-bg px-4 py-3">
            <div>
              <p className="eyebrow">{copy.settings.activeGroup}</p>
              <p className="mt-1 font-mono text-sm font-semibold text-text">{formatGroupFull(activeGroup)}</p>
              <p className="mt-0.5 font-mono text-[11px] text-text-muted">
                {copy.settings.groupCode}: {activeGroup.code}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeRole ? (
                <span className={cn("tag", GROUP_ROLE_TONE[activeRole])}>{GROUP_ROLE_LABEL[activeRole]}</span>
              ) : null}
              {isAdmin ? (
                <span className="tag tone-danger">
                  <Shield size={11} aria-hidden="true" />
                  Platform Admin
                </span>
              ) : null}
            </div>
          </div>

          {canManage ? (
            <>
              <div className="border-t border-border pt-5">
                <h3 className="eyebrow flex items-center gap-1.5">
                  <UserCheck size={13} aria-hidden="true" />
                  {copy.settings.pendingRequests} ({requests.length})
                </h3>
                {requests.length === 0 ? (
                  <p className="hint mt-2">{copy.settings.noPendingRequests}</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {requests.map((req) => (
                      <li
                        key={req.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-border bg-bg px-3.5 py-3"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <UserAvatar name={req.display_name} avatarPath={req.avatar_path} size={32} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-text">{req.display_name}</p>
                            {showMemberEmails && req.email ? (
                              <p className="mt-0.5 break-all font-mono text-[11px] text-text-muted">{req.email}</p>
                            ) : null}
                            {req.note ? <p className="mt-1 text-xs text-text-secondary">{req.note}</p> : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            className={buttonClass("primary", "sm")}
                            onClick={() => void handleReviewRequest(req.id, true)}
                            disabled={!online || busyId === req.id}
                          >
                            {busyId === req.id ? <Spinner size={13} /> : <Check size={13} aria-hidden="true" />}
                            {copy.settings.approve}
                          </button>
                          <button
                            type="button"
                            className={buttonClass("ghost", "sm", "btn-icon")}
                            onClick={() => void handleReviewRequest(req.id, false)}
                            disabled={!online || busyId === req.id}
                            aria-label={`Decline ${req.display_name}`}
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-border pt-5">
                <h3 className="eyebrow flex items-center gap-1.5">
                  <KeyRound size={13} aria-hidden="true" />
                  invite codes
                </h3>
                <form onSubmit={(event) => void handleCreateInvite(event)} className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="invite-max-uses" className="label">
                      max uses
                    </label>
                    <select
                      id="invite-max-uses"
                      className="select"
                      value={maxUsesPreset}
                      onChange={(event) => setMaxUsesPreset(event.target.value)}
                      disabled={creatingInvite}
                    >
                      {MAX_USE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {maxUsesPreset === "custom" ? (
                    <div>
                      <label htmlFor="invite-custom-uses" className="label">
                        custom uses
                      </label>
                      <input
                        id="invite-custom-uses"
                        type="number"
                        min={1}
                        max={500}
                        className="input font-mono tabular-nums"
                        value={customMaxUses}
                        onChange={(event) => setCustomMaxUses(event.target.value)}
                        disabled={creatingInvite}
                      />
                    </div>
                  ) : null}
                  <div>
                    <label htmlFor="invite-expiry" className="label">
                      expiry
                    </label>
                    <select
                      id="invite-expiry"
                      className="select"
                      value={expiresHours}
                      onChange={(event) => setExpiresHours(event.target.value)}
                      disabled={creatingInvite}
                    >
                      {EXPIRY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className={buttonClass("primary", "md", "w-full")}
                      disabled={creatingInvite || !online}
                    >
                      {creatingInvite ? <Spinner size={15} /> : <Plus size={15} aria-hidden="true" />}
                      Generate code
                    </button>
                  </div>
                </form>

                {invites.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {invites.map((invite) => {
                      const isRevoked = Boolean(invite.revoked_at);
                      const isExpired = Boolean(invite.expires_at && new Date(invite.expires_at).getTime() < Date.now());
                      const isExhausted = invite.max_uses !== null && invite.uses_count >= invite.max_uses;
                      const inactive = isRevoked || isExpired || isExhausted;
                      return (
                        <li
                          key={invite.id}
                          className={cn(
                            "flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-bg px-3.5 py-2.5",
                            inactive ? "opacity-60" : ""
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <code className="font-mono text-sm font-semibold tracking-wider text-text">
                                {invite.code}
                              </code>
                              {isRevoked ? (
                                <span className="tag tone-danger">revoked</span>
                              ) : isExpired ? (
                                <span className="tag tone-warn">expired</span>
                              ) : isExhausted ? (
                                <span className="tag tone-muted">used up</span>
                              ) : (
                                <span className="tag tone-safe">active</span>
                              )}
                            </div>
                            <p className="mt-1 font-mono text-[11px] text-text-muted">
                              {invite.uses_count} / {invite.max_uses ?? "∞"} uses
                              {invite.expires_at ? ` / expires ${formatTimestamp(invite.expires_at, undefined, locale)}` : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {!inactive ? (
                              <>
                                <button
                                  type="button"
                                  className={buttonClass("secondary", "sm")}
                                  onClick={() => void copyCode(invite.code)}
                                >
                                  {copiedCode === invite.code ? (
                                    <Check size={13} aria-hidden="true" />
                                  ) : (
                                    <Copy size={13} aria-hidden="true" />
                                  )}
                                  {copiedCode === invite.code ? "Copied" : "Copy"}
                                </button>
                                <button
                                  type="button"
                                  className={buttonClass("ghost", "sm", "btn-icon")}
                                  onClick={() => void handleRevokeInvite(invite.id)}
                                  disabled={!online || busyId === invite.id}
                                  aria-label={`Revoke invite ${invite.code}`}
                                >
                                  {busyId === invite.id ? <Spinner size={13} /> : <Trash2 size={14} aria-hidden="true" />}
                                </button>
                              </>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="hint mt-3">No invite codes generated yet.</p>
                )}
              </div>
            </>
          ) : null}

          <div className="border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="eyebrow">
                {copy.settings.members} ({members.length})
              </h3>
              <button
                type="button"
                className={buttonClass("ghost", "sm", "min-h-8 px-2")}
                onClick={() => setShowMemberEmails((current) => !current)}
              >
                {showMemberEmails ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                <span>{showMemberEmails ? copy.settings.hideEmails : copy.settings.showEmails}</span>
              </button>
            </div>
            <ul className="mt-3 space-y-2">
              {members.map((member) => {
                const isSelf = member.user_id === userId;
                const assignable = assignableRolesFor(activeRole, isAdmin, member.role);
                const canRemove =
                  !isSelf &&
                  (isAdmin || (canManage && (member.role === "student" || member.role === "editor")));
                return (
                  <li
                    key={member.user_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-bg px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar name={member.display_name} avatarPath={member.avatar_path} size={32} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium text-text">{member.display_name}</span>
                          {isSelf ? <span className="tag tone-accent">you</span> : null}
                          {member.is_admin ? <span className="tag tone-danger">admin</span> : null}
                        </div>
                        {showMemberEmails && member.email ? (
                          <p className="mt-0.5 break-all font-mono text-[11px] text-text-muted">{member.email}</p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {assignable.length > 0 && !isSelf ? (
                        <select
                          aria-label={`Role for ${member.display_name}`}
                          className="select min-h-9 w-auto py-1 text-xs"
                          value={member.role}
                          onChange={(event) => void handleRoleChange(member.user_id, event.target.value as GroupRole)}
                          disabled={!online || busyId === member.user_id}
                        >
                          {assignable.map((role) => (
                            <option key={role} value={role}>
                              {GROUP_ROLE_LABEL[role]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={cn("tag", GROUP_ROLE_TONE[member.role])}>{GROUP_ROLE_LABEL[member.role]}</span>
                      )}
                      {canRemove ? (
                        <button
                          type="button"
                          className={buttonClass("ghost", "sm", "btn-icon")}
                          onClick={() => void handleRemoveMember(member.user_id, member.display_name)}
                          disabled={!online || busyId === member.user_id}
                          aria-label={`Remove ${member.display_name}`}
                          title={`Remove ${member.display_name}`}
                        >
                          {busyId === member.user_id ? <Spinner size={13} /> : <UserMinus size={14} aria-hidden="true" />}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </SettingsSection>
  );
}
