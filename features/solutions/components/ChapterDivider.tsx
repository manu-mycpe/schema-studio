export function ChapterDivider({
  numeral,
  title,
  subtitle,
  count,
}: {
  numeral: "I" | "II" | "III";
  title: string;
  subtitle: string;
  count: number;
}) {
  return (
    <header className="mt-16 mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span className="font-display text-[28px] leading-none tracking-[-0.015em] text-[var(--color-mute)]">
        {numeral}.
      </span>
      <h2 className="font-display text-[28px] leading-none tracking-[-0.015em] text-[var(--color-ink)]">
        {title}
      </h2>
      <span className="font-mono text-[12px] text-[var(--color-charcoal)]">
        {subtitle}
      </span>
      <span className="ml-auto font-mono text-[12px] text-[var(--color-ash)]">
        <em className="font-display not-italic text-[var(--color-ink)]">
          {count}
        </em>{" "}
        {count === 1 ? "finding" : "findings"}
      </span>
    </header>
  );
}
