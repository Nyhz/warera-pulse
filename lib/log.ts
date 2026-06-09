/**
 * Minimal server-side logging for route handlers. One line per event with a
 * greppable `[scope]` prefix — lands in the Vercel function logs, which is the
 * only place we can observe gateway flaps, fallbacks and ingest failures.
 */
export function logError(scope: string, detail: unknown): void {
  console.error(`[${scope}]`, detail instanceof Error ? detail.message : detail);
}

/** Degraded-but-working events (fallback paths taken, stale data served). */
export function logWarn(scope: string, detail: unknown): void {
  console.warn(`[${scope}]`, detail instanceof Error ? detail.message : detail);
}
