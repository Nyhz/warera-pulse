/** User-id / profile-URL input, shown standalone (empty/error states) and
 * compact inside the identity bar. */
export function IdForm({
  value,
  onChange,
  onSubmit,
  compact = false,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void;
  compact?: boolean;
}) {
  return (
    <form onSubmit={onSubmit} className="flex items-center gap-1.5">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="user id or profile URL…"
        aria-label="WarEra user id"
        className={`rounded-[3px] border border-line bg-panel px-2.5 py-1.5 font-mono text-[11px] text-txt outline-none focus:border-dim ${compact ? "w-[180px]" : "w-[280px]"}`}
      />
      <button
        type="submit"
        className="rounded-[3px] bg-accent px-3 py-1.5 text-[11px] font-bold tracking-[0.06em] text-[#04130a]"
      >
        Load
      </button>
    </form>
  );
}
