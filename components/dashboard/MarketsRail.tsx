"use client";

import { useState } from "react";
import type { Item } from "@/lib/types";
import { useEconomyItems } from "@/lib/api/snapshot";
import { useEquipmentAvgs } from "@/lib/api/market";
import { useUIStore } from "@/lib/store/ui";
import { ARMOR_SLOTS, ARMOR_TIERS, WEAPON_TIERS, armorCode } from "@/lib/catalog";
import { Panel, PanelHead } from "@/components/ui/Panel";
import { ItemIcon } from "@/components/ui/ItemIcon";
import { EquipmentIcon } from "@/components/ui/EquipmentIcon";
import { formatPrice } from "@/lib/util/format";

/** Left-border category color per resource — a quick visual grouping. */
const CATEGORY_COLOR: Record<string, string> = {
  // raw resources — grey
  limestone: "#6b7888",
  iron: "#6b7888",
  petroleum: "#6b7888",
  lead: "#6b7888",
  coca: "#6b7888",
  wood: "#6b7888",
  grain: "#6b7888",
  livestock: "#6b7888",
  fish: "#6b7888",
  // refined + light ammo + bread — green
  concrete: "#3fb950",
  steel: "#3fb950",
  oil: "#3fb950",
  paper: "#3fb950",
  bread: "#3fb950",
  lightAmmo: "#3fb950",
  // scraps, steak, ammo — blue
  scraps: "#3b6fd6",
  steak: "#3b6fd6",
  ammo: "#3b6fd6",
  // cooked fish, heavy ammo, cocaine — purple
  cookedFish: "#7d5fd0",
  heavyAmmo: "#7d5fd0",
  cocain: "#7d5fd0",
  // cases
  case1: "#d29922",
  case2: "#f85149",
};

function Spark({ item }: { item: Item }) {
  const vals = item.spark ?? [];
  if (vals.length < 2) return <span className="h-[22px] w-[54px]" aria-hidden />;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 54;
  const h = 22;
  const poly = vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const up = item.change24h >= 0;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[22px] w-[54px]" aria-hidden>
      <polyline
        points={poly}
        fill="none"
        stroke={up ? "var(--color-up)" : "var(--color-down)"}
        strokeWidth="1.5"
      />
    </svg>
  );
}

function EconRow({ item, onSelect }: { item: Item; onSelect?: () => void }) {
  const selected = useUIStore((s) => s.selectedSymbol);
  const setSelected = useUIStore((s) => s.setSelectedSymbol);
  const active = selected === item.symbol;

  return (
    <button
      type="button"
      onClick={() => {
        setSelected(item.symbol);
        onSelect?.();
      }}
      aria-pressed={active}
      style={{ borderLeftColor: CATEGORY_COLOR[item.symbol] ?? "#6b7888" }}
      className={`grid w-full grid-cols-[20px_1fr_auto_54px] items-center gap-2.5 border-b border-l-[4px] border-line px-3 py-1.5 text-left transition-colors ${
        active
          ? "bg-[#0f1826] shadow-[inset_-2px_0_0_var(--color-accent)]"
          : "hover:bg-[#0e1420]"
      }`}
    >
      <ItemIcon code={item.symbol} className="h-5 w-5 rounded-[2px]" />
      <div className="min-w-0">
        <div className="truncate text-[11px] font-bold uppercase tracking-[0.04em]">
          {item.symbol}
        </div>
        <div className="truncate text-[9.5px] font-medium text-faint">{item.name}</div>
      </div>
      <div className="font-mono text-[13px] font-bold tabular-nums">
        {formatPrice(item.price)}
      </div>
      <Spark item={item} />
    </button>
  );
}

function MilRow({
  code,
  label,
  tier,
  price,
  loading,
}: {
  code: string;
  label: string;
  tier: number;
  price?: number;
  loading: boolean;
}) {
  return (
    <div className="grid grid-cols-[26px_1fr_auto] items-center gap-2 border-b border-line px-3 py-[7px]">
      <EquipmentIcon code={code} className="h-[22px] w-[22px]" />
      <span className="truncate text-[11px] font-semibold">
        {label} <span className="font-mono text-[9px] text-faint">T{tier}</span>
      </span>
      <span className="font-mono text-[12px] font-bold tabular-nums">
        {price != null ? formatPrice(price, 2) : loading ? "…" : "—"}
      </span>
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-b border-line bg-panel2 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-dim">
      {children}
    </div>
  );
}

function Tab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 border-b-2 py-2 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
        active
          ? "border-accent text-txt"
          : "border-transparent text-dim hover:text-txt"
      }`}
    >
      {children}
    </button>
  );
}

/** Shared tabs + economy/military lists, used by both the rail and the mobile dropdown. */
function RailLists({ onSelect }: { onSelect?: () => void }) {
  const [tab, setTab] = useState<"economy" | "military">("economy");
  const { items } = useEconomyItems();
  const mil = tab === "military";
  const { data: avgs, isLoading: avgsLoading } = useEquipmentAvgs(mil);

  return (
    <>
      <div className="flex shrink-0 border-b border-line">
        <Tab active={!mil} onClick={() => setTab("economy")}>
          Economy
        </Tab>
        <Tab active={mil} onClick={() => setTab("military")}>
          Military
        </Tab>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!mil ? (
          items.map((item) => <EconRow key={item.symbol} item={item} onSelect={onSelect} />)
        ) : (
          <>
            <GroupLabel>Weapon</GroupLabel>
            {WEAPON_TIERS.map((w) => (
              <MilRow
                key={w.code}
                code={w.code}
                label={w.name}
                tier={w.tier}
                price={avgs?.[w.code]}
                loading={avgsLoading}
              />
            ))}
            {ARMOR_SLOTS.map((slot) => (
              <div key={slot.slot}>
                <GroupLabel>{slot.name}</GroupLabel>
                {ARMOR_TIERS.map((t) => (
                  <MilRow
                    key={armorCode(slot.slot, t)}
                    code={armorCode(slot.slot, t)}
                    label={slot.name}
                    tier={t}
                    price={avgs?.[armorCode(slot.slot, t)]}
                    loading={avgsLoading}
                  />
                ))}
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}

/** Desktop sidebar (md+). */
export function MarketsRail({ className = "" }: { className?: string }) {
  return (
    <Panel className={`flex min-h-0 flex-col overflow-hidden ${className}`}>
      <PanelHead title="Markets" />
      <RailLists />
    </Panel>
  );
}

/** Mobile (<md): a dropdown above the chart so you pick a resource without
 * scrolling away from it. Closes once a resource is selected. */
export function MarketsRailMobile({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const selected = useUIStore((s) => s.selectedSymbol);
  const { items } = useEconomyItems();
  const cur = items.find((i) => i.symbol === selected) ?? items[0];

  return (
    <div className={`relative bg-panel ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 bg-panel2 px-3.5 py-2.5 text-left transition-colors hover:bg-[#0e1420]"
      >
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-dim">Markets</span>
        {cur ? (
          <span className="flex items-center gap-1.5">
            <ItemIcon code={cur.symbol} className="h-4 w-4 rounded-[2px]" />
            <span className="text-[12px] font-bold uppercase tracking-[0.04em]">{cur.symbol}</span>
            <span className="font-mono text-[12px] font-bold tabular-nums">{formatPrice(cur.price)}</span>
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-1 rounded-[4px] border border-accent/40 bg-accent/10 px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-accent">
          {open ? "Close" : "Change"}
          <span className="font-mono leading-none">{open ? "▴" : "▾"}</span>
        </span>
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute left-0 right-0 top-full z-50 flex max-h-[65vh] flex-col overflow-hidden border-b border-line bg-panel shadow-xl">
            <RailLists onSelect={() => setOpen(false)} />
          </div>
        </>
      ) : null}
    </div>
  );
}
