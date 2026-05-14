import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { ingest } from "@/features/ingest/lib/ingest";
import { saveSnapshot } from "@/shared/schema/snapshot";
import { hashSchema } from "@/shared/schema/hash";
import { db } from "@/shared/db/client";
import { projects } from "@/shared/db/schema";
import { isPreviewMode } from "@/shared/auth/dev-mode";

export const runtime = "nodejs";

const Body = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("ddl-paste"),
    projectId: z.string().min(1),
    text: z.string().min(1).max(2_000_000),
  }),
  z.object({
    source: z.literal("pg-dump"),
    projectId: z.string().min(1),
    text: z.string().min(1).max(20_000_000),
  }),
  z.object({
    source: z.literal("json-query"),
    projectId: z.string().min(1),
    payload: z.unknown(),
  }),
  z.object({
    source: z.literal("agent-export"),
    projectId: z.string().min(1),
    markdown: z.string().min(1).max(2_000_000),
  }),
]);

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "invalid body";
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }

  const result =
    body.source === "json-query"
      ? ingest({ source: "json-query", payload: body.payload })
      : body.source === "agent-export"
        ? ingest({ source: "agent-export", markdown: body.markdown })
        : ingest({ source: body.source, text: body.text });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  // Preview mode: no Clerk, no DB. Hash the schema and return it inline
  // for the client to stash in sessionStorage.
  if (isPreviewMode()) {
    const hash = hashSchema(result.schema);
    const schema = { ...result.schema, meta: { ...result.schema.meta, hash } };
    return NextResponse.json({
      ok: true,
      preview: true,
      hash,
      schema,
      tables: schema.tables.length,
    });
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // Ownership check — return 404 (not 403) to avoid leaking project existence.
  const owned = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, body.projectId), eq(projects.ownerId, userId)))
    .limit(1);
  if (owned.length === 0) {
    return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  }

  const persisted = await saveSnapshot({
    projectId: body.projectId,
    schema: result.schema,
  });

  return NextResponse.json({
    ok: true,
    hash: persisted.hash,
    isNew: persisted.new,
    tables: result.schema.tables.length,
  });
}
