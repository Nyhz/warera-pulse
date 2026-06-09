"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { sma, ema, SMA_PERIOD, EMA_PERIOD, SMA_COLOR, EMA_COLOR } from "@/lib/domain/indicators";
import { useDaySparks, useItemHistory, type Timeframe } from "@/lib/api/history";
import { useEconomyItems } from "@/lib/api/snapshot";
import { useTopOrders } from "@/lib/api/market";
import { useUIStore } from "@/lib/store/ui";
import { Panel, PanelHead } from "@/components/ui/Panel";
import { Spinner } from "@/components/ui/Spinner";
import { arrow, formatCompact, formatPct, formatPrice, priceDecimals } from "@/lib/util/format";

// Heavy charting lib loaded on demand → kept out of the initial JS bundle.
const Chart = dynamic(() => import("./PriceChartCanvas").then((m) => m.Chart), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <Spinner />
    </div>
  ),
});

function Stat({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return (
    <div className="flex-1 border-r border-line px-3.5 py-[7px] last:border-r-0">
      <div className="text-[9px] font-semibold uppercase tracking-[0.12em] text-dim">
        {k}
      </div>
      <div
        className={`mt-0.5 font-mono text-[13px] font-bold tabular-nums ${
          muted ? "text-faint" : ""
        }`}
      >
        {v}
      </div>
    </div>
  );
}

function MaToggle({
  on,
  color,
  label,
  value,
  onClick,
}: {
  on: boolean;
  color: string;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[2px] border px-2 py-1 font-mono text-[10.5px] font-bold transition-opacity ${
        on ? "border-line" : "border-line opacity-40"
      }`}
    >
      <span className="h-[2px] w-3 rounded" style={{ background: color }} />
      <span style={{ color: on ? color : undefined }}>{label}</span>
      <span className="text-dim">{value}</span>
    </button>
  );
}

export function PriceChart({ className = "" }: { className?: string }) {
  const { items } = useEconomyItems();
  const selected = useUIStore((s) => s.selectedSymbol);
  const item = useMemo(
    () => items.find((i) => i.symbol === selected) ?? items[0],
    [items, selected],
  );
  const [showSMA, setShowSMA] = useState(true);
  const [showEMA, setShowEMA] = useState(true);
  const [tf, setTf] = useState<Timeframe>("week");

  const { candles: rawCandles, last } = useItemHistory(item?.symbol, tf);
  const { data: orders } = useTopOrders(item?.symbol ?? "", !!item);
  const { data: sparks } = useDaySparks();

  // Headline price is LIVE (10s snapshot); the chart bars are hourly history.
  const livePrice = item?.price ?? 0;

  // 24h stats (High/Low/Open) + % change from the ingested DB, with the live
  // price folded into the extremes so they stay current at 10s.
  const day = item ? sparks?.[item.symbol] : undefined;
  const open = day?.open ?? 0;
  const high = day ? Math.max(day.high, livePrice) : 0;
  const low = day ? (livePrice > 0 ? Math.min(day.low, livePrice) : day.low) : 0;
  const hasDay = !!day && open > 0;

  const ready = rawCandles.length > 1;
  const price = livePrice > 0 ? livePrice : last;
  const decimals = priceDecimals(price || 1);
  const pctChange = open > 0 && price > 0 ? (price - open) / open : item?.change24h ?? 0;
  const up = pctChange >= 0;

  // Order book (depth ladder), spread and BUY/SELL pressure from the gateway.
  const LEVELS = 6;
  const bids = (orders?.buyOrders ?? []).slice(0, LEVELS);
  const asks = (orders?.sellOrders ?? []).slice(0, LEVELS);
  const bestBid = bids[0]?.price ?? null;
  const bestAsk = asks[0]?.price ?? null;
  const spread = bestBid != null && bestAsk != null ? bestAsk - bestBid : null;
  const mid = bestBid != null && bestAsk != null ? (bestBid + bestAsk) / 2 : null;
  const spreadPct = spread != null && mid ? (spread / mid) * 100 : null;
  const maxQty = Math.max(1, ...bids.map((o) => o.quantity), ...asks.map((o) => o.quantity));
  const buyQty = (orders?.buyOrders ?? []).reduce((s, o) => s + o.quantity, 0);
  const sellQty = (orders?.sellOrders ?? []).reduce((s, o) => s + o.quantity, 0);
  const buy = buyQty + sellQty > 0 ? Math.round((buyQty / (buyQty + sellQty)) * 100) : 50;
  const sell = 100 - buy;

  const closes = rawCandles.map((c) => c.close);
  const lastSma = ready ? sma(closes, SMA_PERIOD).at(-1) ?? null : null;
  const lastEma = ready ? ema(closes, EMA_PERIOD).at(-1) ?? null : null;

  return (
    <Panel className={`flex min-h-0 flex-col overflow-hidden ${className}`}>
      <PanelHead title={`Price · ${item?.symbol.toUpperCase() ?? ""}`} meta="LIVE · WARERA GATEWAY" />
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <div className="text-[12px] font-semibold text-dim">{item?.name}</div>
            <div className="flex items-baseline gap-2.5 font-mono leading-[1.05]">
              <span className="text-[32px] font-bold tabular-nums">
                {formatPrice(price, decimals)} <span className="text-[13px] text-dim">cr</span>
              </span>
              <span className={`text-[15px] font-bold ${up ? "text-up" : "text-down"}`}>
                {arrow(pctChange)} {formatPct(pctChange)}
              </span>
            </div>
          </div>
          <div className="flex w-full shrink-0 overflow-hidden rounded-[3px] border border-line sm:w-[235px]">
            <Stat k="24h O" v={hasDay ? formatPrice(open, decimals) : "—"} />
            <Stat k="24h H" v={hasDay ? formatPrice(high, decimals) : "—"} />
            <Stat k="24h L" v={hasDay ? formatPrice(low, decimals) : "—"} />
          </div>
        </div>

        <div className="mt-2.5 flex shrink-0 flex-wrap items-center gap-2">
          <div className="flex gap-0.5">
            {(["week", "month"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTf(t)}
                className={`rounded-[2px] border px-[11px] py-1 font-mono text-[11px] font-bold uppercase tracking-[0.06em] transition-colors ${
                  tf === t
                    ? "border-accent bg-accent text-[#06210d]"
                    : "border-line text-dim hover:text-txt"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <span
            className="rounded-[2px] bg-up/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-up"
            title="historical candles · live price every 10s"
          >
            {tf === "week" ? "7D · 1H" : "30D · 12H"}
          </span>
          <div className="ml-auto flex w-full gap-1.5 sm:w-[235px]">
            <MaToggle
              on={showSMA}
              color={SMA_COLOR}
              label={`SMA ${SMA_PERIOD}`}
              value={lastSma != null ? formatPrice(lastSma, decimals) : "—"}
              onClick={() => setShowSMA((v) => !v)}
            />
            <MaToggle
              on={showEMA}
              color={EMA_COLOR}
              label={`EMA ${EMA_PERIOD}`}
              value={lastEma != null ? formatPrice(lastEma, decimals) : "—"}
              onClick={() => setShowEMA((v) => !v)}
            />
          </div>
        </div>

        {/* chart + vertical depth ladder side by side (chart keeps the height) */}
        <div className="mt-2.5 flex min-h-0 flex-1 gap-3">
          <div className="min-h-0 flex-1">
            {!ready ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <Spinner />
                <span className="font-mono text-[11px] text-faint">Accruing price history…</span>
              </div>
            ) : (
              <Chart
                candles={rawCandles}
                livePrice={livePrice}
                decimals={decimals}
                showSMA={showSMA}
                showEMA={showEMA}
                fitKey={`${item?.symbol ?? ""}:${tf}`}
              />
            )}
          </div>

          {/* order book: asks above the spread, bids below */}
          <div className="hidden w-[190px] shrink-0 flex-col overflow-hidden rounded-[3px] border border-line lg:flex">
            <div className="flex items-center justify-between border-b border-line bg-panel2 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em]">
              <span className="text-up">Bids {buy}%</span>
              <span className="text-down">{sell}% Asks</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {bids.length === 0 && asks.length === 0 ? (
                <div className="px-2 py-8 text-center font-mono text-[10px] text-faint">No orders</div>
              ) : (
                <>
                  {[...asks].reverse().map((o, i) => (
                    <div key={`a${i}`} className="relative flex items-center justify-between px-2 py-[2.5px]">
                      <span
                        className="absolute inset-y-0 left-0 bg-down/12"
                        style={{ width: `${(o.quantity / maxQty) * 100}%` }}
                        aria-hidden
                      />
                      <span className="relative z-10 font-mono text-[10.5px] font-bold tabular-nums text-down">
                        {formatPrice(o.price, decimals)}
                      </span>
                      <span className="relative z-10 font-mono text-[9.5px] tabular-nums text-dim">
                        {formatCompact(o.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="border-y border-line bg-panel2 px-2 py-1 text-center font-mono text-[9px] text-faint">
                    {spread != null
                      ? `spread ${formatPrice(spread, decimals)}${spreadPct != null ? ` · ${spreadPct.toFixed(2)}%` : ""}`
                      : "—"}
                  </div>
                  {bids.map((o, i) => (
                    <div key={`b${i}`} className="relative flex items-center justify-between px-2 py-[2.5px]">
                      <span
                        className="absolute inset-y-0 left-0 bg-up/12"
                        style={{ width: `${(o.quantity / maxQty) * 100}%` }}
                        aria-hidden
                      />
                      <span className="relative z-10 font-mono text-[10.5px] font-bold tabular-nums text-up">
                        {formatPrice(o.price, decimals)}
                      </span>
                      <span className="relative z-10 font-mono text-[9.5px] tabular-nums text-dim">
                        {formatCompact(o.quantity)}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
            <a
              href={`https://app.warera.io/market/trading?itemCode=${item?.symbol ?? ""}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex shrink-0 items-center justify-center gap-1.5 border-t border-line bg-accent/10 py-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-accent transition-colors hover:bg-accent/20"
            >
              Trade <span aria-hidden>↗</span>
            </a>
          </div>
        </div>
      </div>
    </Panel>
  );
}
