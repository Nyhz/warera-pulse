import type { NextRequest } from "next/server";
import { num } from "@/lib/util/format";
import { BASE, gatewayBatch, gatewayHeaders } from "@/lib/gateway";
import { logError } from "@/lib/log";
import type { Citizen } from "@/lib/api/citizen";

/**
 * Per-citizen economic snapshot for the Citizen dashboard.
 *
 * One id resolves to three gateway reads, trimmed to what the dashboard needs:
 *   1. user.getUserById         → identity + stats.wealth (net worth breakdown)
 *   2. company.getCompanies     → the ids of the companies this user OWNS
 *      (the user's own `company` field is their WORKPLACE, not ownership)
 *   3. company.getById (batched)→ each owned company's production/levels/value
 *
 * All data is public-by-id and read through the shared server key, so it is
 * cached per-userId via Next's Data Cache (the id is in the URL). Prices are
 * intentionally NOT included — the client derives money/day from the live 10s
 * snapshot so it stays current without re-fetching this route.
 */
/**
 * Upstream gateway throttle: the route's calls to the WarEra gateway are
 * cached this long per userId via Next's Data Cache, so even if 100 people
 * load the same citizen the gateway is hit at most once per window.
 *
 * The HTTP RESPONSE itself is `no-store` (see GET) — per-user data must not be
 * shared by Vercel's CDN or browsers, or a citizen would keep seeing a stale
 * level / company count after they level up or buy a company.
 */
const REVALIDATE = 30;

async function query<T>(proc: string, input: unknown): Promise<T | null> {
  const url = `${BASE}/${proc}?input=${encodeURIComponent(JSON.stringify(input))}`;
  const res = await fetch(url, { headers: gatewayHeaders(BASE), next: { revalidate: REVALIDATE } });
  if (!res.ok) {
    logError(`user:${proc}`, `upstream ${res.status}`);
    return null;
  }
  const json = (await res.json()) as { result?: { data?: T } };
  return json.result?.data ?? null;
}

/** Fetch many companies by id in ONE same-proc tRPC batch (fast). */
async function fetchCompanies(ids: string[]): Promise<RawCompany[]> {
  if (ids.length === 0) return [];
  const entries = ids.map((id) => ({ proc: "company.getById", input: { companyId: id } }));
  let arr: unknown[];
  try {
    arr = await gatewayBatch(entries, REVALIDATE);
  } catch (err) {
    logError("user:company.getById", err);
    return [];
  }
  return arr
    .map((e) => {
      const entry = e as { result?: { data?: RawCompany }; error?: unknown };
      return entry && !entry.error ? (entry.result?.data ?? null) : null;
    })
    .filter((c): c is RawCompany => !!c);
}

// --- Raw upstream shapes (only the fields we read) ---
type RawWealth = {
  companies?: number;
  items?: number;
  money?: number;
  equipments?: number;
  weapons?: number;
  total?: number;
};
type RawRank = { rank?: number; tier?: string; value?: number };
type RawSkill = { level?: number };
type RawUser = {
  _id?: string;
  username?: string;
  country?: string;
  militaryRank?: number;
  avatarUrl?: string;
  leveling?: { level?: number };
  infos?: { isPremium?: boolean; premiumMonthsCount?: number };
  skills?: {
    companies?: RawSkill;
    production?: RawSkill;
    management?: RawSkill;
    entrepreneurship?: RawSkill;
    energy?: RawSkill;
  };
  stats?: { worksCount?: number; estimatedWealth?: number; wealth?: RawWealth };
  rankings?: { userWealth?: RawRank; userDamages?: RawRank };
};
type RawCompany = {
  _id?: string;
  name?: string;
  itemCode?: string;
  production?: number;
  workerCount?: number;
  workers?: { wage?: number }[];
  estimatedValue?: number;
  region?: string;
  disabledAt?: string;
  activeUpgradeLevels?: { automatedEngine?: number; storage?: number; breakRoom?: number };
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return Response.json({ error: "Invalid user id" }, { status: 400 });
  }

  // Identity and the owned-company id list both depend only on the id, so fetch
  // them in parallel; the per-company batch needs the list, so it follows.
  const [user, list] = await Promise.all([
    query<RawUser>("user.getUserById", { userId: id }),
    query<{ items?: string[] }>("company.getCompanies", { userId: id }),
  ]);
  if (!user || !user._id) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  const ids = Array.isArray(list?.items) ? list.items : [];
  const companies = await fetchCompanies(ids);

  const w = user.stats?.wealth ?? {};
  // Typed against the client's wire contract so producer and consumer can't drift.
  const payload: Citizen = {
    user: {
      id: user._id,
      username: user.username ?? "Unknown",
      level: num(user.leveling?.level),
      isPremium: !!user.infos?.isPremium,
      premiumMonths: num(user.infos?.premiumMonthsCount),
      militaryRank: num(user.militaryRank),
      countryId: user.country ?? null,
      avatarUrl: user.avatarUrl ?? null,
      worksCount: num(user.stats?.worksCount),
      skills: {
        companies: num(user.skills?.companies?.level),
        production: num(user.skills?.production?.level),
        entrepreneurship: num(user.skills?.entrepreneurship?.level),
        management: num(user.skills?.management?.level),
        energy: num(user.skills?.energy?.level),
      },
      wealth: {
        companies: num(w.companies),
        items: num(w.items),
        money: num(w.money),
        equipments: num(w.equipments),
        weapons: num(w.weapons),
        total: num(w.total),
      },
      estimatedWealth: num(user.stats?.estimatedWealth),
      wealthRank: {
        rank: num(user.rankings?.userWealth?.rank),
        tier: user.rankings?.userWealth?.tier ?? null,
      },
      damageRank: {
        rank: num(user.rankings?.userDamages?.rank),
        tier: user.rankings?.userDamages?.tier ?? null,
      },
    },
    companies: companies.map((c) => ({
      id: c._id ?? "",
      name: c.name ?? "—",
      itemCode: c.itemCode ?? "",
      production: num(c.production),
      levels: {
        automatedEngine: num(c.activeUpgradeLevels?.automatedEngine),
        storage: num(c.activeUpgradeLevels?.storage),
        breakRoom: num(c.activeUpgradeLevels?.breakRoom),
      },
      workerCount: num(c.workerCount),
      // `workers` can retain stale roster entries after a worker leaves, while
      // `workerCount` is the authoritative active count — only bill wages when
      // there are active workers so net income isn't dinged by phantom wages.
      wageTotal:
        num(c.workerCount) > 0 && Array.isArray(c.workers)
          ? c.workers.reduce((s, w) => s + num(w.wage), 0)
          : 0,
      estimatedValue: num(c.estimatedValue),
      regionId: c.region ?? null,
      disabled: !!c.disabledAt,
    })),
  };

  return Response.json(payload, { headers: { "cache-control": "no-store" } });
}
