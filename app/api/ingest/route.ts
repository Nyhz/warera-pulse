import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";
import { ECONOMY_CODES } from "@/lib/catalog";
import { BASE, gatewayHeaders } from "@/lib/gateway";
import { env } from "@/lib/env";
import { logError, logWarn } from "@/lib/log";

/**
 * Price-history ingestion. Called on a schedule (cron-job.org, ~every 10min)
 * with `Authorization: Bearer <INGEST_SECRET>` (header only — a query-param
 * secret would leak into access logs). Pulls the current prices for the 21
 * resources from the gateway and appends one row per item to Supabase.
 *
 * Any failure returns a non-200 so the cron service's failure alerting fires —
 * a "successful" run that ingested nothing must not look green.
 *
 * This is the ONLY thing we persist — every other panel stays live (equipment
 * prices come live-batched from gameStat.getEquipmentAvgByCode via /api/equipment).
 */
/** Keep this many days of history; older rows are pruned on each ingest. */
const RETENTION_DAYS = 30;

/** Constant-time comparison — a plain `===` leaks length/prefix via timing. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

async function fetchPrices(): Promise<Record<string, number>> {
  const res = await fetch(`${BASE}/itemTrading.getPrices`, {
    headers: gatewayHeaders(BASE),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`getPrices ${res.status}`);
  const json = (await res.json()) as { result?: { data?: Record<string, number> } };
  return json.result?.data ?? {};
}

export async function POST(req: NextRequest) {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!env.ingestSecret || !safeEqual(bearer, env.ingestSecret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!supabase) {
    logError("ingest", "supabase not configured");
    return Response.json({ error: "supabase not configured" }, { status: 500 });
  }

  let prices: Record<string, number>;
  try {
    prices = await fetchPrices();
  } catch (err) {
    logError("ingest", err);
    return Response.json({ error: "upstream price fetch failed" }, { status: 502 });
  }
  const ts = new Date().toISOString();
  const rows = ECONOMY_CODES.filter(
    (code) => typeof prices[code] === "number" && Number.isFinite(prices[code]),
  ).map((code) => ({ item_code: code, ts, price: prices[code] }));

  if (rows.length === 0) {
    // Non-200 so the cron's failure alerting fires — this should never happen
    // while the gateway is healthy.
    logError("ingest", "gateway returned no prices");
    return Response.json({ error: "no prices returned", ts }, { status: 502 });
  }

  // Idempotent insert: a double-fired cron must not write duplicate samples
  // (the unique index on (item_code, ts) is in db/schema.sql). If that index
  // hasn't been migrated yet, fall back to a plain insert.
  let { error } = await supabase
    .from("price_history")
    .upsert(rows, { onConflict: "item_code,ts", ignoreDuplicates: true });
  if (error) {
    logWarn("ingest", `upsert failed (${error.message}) — run the unique-index migration; plain insert`);
    ({ error } = await supabase.from("price_history").insert(rows));
  }
  if (error) {
    logError("ingest", error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }

  // Retention: prune rows older than the window so the table stays bounded.
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 3600 * 1000).toISOString();
  const del = await supabase.from("price_history").delete().lt("ts", cutoff);
  if (del.error) logWarn("ingest", `retention prune failed: ${del.error.message}`);

  return Response.json({ inserted: rows.length, ts });
}
