import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";
import { requirePublicEnv } from "@/lib/env";

let browserClient: SupabaseClient<Database> | null = null;

export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (!browserClient) {
    const env = requirePublicEnv();
    browserClient = createBrowserClient<Database>(env.url, env.anonKey);
  }
  return browserClient;
}
