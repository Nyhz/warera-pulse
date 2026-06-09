import type { NextRequest } from "next/server";
import { API2, BASE, KEY, cacheHeaders, gatewayHeaders } from "@/lib/gateway";
import { ECONOMY_CODES } from "@/lib/catalog";
import { logWarn } from "@/lib/log";

/**
 * WHITELISTED proxy to the WarEra tRPC API, for the few procedures the client
 * reads live that aren't part of the batched /api/snapshot.
 *
 * This route attaches the server's API key, so it must NOT be a generic
 * passthrough: an open proxy would let anyone burn the keyed gateway's quota
 * (breaking the app for real users) and stuff the shared Data Cache with
 * unbounded proc/input variants. Every allowed proc therefore validates its
 * input and re-serializes it CANONICALLY, which also bounds the cache keyspace.
 *
 * - Hides the upstream + key from the browser (key stays server-side).
 * - Caches via Next's Data Cache (`next: { revalidate }`): shared across all
 *   serverless instances on Vercel, so the gateway is hit at most once per the
 *   proc's TTL regardless of how many users poll.
 */
const ECON_SET = new Set(ECONOMY_CODES);

/** Allowed procs: TTL + input validator/canonicalizer (null = reject). */
const ALLOWED: Record<
  string,
  { ttl: number; canonInput: (raw: string | null) => string | null }
> = {
  "tradingOrder.getTopOrders": {
    ttl: 10,
    canonInput: (raw) => {
      if (!raw) return null;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return null;
      }
      const o = parsed as { itemCode?: unknown; limit?: unknown };
      if (typeof o?.itemCode !== "string" || !ECON_SET.has(o.itemCode)) return null;
      const limit = Math.min(Math.max(typeof o.limit === "number" ? o.limit : 8, 1), 20);
      return JSON.stringify({ itemCode: o.itemCode, limit });
    },
  },
};

async function fetchUpstream(
  base: string,
  proc: string,
  input: string | null,
  ttl: number,
): Promise<Response> {
  const url = new URL(`${base}/${proc}`);
  if (input) url.searchParams.set("input", input);
  return fetch(url, { headers: gatewayHeaders(base), next: { revalidate: ttl } });
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ proc: string }> },
) {
  const { proc } = await params;
  const entry = ALLOWED[proc];
  if (!entry) {
    return Response.json({ error: "unknown procedure" }, { status: 404 });
  }
  const input = entry.canonInput(req.nextUrl.searchParams.get("input"));
  if (input === null) {
    return Response.json({ error: "invalid input" }, { status: 400 });
  }

  let res = await fetchUpstream(BASE, proc, input, entry.ttl);
  let body = await res.text();
  let status = res.status;

  // The gateway whitelists methods; for ones it doesn't proxy ("unknown
  // method"), fall back to the public api2 endpoint.
  if (KEY && BASE !== API2 && body.includes("unknown method")) {
    logWarn(`wr:${proc}`, "gateway refused proc — falling back to public api2");
    res = await fetchUpstream(API2, proc, input, entry.ttl);
    body = await res.text();
    status = res.status;
  }

  return new Response(body, {
    status,
    headers: { "content-type": "application/json", ...cacheHeaders(entry.ttl) },
  });
}
