import { describe, expect, it } from "vitest";
import type { CitizenCompany } from "@/lib/api/citizen";
import type { Country } from "@/lib/api/types";
import {
  bestCountryByItem,
  companyEconomics,
  companyLimit,
  companyTotals,
  countryItemBonus,
  parseUserId,
  sortByNet,
} from "./citizen";

function mkCompany(over: Partial<CitizenCompany>): CitizenCompany {
  return {
    id: "c1",
    name: "Co",
    itemCode: "iron",
    production: 0,
    levels: { automatedEngine: 0, storage: 0, breakRoom: 0 },
    workerCount: 0,
    wageTotal: 0,
    estimatedValue: 0,
    regionId: null,
    disabled: false,
    ...over,
  };
}

function mkCountry(over: Partial<Country>): Country {
  return {
    _id: "x",
    name: "Xland",
    code: "XX",
    productionBonus: 0,
    specializedItem: null,
    incomeTax: 0,
    marketTax: 0,
    development: 0,
    ...over,
  };
}

describe("parseUserId", () => {
  it("accepts a bare 24-hex id and lowercases it", () => {
    expect(parseUserId("ABCDEF0123456789abcdef01")).toBe("abcdef0123456789abcdef01");
  });
  it("extracts the id from a profile URL", () => {
    expect(parseUserId("https://app.warera.io/user/abcdef0123456789abcdef01?tab=eco")).toBe(
      "abcdef0123456789abcdef01",
    );
  });
  it("rejects strings without a 24-hex run", () => {
    expect(parseUserId("not-an-id")).toBeNull();
    expect(parseUserId("abcdef")).toBeNull();
  });
});

describe("companyEconomics", () => {
  it("computes gross = production × price and net = gross − wages", () => {
    const econ = companyEconomics(
      [mkCompany({ id: "a", itemCode: "iron", production: 10, wageTotal: 3 })],
      { iron: 2 },
    );
    expect(econ.get("a")).toEqual({ gross: 20, net: 17 });
  });
  it("treats missing prices as 0 (net goes negative by wages)", () => {
    const econ = companyEconomics([mkCompany({ id: "a", production: 10, wageTotal: 3 })], {});
    expect(econ.get("a")).toEqual({ gross: 0, net: -3 });
  });
});

describe("sortByNet / companyTotals", () => {
  const companies = [
    mkCompany({ id: "low", itemCode: "iron", production: 1, estimatedValue: 100 }),
    mkCompany({ id: "high", itemCode: "iron", production: 10, estimatedValue: 200 }),
    mkCompany({ id: "off", itemCode: "iron", production: 99, estimatedValue: 50, disabled: true }),
  ];
  const econ = companyEconomics(companies, { iron: 1 });

  it("orders best earner first", () => {
    expect(sortByNet(companies, econ).map((c) => c.id)).toEqual(["off", "high", "low"]);
  });
  it("excludes disabled companies from income but counts their value", () => {
    const t = companyTotals(companies, econ);
    expect(t.gross).toBe(11); // 1 + 10, NOT the disabled 99
    expect(t.net).toBe(11);
    expect(t.value).toBe(350); // includes the disabled company's value
  });
});

describe("countryItemBonus / bestCountryByItem", () => {
  const plain = mkCountry({ code: "AA", name: "Plainland", productionBonus: 10 });
  const specialized = mkCountry({
    code: "BB",
    name: "Ironland",
    productionBonus: 5,
    specializedItem: "iron",
  });

  it("adds the flat specialization bonus only for the specialized item", () => {
    expect(countryItemBonus(specialized, "iron")).toEqual({ total: 35, base: 5, spec: 30 });
    expect(countryItemBonus(specialized, "grain")).toEqual({ total: 5, base: 5, spec: 0 });
    expect(countryItemBonus(undefined, "iron")).toEqual({ total: 0, base: 0, spec: 0 });
  });

  it("picks the highest combined bonus per item", () => {
    const best = bestCountryByItem(["iron", "grain"], [plain, specialized]);
    expect(best.get("iron")).toEqual({ code: "BB", name: "Ironland", totalBonus: 35 });
    expect(best.get("grain")).toEqual({ code: "AA", name: "Plainland", totalBonus: 10 });
  });

  it("returns an empty map without countries", () => {
    expect(bestCountryByItem(["iron"], undefined).size).toBe(0);
  });
});

describe("companyLimit", () => {
  it("is 2 base slots + 1 per skill level", () => {
    expect(companyLimit(0)).toBe(2);
    expect(companyLimit(5)).toBe(7);
  });
});
