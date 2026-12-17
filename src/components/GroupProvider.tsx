"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import { canBroadcastSeries, canEditTimetable, canManageGroup } from "@/lib/groups";
import { getErrorMessage } from "@/lib/errors";
import { loadUserGroupState, type UserGroupMembership } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { GroupRole, GroupRow, ProfileRow } from "@/types/db";

export type GroupContextValue = {
  userId: string | null;
  email: string;
  profile: ProfileRow | null;
  memberships: UserGroupMembership[];
  activeGroup: GroupRow | null;
  activeRole: GroupRole | null;
  isAdmin: boolean;
  canEdit: boolean;
  canManage: boolean;
  canBroadcast: boolean;
  loading: boolean;
  switching: boolean;
  error: string | null;
  refreshGroups: () => Promise<void>;
  switchGroup: (groupId: string) => Promise<void>;
};

const GroupContext = createContext<GroupContextValue | null>(null);

export function GroupProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [memberships, setMemberships] = useState<UserGroupMembership[]>([]);
  const [activeGroup, setActiveGroup] = useState<GroupRow | null>(null);
  const [activeRole, setActiveRole] = useState<GroupRole | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const state = await loadUserGroupState(supabase);
      setUserId(state.user.id);
      setEmail(state.user.email ?? "");
      setProfile(state.profile);
      setMemberships(state.memberships);
      setActiveGroup(state.activeGroup);
      setActiveRole(state.activeRole);
      setIsAdmin(state.isAdmin);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ displayName?: string; avatarPath?: string | null }>).detail;
      if (!detail) {
        return;
      }
      setProfile((current) => {
        if (!current) {
          return current;
        }
        return {
          ...current,
          display_name: detail.displayName ?? current.display_name,
          avatar_path: detail.avatarPath !== undefined ? detail.avatarPath : current.avatar_path
        };
      });
    };
    window.addEventListener("condica:profile-updated", handleProfileUpdated);
    return () => window.removeEventListener("condica:profile-updated", handleProfileUpdated);
  }, []);

  const switchGroup = useCallback(
    async (groupId: string) => {
      setSwitching(true);
      try {
        const supabase = getSupabaseBrowserClient();
        const { error: rpcError } = await supabase.rpc("switch_active_group", { p_group_id: groupId });
        if (rpcError) {
          throw new Error(rpcError.message);
        }
        await load(true);
      } finally {
        setSwitching(false);
      }
    },
    [load]
  );

  const refreshGroups = useCallback(async () => {
    await load(true);
  }, [load]);

  const value = useMemo<GroupContextValue>(
    () => ({
      userId,
      email,
      profile,
      memberships,
      activeGroup,
      activeRole,
      isAdmin,
      canEdit: canEditTimetable(activeRole, isAdmin),
      canManage: canManageGroup(activeRole, isAdmin),
      canBroadcast: canBroadcastSeries(activeRole, isAdmin),
      loading,
      switching,
      error,
      refreshGroups,
      switchGroup
    }),
    [
      userId,
      email,
      profile,
      memberships,
      activeGroup,
      activeRole,
      isAdmin,
      loading,
      switching,
      error,
      refreshGroups,
      switchGroup
    ]
  );

  return <GroupContext.Provider value={value}>{children}</GroupContext.Provider>;
}

export function useGroup(): GroupContextValue {
  const ctx = useContext(GroupContext);
  if (!ctx) {
    throw new Error("useGroup must be used inside GroupProvider.");
  }
  return ctx;
}
