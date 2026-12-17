"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Languages, Moon, Save, Sun, SunMoon, UserRound } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { useOnline } from "@/components/OfflineProvider";
import type { LanguageMode } from "@/lib/i18n";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { getAuthenticatedUser, loadProfile } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { profileSchema } from "@/lib/validation";

export function SettingsProfile() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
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
      <SettingsSection
        icon={UserRound}
        title="Profile"
        description="The name that appears beside your edits in the shared history."
      >
        {loading ? (
          <div className="space-y-4">
            <div className="skeleton h-11 w-full" />
            <div className="skeleton h-11 w-2/3" />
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
              <label htmlFor="settings-display-name" className="label">
                display name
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
              <p className="label">student email</p>
              <p className="rounded-md border border-border bg-bg px-3 py-2.5 font-mono text-xs text-text-muted">
                {email || "not available"}
              </p>
              <p className="hint">The email is managed by your ASE Google account.</p>
            </div>
            {formError ? <FormError message={formError} /> : null}
            {!online ? <p className="hint">Offline. Profile edits are locked.</p> : null}
            <button type="submit" className={buttonClass("primary")} disabled={saving || !online}>
              {saving ? <Spinner /> : <Save size={15} aria-hidden="true" />}
              Save profile
            </button>
          </form>
        )}
      </SettingsSection>

      <SettingsSection
        icon={SunMoon}
        title="Appearance"
        description="Dark is the default. Light is stored on this device only, not on your account."
      >
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Theme">
          <button
            type="button"
            aria-pressed={theme === "dark"}
            className={cn(
              "flex min-h-24 flex-col items-start justify-between gap-3 rounded-md border p-3 text-left transition-colors",
              theme === "dark"
                ? "border-accent bg-accent-soft text-text"
                : "border-border text-text-muted hover:bg-surface-hover"
            )}
            onClick={() => applyTheme("dark")}
          >
            <Moon size={18} aria-hidden="true" />
            <span>
              <span className="block text-sm font-semibold">Dark</span>
              <span className="mt-0.5 block font-mono text-[10px] leading-4 text-text-muted">void / slate</span>
            </span>
          </button>
          <button
            type="button"
            aria-pressed={theme === "light"}
            className={cn(
              "flex min-h-24 flex-col items-start justify-between gap-3 rounded-md border p-3 text-left transition-colors",
              theme === "light"
                ? "border-accent bg-accent-soft text-text"
                : "border-border text-text-muted hover:bg-surface-hover"
            )}
            onClick={() => applyTheme("light")}
          >
            <Sun size={18} aria-hidden="true" />
            <span>
              <span className="block text-sm font-semibold">Light</span>
              <span className="mt-0.5 block font-mono text-[10px] leading-4 text-text-muted">paper / ink</span>
            </span>
          </button>
        </div>
        <p className="hint mt-3">
          The theme is stored on this device only and applied before the page paints.
        </p>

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
          <p className="hint mt-2.5">{copy.settings.languageHint}</p>
        </div>
      </SettingsSection>
    </div>
  );
}
