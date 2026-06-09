import type { CitizenSkills } from "@/lib/api/citizen";
import { companyLimit } from "@/lib/domain/citizen";
import { Panel, PanelHead } from "@/components/ui/Panel";

const SKILL_LABELS: { key: keyof CitizenSkills; label: string }[] = [
  { key: "companies", label: "Companies limit" },
  { key: "production", label: "Production" },
  { key: "entrepreneurship", label: "Entrepreneurship" },
  { key: "energy", label: "Energy" },
  { key: "management", label: "Management" },
];

/** Economy skill levels; the companies tile also shows owned/limit capacity. */
export function SkillsPanel({
  skills,
  companiesOwned,
}: {
  skills: CitizenSkills;
  companiesOwned: number;
}) {
  const limit = companyLimit(skills.companies);
  const atCapacity = companiesOwned >= limit;
  return (
    <Panel className="mt-px">
      <PanelHead title="Economy Skills" meta="LEVELS" />
      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
        {SKILL_LABELS.map((s) => (
          <div key={s.key} className="bg-panel px-3.5 py-3">
            <div className="text-[9.5px] uppercase tracking-[0.1em] text-faint">{s.label}</div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="font-mono text-[17px] font-bold tabular-nums">Lv {skills[s.key]}</span>
              {s.key === "companies" ? (
                <span
                  className={`font-mono text-[12px] font-bold tabular-nums ${atCapacity ? "text-amber" : "text-dim"}`}
                >
                  {companiesOwned}/{limit}
                </span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
