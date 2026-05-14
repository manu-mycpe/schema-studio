"use client";

/**
 * Floating "Ask Claude" FAB. v1: an entry point — wiring to a real chat
 * lands in a later phase. For now it's a styled affordance that doesn't
 * trap the user when clicked.
 */
export function AskFab({
  onAsk,
}: {
  onAsk?: () => void;
}) {
  return (
    <button
      onClick={onAsk}
      aria-label="Ask Claude"
      className="fixed right-7 bottom-7 z-30 inline-flex items-center gap-2 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-elevated)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-ink)] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors hover:bg-[#161618]"
    >
      <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-to-br from-[var(--color-accent-orange)] to-[var(--color-accent-red)] text-[11px] font-semibold text-white">
        ✦
      </span>
      Ask Claude
      <span className="rounded-[4px] border border-[var(--color-hairline)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--color-ash)]">
        ⌘K
      </span>
    </button>
  );
}
