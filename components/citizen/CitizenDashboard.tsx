"use client";

import { useEffect, useMemo, useState } from "react";
import { useCitizen } from "@/lib/api/citizen";
import { useItemPrices, useWageStats } from "@/lib/api/snapshot";
import { useCountries, useRegions } from "@/lib/api/reference";
import {
  bestCountryByItem,
  companyEconomics,
  companyTotals,
  parseUserId,
  sortByNet,
} from "@/lib/domain/citizen";
import { IdForm } from "./IdForm";
import { IdentityBar } from "./IdentityBar";
import { NetWorthPanel } from "./NetWorthPanel";
import { SnapshotPanel } from "./SnapshotPanel";
import { SkillsPanel } from "./SkillsPanel";
import { CompaniesTable } from "./CompaniesTable";

const STORAGE_KEY = "wr-citizen-id";

/**
 * Container for the per-citizen dashboard: owns the id input/persistence and
 * data fetching, derives the company economics via lib/domain/citizen, and
 * lays out the panels (identity → net worth + snapshot → skills → companies).
 */
export function CitizenDashboard() {
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Restore the last-loaded id so it's already there next visit. Done after
  // mount to avoid a server/client hydration mismatch from reading localStorage.
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUserId(saved);
      setInput(saved);
    }
  }, []);

  const submit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = parseUserId(input);
    if (!id) {
      setError("Enter a 24-character user id or a profile URL.");
      return;
    }
    setError(null);
    setUserId(id);
    localStorage.setItem(STORAGE_KEY, id);
  };

  const { data, isLoading, isError, error: qErr, refetch, isFetching } = useCitizen(userId);
  const { data: prices } = useItemPrices();
  const { data: countries } = useCountries();
  const { data: regions } = useRegions();
  const { data: wage } = useWageStats();
  const marketWage = wage?.average ?? 0;

  const econ = useMemo(
    () => companyEconomics(data?.companies ?? [], prices),
    [data, prices],
  );
  const sortedCompanies = useMemo(
    () => sortByNet(data?.companies ?? [], econ),
    [data, econ],
  );
  const totals = useMemo(() => companyTotals(sortedCompanies, econ), [sortedCompanies, econ]);
  const bestByItem = useMemo(
    () => bestCountryByItem(data?.companies.map((c) => c.itemCode) ?? [], countries?.values()),
    [countries, data?.companies],
  );

  const netWorth = data?.user.wealth.total ?? 0;
  const growth = netWorth > 0 ? totals.net / netWorth : 0;
  const activeCount = data ? data.companies.filter((c) => !c.disabled).length : 0;

  return (
    <div className="flex-1 px-4 py-4">
      {!userId ? (
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <p className="font-mono text-[12px] text-dim">
            Enter your WarEra user id to load your economic dashboard.
          </p>
          <IdForm value={input} onChange={setInput} onSubmit={submit} />
          {error ? <p className="text-[12px] text-down">{error}</p> : null}
        </div>
      ) : isLoading ? (
        <div className="py-20 text-center font-mono text-[12px] text-faint">Loading…</div>
      ) : isError || !data ? (
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <p className="font-mono text-[12px] text-down">
            {(qErr as Error)?.message ?? "Could not load this user."}
          </p>
          <IdForm value={input} onChange={setInput} onSubmit={submit} />
          {error ? <p className="text-[12px] text-down">{error}</p> : null}
        </div>
      ) : (
        <>
          <IdentityBar
            user={data.user}
            countryCode={
              data.user.countryId ? countries?.get(data.user.countryId)?.code : undefined
            }
            onRefresh={() => refetch()}
            refreshing={isFetching}
            form={<IdForm value={input} onChange={setInput} onSubmit={submit} compact />}
          />

          <div className="mt-px grid gap-px bg-line md:grid-cols-[1.15fr_0.85fr]">
            <NetWorthPanel
              wealth={data.user.wealth}
              tier={data.user.wealthRank.tier}
              estimated={data.user.estimatedWealth}
            />
            <SnapshotPanel
              wealth={data.user.wealth}
              totals={totals}
              growth={growth}
              companiesCount={data.companies.length}
              activeCount={activeCount}
            />
          </div>

          <SkillsPanel skills={data.user.skills} companiesOwned={data.companies.length} />

          <CompaniesTable
            companies={sortedCompanies}
            econ={econ}
            totals={totals}
            activeCount={activeCount}
            marketWage={marketWage}
            regions={regions}
            countries={countries}
            bestByItem={bestByItem}
          />
        </>
      )}
    </div>
  );
}
