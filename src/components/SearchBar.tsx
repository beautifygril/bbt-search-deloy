interface SearchBarProps {
  compact?: boolean;
  defaultValue?: string;
  action?: string;
}

export function SearchBar({
  compact = false,
  defaultValue = "",
  action = "/search"
}: SearchBarProps) {
  return (
    <form
      action={action}
      method="get"
      className={`grid w-full gap-3 ${
        compact ? "md:grid-cols-[1fr_96px]" : "md:grid-cols-[1fr_120px]"
      }`}
    >
      <input
        defaultValue={defaultValue}
        name="q"
        placeholder="搜索台词，例如 bazinga、pizza..."
        className="h-14 w-full rounded-2xl border border-[#b8c4ff] bg-white px-5 text-base text-slate-900 shadow-[0_10px_30px_rgba(58,76,146,0.08)] outline-none ring-0 placeholder:text-slate-400 focus:border-[#6d7cff] focus:shadow-[0_12px_30px_rgba(91,108,255,0.16)]"
      />
      <button
        type="submit"
        className="h-14 rounded-2xl bg-accent px-6 font-semibold text-white shadow-[0_12px_24px_rgba(91,108,255,0.28)] transition hover:-translate-y-0.5 hover:brightness-105"
      >
        搜索
      </button>
    </form>
  );
}
