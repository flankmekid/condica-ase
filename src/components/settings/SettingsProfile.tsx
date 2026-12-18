"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Eye, EyeOff, Languages, Moon, Save, Sun, SunMoon, Trash2, UserRound } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { useOnline } from "@/components/OfflineProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { useToast } from "@/components/ToastProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { removeProfileAvatar, uploadProfileAvatar } from "@/lib/avatars";
import { getErrorMessage } from "@/lib/errors";
import type { LanguageMode } from "@/lib/i18n";
import { getAuthenticatedUser, loadProfile } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { profileSchema } from "@/lib/validation";

export function SettingsProfile() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { mode: langMode, setMode: setLangMode, copy } = useI18n();
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const profile = await loadProfile(supabase, user.id);
      setUserId(user.id);
      setEmail(user.email ?? "");
      setDisplayName(profile?.display_name ?? "");
      setAvatarPath(profile?.avatar_path ?? null);
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);

  function applyTheme(next: "dark" | "light") {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("condica-theme", next);
    } catch (error) {
      void error;
    }
  }

  async function handleAvatarSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !userId || !online) {
      return;
    }
    setUploadingAvatar(true);
    setFormError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const nextPath = await uploadProfileAvatar(supabase, userId, file, avatarPath);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: nextPath })
        .eq("id", userId);
      if (error) {
        throw new Error(error.message);
      }
      setAvatarPath(nextPath);
      window.dispatchEvent(
        new CustomEvent("condica:profile-updated", { detail: { avatarPath: nextPath } })
      );
      notify("Profile picture updated.");
    } catch (uploadError) {
      setFormError(getErrorMessage(uploadError));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!userId || !avatarPath || !online) {
      return;
    }
    setUploadingAvatar(true);
    setFormError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: null })
        .eq("id", userId);
      if (error) {
        throw new Error(error.message);
      }
      await removeProfileAvatar(supabase, avatarPath);
      setAvatarPath(null);
      window.dispatchEvent(
        new CustomEvent("condica:profile-updated", { detail: { avatarPath: null } })
      );
      notify("Profile picture removed.");
    } catch (removeError) {
      setFormError(getErrorMessage(removeError));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!userId) {
      setFormError("Your session is missing. Sign in again.");
      return;
    }
    const parsed = profileSchema.safeParse({ display_name: displayName });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Add a display name.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("profiles")
        .update({ display_name: parsed.data.display_name })
        .eq("id", userId)
        .select("id")
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      if (!data) {
        throw new Error("Your profile row could not be found.");
      }
      setDisplayName(parsed.data.display_name);
      window.dispatchEvent(
        new CustomEvent("condica:profile-updated", { detail: { displayName: parsed.data.display_name } })
      );
      notify("Display name updated.");
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <SettingsSection icon={UserRound} title={copy.settings.profileTitle}>
        {loading ? (
          <div className="space-y-4">
            <div className="skeleton h-14 w-full" />
            <div className="skeleton h-11 w-full" />
            <div className="skeleton h-11 w-32" />
          </div>
        ) : loadError ? (
          <div className="space-y-3">
            <FormError message={loadError} />
            <button type="button" className={buttonClass("secondary", "sm")} onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : (
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4" noValidate>
            <div>
              <p className="label">{copy.settings.avatarLabel}</p>
              <div className="flex flex-wrap items-center gap-3">
                <UserAvatar name={displayName} avatarPath={avatarPath} size={52} />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => void handleAvatarSelect(event)}
                  disabled={uploadingAvatar || !online}
                />
                <button
                  type="button"
                  className={buttonClass("secondary", "sm")}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar || !online}
                >
                  {uploadingAvatar ? <Spinner size={13} /> : <Camera size={14} aria-hidden="true" />}
                  {avatarPath ? copy.settings.changePhoto : copy.settings.uploadPhoto}
                </button>
                {avatarPath ? (
                  <button
                    type="button"
                    className={buttonClass("ghost", "sm")}
                    onClick={() => void handleRemoveAvatar()}
                    disabled={uploadingAvatar || !online}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    {copy.settings.removePhoto}
                  </button>
                ) : null}
              </div>
            </div>

            <div>
              <label htmlFor="settings-display-name" className="label">
                {copy.settings.displayName}
              </label>
              <input
                id="settings-display-name"
                className="input"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Andrei Popescu"
                maxLength={80}
                disabled={saving}
                required
              />
            </div>

            <div>
              <p className="label">{copy.settings.studentEmail}</p>
              <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-bg px-3 py-2">
                <span className="min-w-0 truncate font-mono text-xs text-text-muted">
                  {showEmail ? email || "—" : "••••••••@stud.ase.ro"}
                </span>
                <button
                  type="button"
                  className={buttonClass("ghost", "sm", "min-h-8 shrink-0 px-2")}
                  onClick={() => setShowEmail((current) => !current)}
                  aria-label={showEmail ? copy.nav.hideEmail : copy.nav.showEmail}
                >
                  {showEmail ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                  <span>{showEmail ? copy.nav.hideEmail : copy.nav.showEmail}</span>
                </button>
              </div>
            </div>

            {formError ? <FormError message={formError} /> : null}
            <button type="submit" className={buttonClass("primary")} disabled={saving || !online}>
              {saving ? <Spinner /> : <Save size={15} aria-hidden="true" />}
              {copy.settings.saveProfile}
            </button>
          </form>
        )}
      </SettingsSection>

      <SettingsSection icon={SunMoon} id="appearance" title={copy.settings.appearanceTitle}>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Theme">
          <button
            type="button"
            aria-pressed={theme === "dark"}
            className={cn(
              "flex min-h-20 flex-col items-start justify-between gap-2 rounded-md border p-3 text-left transition-colors",
              theme === "dark"
                ? "border-accent bg-accent-soft text-text"
                : "border-border text-text-muted hover:bg-surface-hover"
            )}
            onClick={() => applyTheme("dark")}
          >
            <Moon size={17} aria-hidden="true" />
            <span className="text-sm font-semibold">{copy.settings.dark}</span>
          </button>
          <button
            type="button"
            aria-pressed={theme === "light"}
            className={cn(
              "flex min-h-20 flex-col items-start justify-between gap-2 rounded-md border p-3 text-left transition-colors",
              theme === "light"
                ? "border-accent bg-accent-soft text-text"
                : "border-border text-text-muted hover:bg-surface-hover"
            )}
            onClick={() => applyTheme("light")}
          >
            <Sun size={17} aria-hidden="true" />
            <span className="text-sm font-semibold">{copy.settings.light}</span>
          </button>
        </div>

        <div className="mt-5 border-t border-border pt-4">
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
                  "flex min-h-16 flex-col items-start justify-between rounded-md border p-2.5 text-left transition-colors",
                  langMode === option.value
                    ? "border-accent bg-accent-soft text-text"
                    : "border-border text-text-muted hover:bg-surface-hover hover:text-text"
                )}
                onClick={() => setLangMode(option.value)}
              >
                <span className="text-xs font-semibold leading-4">{option.title}</span>
                <span className="mt-1 font-mono text-[10px] leading-3 text-text-muted">{option.sub}</span>
              </button>
            ))}
          </div>
        </div>
      </SettingsSection>
    </div>
  );
}
