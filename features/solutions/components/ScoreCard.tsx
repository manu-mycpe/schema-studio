import { cn } from "@/lib/cn";
import type { SourceScore } from "@/shared/findings/score";

const LABELS: Record<
  SourceScore["source"],
  { eyebrow: string; subtitle: string; tools: string; dot: string }
> = {
  normalizer: {
    eyebrow: "I · Normalization",
    subtitle: "Formal violations",
    tools: "1NF · 2NF · 3NF · BCNF",
    dot: "bg-[var(--color-accent-blue)]",
  },
  linter: {
    eyebrow: "II · Linter",
    subtitle: "Deterministic rules",
    tools: "pg_lint · schemaspy · azimutt · bytebase",
    dot: "bg-[var(--color-accent-yellow)]",
  },
  ai: {
    eyebrow: "III · AI critique",
    subtitle: "Context-aware review",
    tools: "claude opus 4.7",
    dot: "bg-[var(--color-accent-green)]",
  },
};

export function ScoreCard({
  score,
  active = false,
}: {
  score: SourceScore;
  active?: boolean;
}) {
  const { eyebrow, subtitle, tools, dot } = LABELS[score.source];
  const totalFindings =
    score.counts.critical + score.counts.warning + score.counts.info;

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[12px] border bg-[var(--color-surface-card)] p-6 transition-colors",
        active
          ? "border-[var(--color-ink)]"
          : "border-[var(--color-hairline-strong)]",
      )}
    >
      <header className="flex items-start justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
          {eyebrow}
        </p>
        <span className={cn("mt-1 h-2 w-2 rounded-full", dot)} />
      </header>

      <p className="mt-5 font-display text-[68px] leading-none tracking-[-0.02em] text-[var(--color-ink)]">
        {score.grade}
      </p>

      <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-[var(--color-hairline)]">
        <div
          className={cn("h-full rounded-full", dot)}
          style={{ width: `${score.score}%` }}
        />
      </div>

      <p className="mt-4 text-[13.5px] text-[var(--color-body)]">
        <strong className="font-medium text-[var(--color-ink)]">
          {totalFindings}
        </strong>{" "}
        {totalFindings === 1 ? "finding" : "findings"} · {subtitle}
      </p>

      <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
        {tools}
      </p>
    </article>
  );
}
