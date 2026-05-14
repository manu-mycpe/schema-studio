import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/shared/db/client";
import { projects, snapshots, findings } from "@/shared/db/schema";
import { discussStream } from "@/features/ai/prompts/discuss";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  projectId: z.string().uuid(),
  snapshotHash: z.string().min(1),
  findingId: z.string().min(1),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(8_000),
      }),
    )
    .max(40),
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

  const findingRow = await db
    .select()
    .from(findings)
    .where(eq(findings.id, body.findingId))
    .limit(1);
  if (findingRow.length === 0) {
    return NextResponse.json({ ok: false, error: "finding not found" }, { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of discussStream({
          schema: snap[0].schema,
          finding: findingRow[0].body,
          history: body.history,
        })) {
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (e) {
        controller.enqueue(
          encoder.encode(
            `\n\n[error: ${e instanceof Error ? e.message : "stream failed"}]`,
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
