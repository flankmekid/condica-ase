"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, RefreshCw, Terminal, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useOnline } from "@/components/OfflineProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, Spinner } from "@/components/ui";
import { getAppUrl } from "@/lib/env";
import { getErrorMessage } from "@/lib/errors";
import { getAuthenticatedUser } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatTimestampLong } from "@/lib/time";
import { reminderTokenSchema } from "@/lib/validation";

type TokenMetadata = {
  created_at: string;
  last_used_at: string | null;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

function createRawToken(): string {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(new Uint8Array(digest));
}

export function SettingsReminders() {
  const [userId, setUserId] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<TokenMetadata | null>(null);
  const [rawToken, setRawToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"regenerate" | "revoke" | null>(null);
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const { data, error: tokenError } = await supabase
        .from("reminder_tokens")
        .select("created_at, last_used_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (tokenError) {
        throw new Error(tokenError.message);
      }
      setUserId(user.id);
      setMetadata(data ?? null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function copyValue(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify(`${label} copied.`);
    } catch {
      notify("Clipboard access was blocked. Select the text and copy it manually.", "error");
    }
  }

  async function generateToken() {
    if (!userId) {
      return;
    }
    setBusy(true);
    setRawToken(null);
    try {
      const raw = createRawToken();
      const tokenHash = await sha256Hex(raw);
      const now = new Date().toISOString();
      const parsed = reminderTokenSchema.safeParse({
        user_id: userId,
        token_hash: tokenHash,
        last_used_at: null
      });
      if (!parsed.success) {
        throw new Error("The generated token was not valid.");
      }
      const supabase = getSupabaseBrowserClient();
      const { error: upsertError } = await supabase.from("reminder_tokens").upsert(
        {
          user_id: parsed.data.user_id,
          token_hash: parsed.data.token_hash,
          last_used_at: parsed.data.last_used_at,
          created_at: now
        },
        { onConflict: "user_id" }
      );
      if (upsertError) {
        throw new Error(upsertError.message);
      }
      setMetadata({ created_at: now, last_used_at: null });
      setRawToken(raw);
      notify(
        metadata
          ? "Token regenerated. The previous token is now invalid; copy the new one now."
          : "Token generated. Copy it now; it will not be shown again."
      );
    } catch (generateError) {
      notify(getErrorMessage(generateError), "error");
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  }

  async function revokeToken() {
    if (!userId) {
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: deleteError } = await supabase.from("reminder_tokens").delete().eq("user_id", userId);
      if (deleteError) {
        throw new Error(deleteError.message);
      }
      setMetadata(null);
      setRawToken(null);
      notify("Reminder token revoked.");
    } catch (revokeError) {
      notify(getErrorMessage(revokeError), "error");
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  }

  async function confirmDestructiveAction() {
    if (confirmAction === "regenerate") {
      await generateToken();
      return;
    }
    if (confirmAction === "revoke") {
      await revokeToken();
    }
  }

  const baseUrl = getAppUrl();
  const endpoint = `${baseUrl}/api/reminders/due`;
  const curlSnippet = rawToken
    ? `curl -s -H "Authorization: Bearer ${rawToken}" "${endpoint}?window_minutes=20"`
    : `curl -s -H "Authorization: Bearer $CONDICA_TOKEN" "${endpoint}?window_minutes=20"`;

  return (
    <>
      <SettingsSection
        icon={KeyRound}
        title="OpenClaw reminders"
        description="A pull endpoint your OpenClaw cron can call to find sessions that just ended without a log. The token is sent as a bearer header."
      >
        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-11 w-40" />
          </div>
        ) : error ? (
          <div className="space-y-3">
            <FormError message={error} />
            <button type="button" className={buttonClass("secondary", "sm")} onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="panel-quiet p-4">
              <p className="label mb-0">endpoint</p>
              <p className="mt-2 break-all font-mono text-[11px] leading-5 text-text-secondary">
                GET {endpoint}
              </p>
              <p className="mt-2 text-xs leading-5 text-text-muted">
                Query parameters: <code className="font-mono">window_minutes</code> (5–120, default 20) and{" "}
                <code className="font-mono">dry_run=true</code> to preview without marking reminders as sent.
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {metadata ? (
                <>
                  <span className="tag tone-safe">token active</span>
                  <span className="meta">created {formatTimestampLong(metadata.created_at)}</span>
                  <span className="meta">
                    last used {metadata.last_used_at ? formatTimestampLong(metadata.last_used_at) : "never"}
                  </span>
                </>
              ) : (
                <span className="tag tone-muted">no token yet</span>
              )}
            </div>

            {rawToken ? (
              <div className="tone-warn mt-4 rounded-md border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text">Copy this token now.</p>
                    <p className="mt-1 text-xs leading-5 text-text-muted">
                      It is shown once and only its SHA-256 digest is stored. If you lose it, regenerate a new one.
                    </p>
                  </div>
                  <button
                    type="button"
                    className={buttonClass("secondary", "sm", "shrink-0")}
                    onClick={() => void copyValue(rawToken, "Token")}
                  >
                    <Copy size={13} aria-hidden="true" />
                    Copy
                  </button>
                </div>
                <code className="mt-3 block break-all rounded-md border border-border bg-bg px-3 py-2 font-mono text-[11px] leading-5 text-text-secondary">
                  {rawToken}
                </code>
              </div>
            ) : metadata ? (
              <p className="mt-4 rounded-md border border-border bg-bg px-3 py-2.5 text-xs leading-5 text-text-muted">
                The raw token is never stored and cannot be shown again. Regenerate if OpenClaw lost it.
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {metadata ? (
                <>
                  <button
                    type="button"
                    className={buttonClass("secondary")}
                    onClick={() => setConfirmAction("regenerate")}
                    disabled={busy || !online || !userId}
                  >
                    {busy ? <Spinner /> : <RefreshCw size={15} aria-hidden="true" />}
                    Regenerate token
                  </button>
                  <button
                    type="button"
                    className={buttonClass("danger")}
                    onClick={() => setConfirmAction("revoke")}
                    disabled={busy || !online || !userId}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Revoke token
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={buttonClass("primary")}
                  onClick={() => void generateToken()}
                  disabled={busy || !online || !userId}
                >
                  {busy ? <Spinner /> : <KeyRound size={15} aria-hidden="true" />}
                  Generate token
                </button>
              )}
            </div>
            {!online ? <p className="hint mt-2">Offline. Token management is locked.</p> : null}

            {metadata ? (
              <div className="mt-5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="label mb-0 inline-flex items-center gap-2">
                    <Terminal size={13} aria-hidden="true" />
                    curl
                  </p>
                  <button
                    type="button"
                    className={buttonClass("ghost", "sm")}
                    onClick={() => void copyValue(curlSnippet, "curl snippet")}
                  >
                    <Copy size={13} aria-hidden="true" />
                    Copy snippet
                  </button>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-bg px-3 py-2.5 font-mono text-[11px] leading-5 text-text-secondary">
                  <code>{curlSnippet}</code>
                </pre>
                <p className="hint">
                  Every call hashes the bearer token with SHA-256 and compares it to the stored digest. The endpoint never
                  returns raw tokens or proof URLs.
                </p>
              </div>
            ) : null}
          </>
        )}
      </SettingsSection>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => {
          if (!busy) {
            setConfirmAction(null);
          }
        }}
        onConfirm={confirmDestructiveAction}
        title={confirmAction === "revoke" ? "Revoke the reminder token?" : "Regenerate the reminder token?"}
        description={
          confirmAction === "revoke" ? (
            <p>The endpoint will immediately reject the current token with a 401. OpenClaw will stop receiving reminders.</p>
          ) : (
            <p>
              The current token stops working immediately. OpenClaw will get a 401 until you replace its stored token with
              the new one.
            </p>
          )
        }
        confirmLabel={confirmAction === "revoke" ? "Revoke token" : "Regenerate token"}
        busy={busy}
      />
    </>
  );
}
