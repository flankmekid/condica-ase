"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MailPlus, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useOnline } from "@/components/OfflineProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { getAuthenticatedUser } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AllowedEmailRow } from "@/types/db";
import { allowedEmailEntrySchema } from "@/lib/validation";

function splitEmailInput(value: string): string[] {
  const parts = value
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(parts));
}

export function SettingsAllowlist() {
  const [emails, setEmails] = useState<AllowedEmailRow[]>([]);
  const [selfEmail, setSelfEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [label, setLabel] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<AllowedEmailRow | null>(null);
  const [removing, setRemoving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const user = await getAuthenticatedUser(supabase);
      const { data, error: loadError } = await supabase
        .from("allowed_emails")
        .select("*")
        .order("email", { ascending: true });
      if (loadError) {
        throw new Error(loadError.message);
      }
      setEmails(data ?? []);
      setSelfEmail((user.email ?? "").toLowerCase());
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

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const candidates = splitEmailInput(emailInput);
    if (candidates.length === 0) {
      setFormError("Add at least one @stud.ase.ro email address.");
      return;
    }
    const validEntries: Array<{ email: string; label: string | null }> = [];
    for (const candidate of candidates) {
      const parsed = allowedEmailEntrySchema.safeParse({ email: candidate, label });
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? "Check the email addresses.");
        return;
      }
      validEntries.push(parsed.data);
    }
    const existing = new Set(emails.map((row) => row.email));
    const fresh = validEntries.filter((entry) => !existing.has(entry.email));
    const skipped = validEntries.length - fresh.length;
    if (fresh.length === 0) {
      setFormError("Those emails are already on the allowlist.");
      return;
    }
    setAdding(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: insertError } = await supabase.from("allowed_emails").insert(fresh);
      if (insertError) {
        throw new Error(insertError.message);
      }
      notify(
        `${fresh.length} ${fresh.length === 1 ? "email" : "emails"} added${skipped > 0 ? `; ${skipped} already present` : ""}.`
      );
      setEmailInput("");
      setLabel("");
      await load(true);
    } catch (addError) {
      setFormError(getErrorMessage(addError));
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove() {
    if (!removeTarget) {
      return;
    }
    setRemoving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: deleteError } = await supabase
        .from("allowed_emails")
        .delete()
        .eq("email", removeTarget.email);
      if (deleteError) {
        throw new Error(deleteError.message);
      }
      const removedSelf = removeTarget.email === selfEmail;
      notify(
        removedSelf
          ? `${removeTarget.email} removed. You cannot sign in again with it after this session ends.`
          : `${removeTarget.email} removed from the allowlist.`,
        removedSelf ? "info" : "success"
      );
      setRemoveTarget(null);
      await load(true);
    } catch (removeError) {
      notify(getErrorMessage(removeError), "error");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <SettingsSection
        icon={MailPlus}
        title="Allowlist"
        description="Only these @stud.ase.ro addresses can create an account. The Supabase Before User Created hook checks this table before any new user is admitted."
      >
        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-24 w-full" />
            <div className="skeleton h-11 w-full" />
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
            <form onSubmit={(event) => void handleAdd(event)} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                <div>
                  <label htmlFor="allowlist-emails" className="label">
                    student emails
                  </label>
                  <textarea
                    id="allowlist-emails"
                    className="textarea min-h-20 font-mono text-xs"
                    value={emailInput}
                    onChange={(event) => setEmailInput(event.target.value)}
                    placeholder="ion.popescu@stud.ase.ro, maria.ionescu@stud.ase.ro"
                    disabled={adding}
                    rows={2}
                    required
                  />
                  <p className="hint">Comma, semicolon, space, or newline separated.</p>
                </div>
                <div>
                  <label htmlFor="allowlist-label" className="label">
                    label / group
                  </label>
                  <input
                    id="allowlist-label"
                    className="input"
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder="Grupa 1000"
                    maxLength={80}
                    disabled={adding}
                  />
                  <p className="hint">Optional. Applied to every email in this batch.</p>
                </div>
              </div>
              {formError ? <FormError message={formError} /> : null}
              {!online ? <p className="hint">Offline. Allowlist edits are locked.</p> : null}
              <button type="submit" className={buttonClass("primary")} disabled={adding || !online}>
                {adding ? <Spinner /> : <Plus size={16} aria-hidden="true" />}
                Add to allowlist
              </button>
            </form>

            <div className="mt-6 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="eyebrow">allowed addresses</h3>
                <span className="meta">
                  {emails.length} {emails.length === 1 ? "email" : "emails"}
                </span>
              </div>
              {emails.length === 0 ? (
                <p className="hint mt-3">
                  No addresses yet. Add the group before sharing the login link; otherwise nobody can create an account.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {emails.map((row) => (
                    <li
                      key={row.email}
                      className="flex items-start justify-between gap-3 rounded-md border border-border bg-bg px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="break-all font-mono text-xs leading-5 text-text-secondary">{row.email}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {row.label ? <span className="tag tone-muted">{row.label}</span> : null}
                          {row.email === selfEmail ? <span className="tag tone-accent">you</span> : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={buttonClass("ghost", "sm", "btn-icon shrink-0")}
                        onClick={() => setRemoveTarget(row)}
                        disabled={!online}
                        aria-label={`Remove ${row.email} from the allowlist`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </SettingsSection>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => {
          if (!removing) {
            setRemoveTarget(null);
          }
        }}
        onConfirm={handleRemove}
        title="Remove this address?"
        description={
          removeTarget ? (
            <div className="space-y-2">
              <p>
                <strong className="text-text break-all">{removeTarget.email}</strong> will no longer be allowed to create
                an account.
              </p>
              {removeTarget.email === selfEmail ? (
                <p className="tone-danger rounded-md border px-3 py-2 text-sm leading-5">
                  This is the address you are signed in with. Removing it will lock you out after this session ends.
                </p>
              ) : null}
            </div>
          ) : null
        }
        confirmLabel="Remove email"
        busy={removing}
      />
    </>
  );
}
