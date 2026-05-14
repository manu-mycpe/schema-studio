import { SolutionsPage } from "@/features/solutions/components/SolutionsPage";
import { PreviewSolutionsLoader } from "@/features/solutions/components/PreviewSolutionsLoader";
import { DEMO_SCHEMA } from "@/features/canvas/lib/demo-schema";
import { lint } from "@/features/linter/engine";
import { normalize } from "@/features/normalizer";
import { mergeFindings } from "@/shared/findings/merge";
import { computeScores } from "@/shared/findings/score";

export default async function SolutionsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Preview-mode projects live entirely in the browser tab's sessionStorage.
  // Defer to a client component that reads the uploaded schema and runs
  // linter + normalizer locally.
  if (id.startsWith("preview-")) {
    return <PreviewSolutionsLoader projectId={id} />;
  }

  // Phase 6 v1: demo path runs linter + normalizer against the built-in
  // e-commerce schema. Real persisted projects will read findings from
  // Neon (written by /api/analyze).
  const schema = DEMO_SCHEMA;
  const lintFindings = lint(schema);
  const normFindings = normalize(schema);
  const findings = mergeFindings(lintFindings, normFindings);
  const scores = computeScores(findings);
  const projectName = id === "demo" ? "E-commerce · demo" : id;

  return (
    <SolutionsPage
      schema={schema}
      findings={findings}
      scores={scores}
      projectName={projectName}
    />
  );
}
