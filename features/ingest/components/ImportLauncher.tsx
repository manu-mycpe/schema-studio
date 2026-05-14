"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/features/shared/ui/Button";
import { UploadDialog } from "./UploadDialog";

type Step = "closed" | "name" | "import";

const PROJECT_KEY = (id: string) => `schema-studio:project:${id}`;
const SCHEMA_KEY = (id: string) => `schema-studio:schema:${id}`;

export function ImportLauncher({ variant = "primary" }: { variant?: "primary" | "ghost" | "outline" }) {
  const [step, setStep] = useState<Step>("closed");
  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (step === "name") {
      // Focus the project-name input when the modal opens.
      requestAnimationFrame(() => nameInputRef.current?.focus());
    }
  }, [step]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && step !== "closed") close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function close() {
    setStep("closed");
    setName("");
    setProjectId(null);
    setError(null);
  }

  async function createProject() {
    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not create project.");
        return;
      }
      if (json.preview) {
        // Stash project metadata client-side; nothing is persisted server-side.
        sessionStorage.setItem(
          PROJECT_KEY(json.id),
          JSON.stringify({ name: json.name }),
        );
      }
      setProjectId(json.id);
      setStep("import");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create project.");
    } finally {
      setBusy(false);
    }
  }

  function onIngested(hash: string, preview?: { schema: unknown }) {
    if (!projectId) return;
    if (preview?.schema) {
      // Preview mode — server returned the parsed schema inline.
      sessionStorage.setItem(SCHEMA_KEY(projectId), JSON.stringify(preview.schema));
    }
    router.push(`/projects/${projectId}/canvas?h=${encodeURIComponent(hash)}`);
  }

  return (
    <>
      <Button variant={variant} onClick={() => setStep("name")}>
        Import schema
      </Button>

      {step !== "closed" && (
        <div
          className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-black/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            className="flex min-h-full items-start justify-center px-4 py-10 sm:items-center"
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >

          {step === "name" && (
            <div className="w-full max-w-[440px] rounded-[12px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
                New project
              </p>
              <h2 className="mt-2 font-display text-[32px] leading-[1.1] tracking-[-0.02em]">
                Name your project.
              </h2>
              <p className="mt-2 text-[13px] leading-[1.55] text-[var(--color-charcoal)]">
                One project per imported schema. You can rename it later.
              </p>

              <input
                ref={nameInputRef}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !busy) createProject();
                }}
                placeholder="e.g. core-api, billing-db"
                className="mt-5 w-full rounded-[8px] border border-[var(--color-hairline-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono text-[13.5px] text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
              />

              {error && (
                <p className="mt-3 rounded-[8px] border border-[rgba(255,32,71,0.35)] bg-[rgba(255,32,71,0.08)] px-3 py-2 text-[12.5px] text-[var(--color-accent-red)]">
                  {error}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={close}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !name.trim()}
                  onClick={createProject}
                >
                  {busy ? "Creating…" : "Continue →"}
                </Button>
              </div>
            </div>
          )}

          {step === "import" && projectId && (
            <UploadDialog
              projectId={projectId}
              onIngested={onIngested}
              onCancel={close}
            />
          )}
          </div>
        </div>
      )}
    </>
  );
}
