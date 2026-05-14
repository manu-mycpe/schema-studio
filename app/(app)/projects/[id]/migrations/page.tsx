import { MigrationsPage } from "@/features/migrations/components/MigrationsPage";
import { DEMO_SCHEMA } from "@/features/canvas/lib/demo-schema";
import { lint } from "@/features/linter/engine";
import { normalize } from "@/features/normalizer";
import { mergeFindings } from "@/shared/findings/merge";
import { migrationsFromFindings } from "@/features/migrations/lib/from-findings";
import { sequence } from "@/features/migrations/lib/sequencer";

export default async function MigrationsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const schema = DEMO_SCHEMA;
  const findings = mergeFindings(lint(schema), normalize(schema));
  const drafts = migrationsFromFindings(findings);
  const ordered = sequence(drafts);
  const projectName = id === "demo" ? "E-commerce · demo" : id;
  return <MigrationsPage projectName={projectName} migrations={ordered} />;
}
