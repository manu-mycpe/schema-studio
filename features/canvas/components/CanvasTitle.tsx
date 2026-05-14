export function CanvasTitle({
  projectName,
  tableCount,
  columnCount,
  schemaHash,
}: {
  projectName: string;
  tableCount: number;
  columnCount: number;
  schemaHash?: string;
}) {
  return (
    <div className="pointer-events-none absolute top-8 left-8 z-10 max-w-[640px]">
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
        Canvas · {tableCount} tables · {columnCount} columns
        {schemaHash && (
          <span className="ml-2 text-[var(--color-stone)]">
            {schemaHash.slice(0, 8)}
          </span>
        )}
      </p>
      <h1 className="mt-3 font-display text-[56px] leading-[0.95] tracking-[-0.015em] text-[var(--color-ink)]">
        {projectName},{" "}
        <span className="italic text-[var(--color-charcoal)]">in full.</span>
      </h1>
    </div>
  );
}
