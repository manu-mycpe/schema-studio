import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { analyzeWithAI } from "@/features/ai/prompts/analyze";
import { lint } from "@/features/linter/engine";
import { normalize } from "@/features/normalizer";
import { mergeFindings } from "@/shared/findings/merge";
import { db } from "@/shared/db/client";
import { projects, snapshots, findings as findingsTable } from "@/shared/db/schema";

export const runtime = "nodejs";
// Opus 4.7 analysis on a non-trivial schema can take 90-180s; 300 is the
// Pro-plan ceiling. Move to a queue/durable workflow if you hit this often.
export const maxDuration = 300;

const Body = z.object({
  projectId: z.string().uuid(),
  snapshotHash: z.string().min(1),
  /** Skip AI (useful for fast preview of deterministic findings only). */
  skipAi: z.boolean().optional(),
});

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "bad body" },
      { status: 400 },
    );
  }

  const owned = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, body.projectId), eq(projects.ownerId, userId)))
    .limit(1);
  if (owned.length === 0) {
    return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  }

  const snap = await db
    .select()
    .from(snapshots)
    .where(
      and(
        eq(snapshots.projectId, body.projectId),
        eq(snapshots.hash, body.snapshotHash),
      ),
    )
    .limit(1);
  if (snap.length === 0) {
    return NextResponse.json({ ok: false, error: "snapshot not found" }, { status: 404 });
  }
  const schema = snap[0].schema;

  const linterFindings = lint(schema);
  const normFindings = normalize(schema);
  const aiFindings = body.skipAi ? [] : await analyzeWithAI({ schema });

  const merged = mergeFindings(linterFindings, normFindings, aiFindings);

  // Persist each finding so the Solutions page can read it server-side.
  await db.transaction(async (tx) => {
    for (const f of merged) {
      await tx
        .insert(findingsTable)
        .values({
          id: f.id,
          projectId: body.projectId,
          snapshotHash: body.snapshotHash,
          body: f,
        })
        .onConflictDoUpdate({
          target: findingsTable.id,
          set: { body: f },
        });
    }
  });

  return NextResponse.json({ ok: true, count: merged.length });
}
