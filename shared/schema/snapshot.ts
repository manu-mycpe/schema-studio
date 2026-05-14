import { eq, desc, and } from "drizzle-orm";
import { db } from "@/shared/db/client";
import { snapshots } from "@/shared/db/schema";
import type { Schema } from "./types";
import { hashSchema } from "./hash";

/**
 * Save a schema as a snapshot. Content-addressed: identical schemas dedupe.
 * Returns the hash, which is the second half of the snapshot's composite PK.
 */
export async function saveSnapshot(args: {
  projectId: string;
  schema: Schema;
}): Promise<{ hash: string; new: boolean }> {
  const hash = hashSchema(args.schema);
  const fullSchema: Schema = {
    ...args.schema,
    meta: { ...args.schema.meta, hash },
  };

  // Try insert; on conflict do nothing (snapshots are immutable).
  const inserted = await db
    .insert(snapshots)
    .values({
      projectId: args.projectId,
      hash,
      pgVersion: fullSchema.meta.pg_version,
      source: fullSchema.meta.source,
      schema: fullSchema,
    })
    .onConflictDoNothing()
    .returning({ hash: snapshots.hash });

  return { hash, new: inserted.length > 0 };
}

/** Load the latest snapshot for a project. */
export async function getLatestSnapshot(projectId: string) {
  const rows = await db
    .select()
    .from(snapshots)
    .where(eq(snapshots.projectId, projectId))
    .orderBy(desc(snapshots.capturedAt))
    .limit(1);
  return rows[0] ?? null;
}

/** Load a specific snapshot by (projectId, hash). */
export async function getSnapshot(projectId: string, hash: string) {
  const rows = await db
    .select()
    .from(snapshots)
    .where(and(eq(snapshots.projectId, projectId), eq(snapshots.hash, hash)))
    .limit(1);
  return rows[0] ?? null;
}
