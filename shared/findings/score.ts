import type { Finding, FindingSource } from "./types";

/** Per-source grade displayed in the ScoreCard at the top of Solutions. */
export type SourceScore = {
  source: FindingSource;
  score: number; // 0..100
  grade: string; // "A+" / "A" / "A-" / "B+" / "B" / "B-" / "C" / "D" / "F"
  counts: { critical: number; warning: number; info: number };
};

export function computeScores(findings: Finding[]): SourceScore[] {
  const bySource: Record<FindingSource, Finding[]> = {
    linter: [],
    normalizer: [],
    ai: [],
  };
  for (const f of findings) bySource[f.source].push(f);

  return (Object.keys(bySource) as FindingSource[]).map((source) => {
    const list = bySource[source];
    const counts = {
      critical: list.filter((f) => f.severity === "critical").length,
      warning: list.filter((f) => f.severity === "warning").length,
      info: list.filter((f) => f.severity === "info").length,
    };
    const penalty =
      counts.critical * 30 + counts.warning * 10 + counts.info * 2;
    const score = Math.max(0, 100 - penalty);
    return { source, score, grade: gradeFor(score), counts };
  });
}

function gradeFor(s: number): string {
  if (s >= 97) return "A+";
  if (s >= 93) return "A";
  if (s >= 90) return "A-";
  if (s >= 87) return "B+";
  if (s >= 83) return "B";
  if (s >= 80) return "B-";
  if (s >= 70) return "C";
  if (s >= 60) return "D";
  return "F";
}
