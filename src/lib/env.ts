export type PublicEnv = {
  url: string;
  anonKey: string;
  configured: boolean;
};

export const CONFIG_ERROR_MESSAGE =
  "Supabase is missing from this build. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env, then run npm run build and restart.";

export function readPublicEnv(): PublicEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return {
    url,
    anonKey,
    configured: Boolean(url && anonKey)
  };
}

export function requirePublicEnv(): PublicEnv {
  const env = readPublicEnv();
  if (!env.configured) {
    throw new Error(CONFIG_ERROR_MESSAGE);
  }
  return env;
}

export function getAppUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim();
  return (configured || "https://ase.apocrypha.ro").replace(/\/+$/, "");
}

export function getGroupLabel(): string {
  const configured = (process.env.NEXT_PUBLIC_GROUP_LABEL ?? "").trim();
  const raw = configured || "CSIE / Seria F / 1025";
  return raw
    .split(/::|·|\//)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(/^grupa\s+/i, ""))
    .join(" / ");
}
