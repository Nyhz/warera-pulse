import Image from "next/image";
import { useState, type ReactNode } from "react";
import type { Citizen } from "@/lib/api/citizen";
import { Flag } from "@/components/ui/Flag";

const TIER_CLASS: Record<string, string> = {
  master: "text-accent border-accent/40 bg-accent/10",
  diamond: "text-cyan border-cyan/40 bg-cyan/10",
  platinum: "text-cyan border-cyan/40 bg-cyan/10",
  gold: "text-amber border-amber/40 bg-amber/10",
  silver: "text-dim border-line",
  bronze: "text-dim border-line",
};

function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`rounded-[2px] border px-[7px] py-[3px] text-[9.5px] font-bold uppercase tracking-[0.08em] ${className || "border-line text-dim"}`}
    >
      {children}
    </span>
  );
}

function RefreshButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label="Refresh citizen data"
      title="Refresh"
      className="grid h-8 w-8 place-items-center rounded-[4px] border border-line text-dim transition-colors hover:border-dim hover:text-txt disabled:cursor-not-allowed disabled:opacity-50"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className={`h-4 w-4 ${busy ? "animate-spin" : ""}`}
      >
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        <path d="M3 21v-5h5" />
      </svg>
    </button>
  );
}

function IdStat({ k, v, vClass = "" }: { k: string; v: string; vClass?: string }) {
  return (
    <div className="text-right">
      <div className="text-[9.5px] uppercase tracking-[0.1em] text-faint">{k}</div>
      <div className={`font-mono text-[15px] font-bold ${vClass}`}>{v}</div>
    </div>
  );
}

function Avatar({ url, username }: { url: string | null; username: string }) {
  const [failed, setFailed] = useState(false);
  if (url && !failed) {
    return (
      <Image
        src={url}
        alt={username}
        width={46}
        height={46}
        onError={() => setFailed(true)}
        className="h-[46px] w-[46px] rounded-[4px] border border-line object-cover"
      />
    );
  }
  return (
    <div className="grid h-[46px] w-[46px] place-items-center rounded-[4px] border border-line bg-gradient-to-br from-[#11304a] to-panel text-[18px] font-extrabold text-cyan">
      {username.charAt(0).toUpperCase()}
    </div>
  );
}

/** Identity strip: avatar, name + chips on the left; rank stats, refresh and
 * the (compact) id form on the right. */
export function IdentityBar({
  user,
  countryCode,
  onRefresh,
  refreshing,
  form,
}: {
  user: Citizen["user"];
  countryCode?: string;
  onRefresh: () => void;
  refreshing: boolean;
  form: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3.5 border-b border-line px-1 pb-3.5">
      <Avatar url={user.avatarUrl} username={user.username} />
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-[16px] font-bold">{user.username}</span>
          {countryCode ? <Flag code={countryCode} /> : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip>LVL {user.level}</Chip>
          {user.isPremium ? (
            <Chip className="text-amber border-amber/40 bg-amber/10">
              Premium · {user.premiumMonths}mo
            </Chip>
          ) : null}
          <Chip>Mil. Rank {user.militaryRank}</Chip>
          {user.damageRank.tier ? (
            <Chip className={TIER_CLASS[user.damageRank.tier] ?? "text-dim border-line"}>
              Damage #{user.damageRank.rank} · {user.damageRank.tier}
            </Chip>
          ) : null}
        </div>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-5">
        <IdStat
          k="Net worth rank"
          v={`#${user.wealthRank.rank}`}
          vClass={TIER_CLASS[user.wealthRank.tier ?? ""]?.split(" ")[0] ?? "text-cyan"}
        />
        <IdStat k="Works" v={user.worksCount.toLocaleString()} />
        <RefreshButton onClick={onRefresh} busy={refreshing} />
        {form}
      </div>
    </div>
  );
}
