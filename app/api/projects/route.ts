import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/shared/db/client";
import { projects, users } from "@/shared/db/schema";
import { eq } from "drizzle-orm";
import { isPreviewMode } from "@/shared/auth/dev-mode";

export const runtime = "nodejs";

const Body = z.object({
  name: z.string().min(1).max(120).trim(),
  description: z.string().max(1000).optional(),
});

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "invalid body";
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }

  // Preview mode: no Clerk, no DB. Return a synthetic preview id so the
  // client can stash the project in sessionStorage and proceed.
  if (isPreviewMode()) {
    return NextResponse.json({
      ok: true,
      preview: true,
      id: `preview-${crypto.randomUUID()}`,
      name: body.name,
    });
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // Ensure a users row exists for the Clerk userId. Snapshots / projects
  // FK into users, so a missing mirror row would break the insert.
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (existing.length === 0) {
    await db.insert(users).values({ id: userId, email: "" }).onConflictDoNothing();
  }

  const [row] = await db
    .insert(projects)
    .values({
      name: body.name,
      description: body.description,
      ownerId: userId,
    })
    .returning({ id: projects.id });

  return NextResponse.json({ ok: true, id: row.id });
}
