"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/features/shared/ui/Button";
import { Canvas } from "@/features/canvas/components/Canvas";
import type { Schema } from "@/shared/schema/types";

/**
 * Client-side canvas loader for preview-mode projects (dev without Clerk/DB).
 * Reads the schema JSON from sessionStorage and renders the regular Canvas.
 */
export function PreviewCanvasLoader({ projectId }: { projectId: string }) {
  const [schema, setSchema] = useState<Schema | null>(null);
  const [name, setName] = useState<string>(projectId);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`schema-studio:schema:${projectId}`);
      if (!raw) {
        setMissing(true);
        return;
      }
      setSchema(JSON.parse(raw) as Schema);
      const meta = sessionStorage.getItem(`schema-studio:project:${projectId}`);
      if (meta) {
        try {
          const parsed = JSON.parse(meta) as { name?: string };
          if (parsed.name) setName(parsed.name);
        } catch {
          /* ignore */
        }
      }
    } catch {
      setMissing(true);
    }
  }, [projectId]);

  if (missing) {
    return (
      <div className="mx-auto max-w-[640px] px-8 py-32 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
          Preview snapshot not found
        </p>
        <h2 className="mt-3 font-display text-[36px] leading-[1.1] tracking-[-0.02em]">
          This preview project is empty.
        </h2>
        <p className="mt-4 text-[14px] leading-[1.55] text-[var(--color-charcoal)]">
          Preview projects are only stored in this browser tab&apos;s memory.
          They&apos;re cleared on tab close. Re-import to continue, or open the
          built-in demo.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/projects">
            <Button variant="primary">Back to projects</Button>
          </Link>
          <Link href="/projects/demo/canvas">
            <Button variant="outline">Open demo</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!schema) {
    return (
      <div className="grid h-full place-items-center">
        <p className="font-mono text-[12px] text-[var(--color-mute)]">
          loading preview…
        </p>
      </div>
    );
  }

  return <Canvas schema={schema} projectName={name} />;
}
