import type { Finding, FindingSource } from "@/shared/findings/types";

export type ChapterId = "normalization" | "linter" | "ai";

export type Chapter = {
  id: ChapterId;
  source: FindingSource;
  numeral: "I" | "II" | "III";
  title: string;
  subtitle: string;
  findings: Finding[];
};

const META: Record<ChapterId, Omit<Chapter, "findings">> = {
  normalization: {
    id: "normalization",
    source: "normalizer",
    numeral: "I",
    title: "Normalization",
    subtitle: "1NF · 2NF · 3NF · BCNF — formal analysis from the schema shape.",
  },
  linter: {
    id: "linter",
    source: "linter",
    numeral: "II",
    title: "Linter",
    subtitle:
      "Deterministic rules borrowed from pg_lint, schemaspy, azimutt, bytebase, and custom checks.",
  },
  ai: {
    id: "ai",
    source: "ai",
    numeral: "III",
    title: "AI critique",
    subtitle:
      "Claude reviewed your schema for things the rules miss — context, intent, anti-patterns.",
  },
};

export function groupBySource(findings: Finding[]): Chapter[] {
  const groups: Record<ChapterId, Finding[]> = {
    normalization: [],
    linter: [],
    ai: [],
  };
  for (const f of findings) {
    if (f.source === "normalizer") groups.normalization.push(f);
    else if (f.source === "linter") groups.linter.push(f);
    else if (f.source === "ai") groups.ai.push(f);
  }
  return (Object.keys(groups) as ChapterId[]).map((id) => ({
    ...META[id],
    findings: groups[id],
  }));
}
