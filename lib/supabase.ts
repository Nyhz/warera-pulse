import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Server-only Supabase client (service role). Used by the price-history
 * ingestion + read routes. `null` when env isn't configured so routes can
 * degrade gracefully instead of throwing.
 *
 * Never import this from a Client Component — the service key must stay
 * server-side.
 */
export const supabase =
  env.supabaseUrl && env.supabaseServiceRoleKey
    ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
        auth: { persistSession: false },
      })
    : null;
