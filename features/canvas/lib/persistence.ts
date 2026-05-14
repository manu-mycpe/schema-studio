"use server";

import { and, eq } from "drizzle-orm";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/shared/db/client";
import { nodeLayouts, projects } from "@/shared/db/schema";

/**
 * Persist the user's manual node positions for a snapshot.
 * Upsert keyed by (project_id, snapshot_hash).
 */
export async function saveNodePositions(args: {
  projectId: string;
  snapshotHash: string;
  positions: Record<string, { x: number; y: number }>;
}): Promise<{ ok: boolean }> {
  const { userId } = await auth();
  if (!userId) return { ok: false };

  // Ownership check.
  const owned = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, args.projectId), eq(projects.ownerId, userId)))
    .limit(1);
  if (owned.length === 0) return { ok: false };

  await db
    .insert(nodeLayouts)
    .values({
      projectId: args.projectId,
      snapshotHash: args.snapshotHash,
      positions: args.positions,
    })
    .onConflictDoUpdate({
      target: [nodeLayouts.projectId, nodeLayouts.snapshotHash],
      set: { positions: args.positions, updatedAt: new Date() },
    });

  return { ok: true };
}

export async function loadNodePositions(args: {
  projectId: string;
  snapshotHash: string;
}): Promise<Record<string, { x: number; y: number }> | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const owned = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, args.projectId), eq(projects.ownerId, userId)))
    .limit(1);
  if (owned.length === 0) return null;

  const row = await db
    .select({ positions: nodeLayouts.positions })
    .from(nodeLayouts)
    .where(
      and(
        eq(nodeLayouts.projectId, args.projectId),
        eq(nodeLayouts.snapshotHash, args.snapshotHash),
      ),
    )
    .limit(1);
  return row[0]?.positions ?? null;
}
