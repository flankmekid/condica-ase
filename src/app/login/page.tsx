"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Mail, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { BrandWordmark } from "@/components/BrandWordmark";
import { buttonClass, FormError, PageLoader, Spinner } from "@/components/ui";
import { AUTH_ORIGIN_COOKIE, friendlyAuthMessage, NEXT_PATH_COOKIE, sanitizeNextPath } from "@/lib/auth";
import { CONFIG_ERROR_MESSAGE, getGroupLabel, readPublicEnv } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { allowedEmailSchema } from "@/lib/validation";

function LoginView() {
  const searchParams = useSearchParams();
  const env = readPublicEnv();
  const next = sanitizeNextPath(searchParams.get("next"));
  const groupLabel = getGroupLabel();
  const initialError = friendlyAuthMessage(searchParams.get("error_description") ?? searchParams.get("error"));
  const [authError, setAuthError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    setAuthError(initialError);
  }, [initialError]);

  useEffect(() => {
    if (!window.location.hash) {
      return;
    }
    const params = new URLSearchParams(window.location.hash.slice(1));
    const description = friendlyAuthMessage(params.get("error_description") ?? params.get("error"));
    if (description) {
      setAuthError(description);
    }
  }, []);

  useEffect(() => {
    if (!env.configured) {
      return;
    }
    let active = true;
    const baseUrl = env.url.replace(/\/+$/, "");
    async function checkGoogleProvider() {
      try {
        const response = await fetch(`${baseUrl}/auth/v1/settings`, {
          headers: { apikey: env.anonKey }
        });
        if (!response.ok) {
          return;
        }
        const settings = (await response.json()) as { external?: { google?: unknown } };
        if (active && typeof settings.external?.google === "boolean") {
          setGoogleEnabled(settings.external.google);
        }
      } catch (error) {
        void error;
      }
    }
    void checkGoogleProvider();
    return () => {
      active = false;
    };
  }, [env.anonKey, env.configured, env.url]);

  const configError = env.configured ? null : CONFIG_ERROR_MESSAGE;
  const visibleError = authError ?? configError;

  function rememberAuthContext(target: string) {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    const attributes = `Path=/; Max-Age=600; SameSite=Lax${secure}`;
    document.cookie = `${NEXT_PATH_COOKIE}=${encodeURIComponent(target)}; ${attributes}`;
    document.cookie = `${AUTH_ORIGIN_COOKIE}=${encodeURIComponent(window.location.origin)}; ${attributes}`;
  }

  async function handleGoogle() {
    if (!env.configured || googleEnabled === false) {
      return;
    }
    setBusy("google");
    setAuthError(null);
    setSentTo(null);
    rememberAuthContext(next);
    try {
      const supabase = getSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          queryParams: { hd: "stud.ase.ro" },
          redirectTo
        }
      });
      if (error) {
        throw new Error(error.message);
      }
    } catch (error) {
      setAuthError(friendlyAuthMessage(error instanceof Error ? error.message : null) ?? "Google sign-in could not start.");
      setBusy(null);
    }
  }

  async function handleMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!env.configured) {
      return;
    }
    setAuthError(null);
    setSentTo(null);
    const parsed = allowedEmailSchema.safeParse(email);
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message ?? "Enter a valid @stud.ase.ro email address.");
      return;
    }
    setBusy("email");
    rememberAuthContext(next);
    try {
      const supabase = getSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOtp({
        email: parsed.data,
        options: {
          emailRedirectTo: redirectTo,
          shouldCreateUser: true
        }
      });
      if (error) {
        throw new Error(error.message);
      }
      setSentTo(parsed.data);
    } catch (error) {
      setAuthError(
        friendlyAuthMessage(error instanceof Error ? error.message : null) ??
          "The sign-in link could not be sent. Try again in a moment."
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-surface px-12 py-12 lg:flex xl:px-16">
        <div className="flex items-center gap-3">
          <BrandMark size={44} title="apocrypha mark" />
          <BrandWordmark primary="apocrypha" size="lg" />
        </div>

        <div className="max-w-[560px] pb-6">
          <p className="section-heading">
            <span className="index">condica</span>
            <span className="slash" aria-hidden="true">
              /
            </span>
            <span>student group tool</span>
          </p>
          <h1 className="mt-5 text-balance text-[3.25rem] font-semibold leading-[1.03] tracking-[-0.05em] text-text xl:text-[3.75rem]">
            The timetable is a group project. The attendance panic is yours.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-text-muted">
            One shared timetable for the whole group, plus a private attendance ledger that knows what you can still skip.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-1 gap-y-2 font-mono text-[11px] leading-5 text-text-muted">
            <span>odd weeks</span>
            <span className="slash" aria-hidden="true">
              /
            </span>
            <span>even weeks</span>
            <span className="slash" aria-hidden="true">
              /
            </span>
            <span>room changes</span>
            <span className="slash" aria-hidden="true">
              /
            </span>
            <span>make-ups</span>
            <span className="slash" aria-hidden="true">
              /
            </span>
            <span>sesiune</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-6 border-t border-border pt-5 font-mono text-[10px] leading-5 text-text-muted">
          <span>{groupLabel}</span>
          <span>ase.apocrypha.ro</span>
          <span>europe/bucharest</span>
        </div>
      </section>

      <section className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 lg:px-14 lg:py-12 xl:px-20">
        <div className="flex items-center gap-2.5 lg:hidden">
          <BrandMark size={30} knockout="var(--bg)" />
          <BrandWordmark primary="apocrypha" size="sm" />
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12 lg:py-8">
          <p className="section-heading">
            <span className="index">01</span>
            <span>sign in</span>
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-text">Open apocrypha / ase.</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Sign in with any <code className="font-mono text-xs text-text-secondary">@stud.ase.ro</code> account to join
            or create your ASE group.
          </p>

          {visibleError ? (
            <div className="mt-5">
              <FormError message={visibleError} />
            </div>
          ) : null}

          <button
            type="button"
            className={buttonClass("primary", "md", "mt-6 w-full")}
            onClick={() => void handleGoogle()}
            disabled={!env.configured || busy !== null || googleEnabled === false}
            title={googleEnabled === false ? "Google sign-in is not enabled in Supabase yet." : undefined}
          >
            {busy === "google" ? <Spinner /> : <ArrowRight size={17} aria-hidden="true" />}
            Continue with Google
          </button>
          {googleEnabled === false ? (
            <div className="tone-warn mt-3 rounded-lg border px-3 py-2.5 text-sm leading-5" role="status">
              Google sign-in is not enabled in Supabase yet. Enable Authentication → Providers → Google, or use the
              magic link below.
            </div>
          ) : null}

          <div className="my-6 flex items-center gap-3">
            <span className="hairline flex-1" />
            <span className="eyebrow">or use a magic link</span>
            <span className="hairline flex-1" />
          </div>

          <form onSubmit={(event) => void handleMagicLink(event)} noValidate>
            <label htmlFor="login-email" className="label">
              student email
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  className="input pl-9"
                  placeholder="prenume.nume@stud.ase.ro"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={!env.configured || busy !== null}
                  aria-describedby="login-email-hint"
                />
              </div>
              <button
                type="submit"
                className={buttonClass("secondary", "md", "sm:min-w-[132px]")}
                disabled={!env.configured || busy !== null}
              >
                {busy === "email" ? <Spinner /> : null}
                Send link
              </button>
            </div>
            <p id="login-email-hint" className="hint">
              No password needed. The link returns you to this device.
            </p>
          </form>

          {sentTo ? (
            <div className="tone-safe mt-5 rounded-md border px-3 py-2.5 text-sm leading-5" role="status">
              Check {sentTo} for the sign-in link. It can take a minute to arrive.
            </div>
          ) : null}

          <div className="panel-quiet mt-7 p-4">
            <div className="flex items-start gap-3">
              <span className="tone-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-md border">
                <ShieldCheck size={16} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-text">Use your student Google password.</p>
                <p className="mt-1 text-sm leading-6 text-text-muted">
                  Sign in with your <code className="font-mono text-xs text-text-secondary">@stud.ase.ro</code> Google account
                  password (not your IDM password).
                </p>
              </div>
            </div>
          </div>

          <p className="mt-6 font-mono text-[10px] leading-5 text-text-muted">{groupLabel}</p>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <LoginView />
    </Suspense>
  );
}
