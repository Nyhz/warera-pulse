import type { CitizenWealth } from "@/lib/api/citizen";
import type { CompanyTotals } from "@/lib/domain/citizen";
import { Panel, PanelHead } from "@/components/ui/Panel";
import { formatPct, money } from "@/lib/util/format";

function Tile({ k, v, sub, vClass = "" }: { k: string; v: string; sub?: string; vClass?: string }) {
  return (
    <div className="bg-panel px-3.5 py-3">
      <div className="text-[9.5px] uppercase tracking-[0.1em] text-faint">{k}</div>
      <div className={`mt-1 font-mono text-[17px] font-bold tabular-nums ${vClass}`}>{v}</div>
      {sub ? <div className="mt-0.5 text-[10px] text-dim">{sub}</div> : null}
    </div>
  );
}

/** Six headline tiles: liquidity, daily/monthly income, growth and companies. */
export function SnapshotPanel({
  wealth,
  totals,
  growth,
  companiesCount,
  activeCount,
}: {
  wealth: CitizenWealth;
  totals: CompanyTotals;
  growth: number;
  companiesCount: number;
  activeCount: number;
}) {
  return (
    <Panel className="flex flex-col">
      <PanelHead title="Snapshot" />
      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
        <Tile k="Money on hand" v={money(wealth.money)} sub="liquid currency" />
        <Tile
          k="Net income / day"
          v={`+${money(totals.net)}`}
          vClass="text-up"
          sub={
            totals.wages > 0
              ? `gross ${money(totals.gross)} − wages ${money(totals.wages)}`
              : "after worker wages"
          }
        />
        <Tile
          k="Net income / month"
          v={`+${money(totals.net * 30, 0)}`}
          vClass="text-up"
          sub="≈ 30 days"
        />
        <Tile
          k="Daily growth"
          v={formatPct(growth)}
          vClass="text-up"
          sub="net income vs net worth"
        />
        <Tile
          k="Companies"
          v={String(companiesCount)}
          sub={`${activeCount} active · ${companiesCount - activeCount} disabled`}
        />
        <Tile
          k="Companies value"
          v={money(wealth.companies, 0)}
          sub={
            wealth.total > 0
              ? `${Math.round((wealth.companies / wealth.total) * 100)}% of net worth`
              : ""
          }
        />
      </div>
    </Panel>
  );
}
