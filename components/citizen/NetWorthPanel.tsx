import type { CitizenWealth } from "@/lib/api/citizen";
import { Panel, PanelHead } from "@/components/ui/Panel";
import { money } from "@/lib/util/format";

const NW_SEGMENTS: { key: keyof CitizenWealth; label: string; color: string }[] = [
  { key: "companies", label: "Companies", color: "var(--color-accent)" },
  { key: "equipments", label: "Equipments", color: "var(--color-cyan)" },
  { key: "items", label: "Items", color: "var(--color-amber)" },
  { key: "weapons", label: "Weapons", color: "#7d5fd0" },
  { key: "money", label: "Money", color: "var(--color-down)" },
];

/** Net-worth headline + stacked asset-class bar with a per-segment legend. */
export function NetWorthPanel({
  wealth,
  tier,
  estimated,
}: {
  wealth: CitizenWealth;
  tier: string | null;
  estimated: number;
}) {
  const total = wealth.total || 1;
  return (
    <Panel className="flex flex-col">
      <PanelHead title="Net Worth" meta={tier ? `${tier.toUpperCase()} TIER` : undefined} />
      <div className="p-3.5">
        <div className="font-mono text-[30px] font-extrabold tracking-tight">
          <span className="text-amber">$</span>
          {money(wealth.total)}
        </div>
        <div className="mt-0.5 text-[11px] text-dim">
          Total assets · in-game currency
          {estimated > 0 ? (
            <span className="text-faint"> · game est. ${money(estimated, 0)}</span>
          ) : null}
        </div>
        <div className="my-4 flex h-2.5 overflow-hidden rounded-[2px] border border-line">
          {NW_SEGMENTS.map((s) => {
            const pct = (wealth[s.key] / total) * 100;
            return pct > 0 ? (
              <span key={s.key} style={{ width: `${pct}%`, background: s.color }} />
            ) : null;
          })}
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-2">
          {NW_SEGMENTS.map((s) => (
            <div key={s.key} className="flex items-center gap-2 text-[12px]">
              <span
                className="h-2 w-2 flex-none rounded-[2px]"
                style={{ background: s.color }}
              />
              <span className="text-dim">{s.label}</span>
              <span className="ml-auto font-mono font-bold tabular-nums">
                {money(wealth[s.key], 0)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
