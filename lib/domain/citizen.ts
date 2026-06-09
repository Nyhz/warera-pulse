import type { CitizenCompany } from "@/lib/api/citizen";
import type { Country, Prices } from "@/lib/api/types";
import { SPECIALIZATION_BONUS } from "@/lib/catalog";

/**
 * Citizen-dashboard business math — company income, totals, and location
 * bonuses. Pure (no React, no fetching) so it's unit-testable, mirroring
 * lib/domain/battles + nations.
 */

/** Pull a 24-hex user id out of a raw id or an app.warera.io profile URL. */
export function parseUserId(raw: string): string | null {
  const m = raw.trim().match(/[0-9a-fA-F]{24}/);
  return m ? m[0].toLowerCase() : null;
}

/** Daily output value per company: gross = production × live price, net = gross − wages. */
export type CompanyEconomics = { gross: number; net: number };

export function companyEconomics(
  companies: CitizenCompany[],
  prices?: Prices,
): Map<string, CompanyEconomics> {
  const map = new Map<string, CompanyEconomics>();
  for (const c of companies) {
    const gross = c.production * (prices?.[c.itemCode] ?? 0);
    map.set(c.id, { gross, net: gross - c.wageTotal });
  }
  return map;
}

/** Companies ordered best→worst earner (by net/day). */
export function sortByNet(
  companies: CitizenCompany[],
  econ: Map<string, CompanyEconomics>,
): CitizenCompany[] {
  return [...companies].sort(
    (a, b) => (econ.get(b.id)?.net ?? 0) - (econ.get(a.id)?.net ?? 0),
  );
}

export type CompanyTotals = { gross: number; wages: number; net: number; value: number };

/** Portfolio totals. Value counts every company; income only active ones. */
export function companyTotals(
  companies: CitizenCompany[],
  econ: Map<string, CompanyEconomics>,
): CompanyTotals {
  let gross = 0;
  let wages = 0;
  let value = 0;
  for (const c of companies) {
    value += c.estimatedValue;
    if (c.disabled) continue;
    gross += econ.get(c.id)?.gross ?? 0;
    wages += c.wageTotal;
  }
  return { gross, wages, net: gross - wages, value };
}

/** A country's production bonus for one item: strategic base + specialization. */
export function countryItemBonus(
  country: Country | undefined,
  itemCode: string,
): { total: number; base: number; spec: number } {
  const base = country?.productionBonus ?? 0;
  const spec = country?.specializedItem === itemCode ? SPECIALIZATION_BONUS : 0;
  return { total: base + spec, base, spec };
}

export type BestLocation = { code: string; name: string; totalBonus: number };

/**
 * Best country in the world for each given item (highest combined base +
 * specialization bonus). Used to flag companies that would earn more
 * somewhere else. Cheap: ~180 countries × the distinct item codes.
 */
export function bestCountryByItem(
  itemCodes: Iterable<string>,
  countries?: Iterable<Country>,
): Map<string, BestLocation> {
  const out = new Map<string, BestLocation>();
  if (!countries) return out;
  const all = [...countries];
  for (const item of new Set(itemCodes)) {
    let best: BestLocation | null = null;
    for (const c of all) {
      const total = countryItemBonus(c, item).total;
      if (!best || total > best.totalBonus) {
        best = { code: c.code, name: c.name, totalBonus: total };
      }
    }
    if (best) out.set(item, best);
  }
  return out;
}

/** Company slots = 2 base + 1 per `companies` skill level. */
export function companyLimit(companiesSkillLevel: number): number {
  return 2 + companiesSkillLevel;
}
