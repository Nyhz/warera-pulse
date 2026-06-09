/**
 * Server-only environment access — every env var the app reads, in one place,
 * trimmed and normalized to `undefined` when unset/blank. Routes and libs
 * import from here instead of touching `process.env` ad-hoc, so a misspelled
 * or misconfigured variable is visible in one file.
 *
 * Never import this from a Client Component — these values include secrets.
 * (NEXT_PUBLIC_SITE_URL stays in lib/site.ts: it's public and inlined client-side.)
 */
function opt(v: string | undefined): string | undefined {
  const t = v?.trim();
  return t || undefined;
}

export const env = {
  /** Keyed warerastats.io gateway access (200 req/min). Optional — falls back to public api2. */
  wareraApiKey: opt(process.env.WARERA_API_KEY),
  /** Override the upstream base URL (testing/migration escape hatch). */
  wareraApiBase: opt(process.env.WARERA_API_BASE),
  /** Supabase project URL — required for price history. */
  supabaseUrl: opt(process.env.SUPABASE_URL),
  /** Supabase service-role key (bypasses RLS) — server-side only. */
  supabaseServiceRoleKey: opt(process.env.SUPABASE_SERVICE_ROLE_KEY),
  /** Bearer token the ingest cron must present to POST /api/ingest. */
  ingestSecret: opt(process.env.INGEST_SECRET),
};
