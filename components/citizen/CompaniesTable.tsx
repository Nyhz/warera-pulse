import type { CitizenCompany } from "@/lib/api/citizen";
import type { Country, RegionInfo } from "@/lib/api/types";
import {
  countryItemBonus,
  type BestLocation,
  type CompanyEconomics,
  type CompanyTotals,
} from "@/lib/domain/citizen";
import { Panel, PanelHead } from "@/components/ui/Panel";
import { Flag } from "@/components/ui/Flag";
import { money, trimDecimal } from "@/lib/util/format";
import { itemName } from "@/lib/catalog";

function Th({ children, r = false }: { children: React.ReactNode; r?: boolean }) {
  return (
    <th
      className={`border-b border-line px-3.5 py-2 font-semibold ${r ? "text-right" : "text-left"}`}
    >
      {children}
    </th>
  );
}

/** Lucide "factory" glyph — inherits text color via currentColor. */
function FactoryIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M17 18h1M12 18h1M7 18h1" />
    </svg>
  );
}

/** Production-bonus chip with a hover tooltip breaking down its sources. */
function BonusTag({
  total,
  base,
  spec,
  itemCode,
}: {
  total: number;
  base: number;
  spec: number;
  itemCode: string;
}) {
  return (
    <span className="group relative inline-flex cursor-default items-center gap-1 font-semibold text-up">
      <FactoryIcon className="h-3 w-3" />
      +{trimDecimal(total)}%
      <span className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden w-max max-w-[280px] rounded-[3px] border border-line bg-panel2 p-2.5 text-left shadow-lg group-hover:block">
        <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.12em] text-faint">
          Production bonus
        </span>
        <span className="block text-[11px] leading-relaxed text-up">
          +{trimDecimal(base)}% strategic resources production
        </span>
        {spec > 0 ? (
          <span className="block text-[11px] leading-relaxed text-up">
            +{spec}% {itemName(itemCode)} specialization
          </span>
        ) : null}
      </span>
    </span>
  );
}

/**
 * Amber chip surfacing the world-best country for this company's item, shown
 * when its combined bonus beats the current location. The full delta is in
 * the hover tooltip so the chip itself stays compact.
 */
function RelocateTag({
  best,
  current,
  itemCode,
}: {
  best: BestLocation;
  current: number;
  itemCode: string;
}) {
  const gain = best.totalBonus - current;
  return (
    <span
      className="inline-flex cursor-default items-center gap-1 rounded-[2px] border border-amber/40 bg-amber/10 px-1.5 py-px font-semibold text-amber"
      title={`Better location for ${itemName(itemCode)}: ${best.name} at +${trimDecimal(best.totalBonus)}% (gain +${trimDecimal(gain)}% vs current +${trimDecimal(current)}%)`}
    >
      <span aria-hidden>↗</span>
      <Flag code={best.code.toUpperCase()} className="!h-2 !w-3" />
      <span>{best.name}</span>
      <span>+{trimDecimal(best.totalBonus)}%</span>
    </span>
  );
}

function CompanyRow({
  c,
  net,
  marketWage,
  region,
  bonus,
  bestAlternative,
}: {
  c: CitizenCompany;
  net: number;
  marketWage: number;
  region?: RegionInfo;
  bonus: { total: number; base: number; spec: number };
  bestAlternative?: BestLocation;
}) {
  const perWorker = c.workerCount > 0 ? c.wageTotal / c.workerCount : 0;
  // Paying below the market wage is good for the owner.
  const wageGood = marketWage > 0 && perWorker > 0 && perWorker <= marketWage;
  const payback = !c.disabled && net > 0 ? `${Math.round(c.estimatedValue / net)}d` : "—";
  // Relocate hint: only flag a meaningful improvement (≥1%) to skip near-ties.
  const gain = bestAlternative ? bestAlternative.totalBonus - bonus.total : 0;
  const showRelocate = !c.disabled && !!bestAlternative && gain >= 1;
  return (
    <tr className={`text-[12px] ${c.disabled ? "opacity-40" : ""}`}>
      <td className="border-b border-line px-3.5 py-2.5">
        <div className="flex items-center font-semibold">
          {c.name}
          {c.disabled ? (
            <span className="ml-2 rounded-[2px] border border-down/35 px-[5px] py-px text-[9px] uppercase tracking-[0.06em] text-down">
              off
            </span>
          ) : null}
          {c.workerCount > 0 ? (
            <span
              title={`Worker wages vs market avg ${money(marketWage)}`}
              className={`ml-2 rounded-[2px] border px-[5px] py-px font-mono text-[9px] tracking-[0.04em] ${
                wageGood ? "border-up/35 text-up" : "border-amber/35 text-amber"
              }`}
            >
              {c.workerCount}w · {money(c.wageTotal)}/d
            </span>
          ) : null}
        </div>
        {region ? (
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-normal text-faint">
            {region.countryCode ? <Flag code={region.countryCode} /> : null}
            <span>{region.name}</span>
            {bonus.total > 0 ? (
              <BonusTag
                total={bonus.total}
                base={bonus.base}
                spec={bonus.spec}
                itemCode={c.itemCode}
              />
            ) : null}
            {showRelocate && bestAlternative ? (
              <RelocateTag
                best={bestAlternative}
                current={bonus.total}
                itemCode={c.itemCode}
              />
            ) : null}
          </div>
        ) : null}
      </td>
      <td className="border-b border-line px-3.5 py-2.5">
        <span className="rounded-[2px] border border-cyan/30 bg-cyan/[0.07] px-1.5 py-0.5 text-[9.5px] uppercase tracking-[0.06em] text-cyan">
          {itemName(c.itemCode)}
        </span>
      </td>
      <td className="border-b border-line px-3.5 py-2.5 text-right font-mono tabular-nums">
        {c.production.toFixed(2)}
      </td>
      <td
        className={`border-b border-line px-3.5 py-2.5 text-right font-mono font-bold tabular-nums ${
          c.disabled ? "" : net < 0 ? "text-down" : "text-up"
        }`}
      >
        {money(net)}
      </td>
      <td className="border-b border-line px-3.5 py-2.5 text-right font-mono tabular-nums text-dim">
        {payback}
      </td>
      <td className="border-b border-line px-3.5 py-2.5 text-right font-mono text-[11px] text-dim">
        E<b className="text-txt">{c.levels.automatedEngine}</b> S
        <b className="text-txt">{c.levels.storage}</b>
      </td>
      <td className="border-b border-line px-3.5 py-2.5 text-right font-mono tabular-nums">
        {money(c.estimatedValue, 0)}
      </td>
    </tr>
  );
}

/** Owned-companies table: production, net income, payback, levels, value. */
export function CompaniesTable({
  companies,
  econ,
  totals,
  activeCount,
  marketWage,
  regions,
  countries,
  bestByItem,
}: {
  /** Pre-sorted (best earner first). */
  companies: CitizenCompany[];
  econ: Map<string, CompanyEconomics>;
  totals: CompanyTotals;
  activeCount: number;
  marketWage: number;
  regions?: Map<string, RegionInfo>;
  countries?: Map<string, Country>;
  bestByItem: Map<string, BestLocation>;
}) {
  return (
    <Panel className="mt-px">
      <PanelHead title="Companies" meta="PRODUCTION · LEVELS · DAILY OUTPUT" />
      {companies.length === 0 ? (
        <p className="px-3.5 py-6 text-center font-mono text-[12px] text-faint">
          No companies owned.
        </p>
      ) : (
        <>
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-[9.5px] uppercase tracking-[0.1em] text-faint">
                <Th>Name</Th>
                <Th>Produces</Th>
                <Th r>Prod / day</Th>
                <Th r>Net / day</Th>
                <Th r>Payback</Th>
                <Th r>Levels (E/S)</Th>
                <Th r>Est. value</Th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => {
                const region = c.regionId ? regions?.get(c.regionId) : undefined;
                const country = region?.countryId ? countries?.get(region.countryId) : undefined;
                return (
                  <CompanyRow
                    key={c.id}
                    c={c}
                    net={econ.get(c.id)?.net ?? 0}
                    marketWage={marketWage}
                    region={region}
                    bonus={countryItemBonus(country, c.itemCode)}
                    bestAlternative={bestByItem.get(c.itemCode)}
                  />
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-panel2 text-[12px]">
                <td className="border-t border-line px-3.5 py-2.5" colSpan={3}>
                  Total · {activeCount} active {activeCount === 1 ? "company" : "companies"}
                  {totals.wages > 0 ? (
                    <span className="text-faint">
                      {" "}
                      · gross {money(totals.gross)} − wages {money(totals.wages)}
                    </span>
                  ) : null}
                </td>
                <td className="border-t border-line px-3.5 py-2.5 text-right font-mono text-[14px] font-bold text-up">
                  +{money(totals.net)} / day
                </td>
                <td className="border-t border-line px-3.5 py-2.5 text-right font-mono text-dim">
                  {totals.net > 0 ? `${Math.round(totals.value / totals.net)}d` : "—"}
                </td>
                <td className="border-t border-line" />
                <td className="border-t border-line px-3.5 py-2.5 text-right font-mono">
                  {money(totals.value, 0)}
                </td>
              </tr>
            </tfoot>
          </table>
          <p className="px-3.5 pb-3 pt-2.5 text-[10px] text-faint">
            Net/day = production × live price − worker wages. Payback = est. value ÷ net/day.
            Disabled companies are excluded from totals. Prices update with the live snapshot.
          </p>
        </>
      )}
    </Panel>
  );
}
