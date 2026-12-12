export function SearchBar({
  defaultValue = "",
  size = "lg",
}: {
  defaultValue?: string;
  size?: "lg" | "sm";
}) {
  const large = size === "lg";

  return (
    <form action="/search" method="get" role="search" className="relative w-full">
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder="Title, author, printer or place of publication…"
        autoComplete="off"
        spellCheck={false}
        aria-label="Search rare books"
        className={[
          "w-full border border-rule bg-white/80 text-ink shadow-[inset_0_1px_2px_rgba(60,45,20,0.05)] outline-none transition",
          "placeholder:text-ink-faint focus:border-accent/45 focus:bg-white focus:ring-4 focus:ring-accent/10",
          large
            ? "h-14 rounded-full pl-6 pr-32 text-[15px]"
            : "h-12 rounded-full pl-5 pr-28 text-sm",
        ].join(" ")}
      />
      <button
        type="submit"
        className={[
          "absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-ink font-medium text-paper transition hover:bg-accent",
          large ? "px-5 py-2.5 text-[13px]" : "px-4 py-2 text-xs",
        ].join(" ")}
      >
        Search
      </button>
    </form>
  );
}
