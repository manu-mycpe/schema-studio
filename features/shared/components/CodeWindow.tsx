import { cn } from "@/lib/cn";

/**
 * Resend-style code well: dark surface-deep background, three traffic-light
 * dots, optional tab strip, hairline border.
 */
export function CodeWindow({
  language,
  code,
  className,
}: {
  language?: string;
  code: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[10px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-deep)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-red)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-yellow)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent-green)]" />
        </div>
        {language && (
          <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
            {language}
          </span>
        )}
      </div>
      <pre className="overflow-auto px-4 py-4 font-mono text-[12.5px] leading-[1.55] text-[var(--color-body)]">
        {code}
      </pre>
    </div>
  );
}
