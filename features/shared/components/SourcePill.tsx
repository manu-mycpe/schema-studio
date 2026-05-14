import { Pill } from "@/features/shared/ui/Pill";
import type { FindingSource } from "@/shared/findings/types";

/** NORM / LINT / AI badge used on every finding card. */
export function SourcePill({ source }: { source: FindingSource }) {
  const map = {
    normalizer: { label: "NORM", variant: "blue" as const },
    linter: { label: "LINT", variant: "amber" as const },
    ai: { label: "AI", variant: "green" as const },
  };
  const { label, variant } = map[source];
  return <Pill variant={variant}>{label}</Pill>;
}
