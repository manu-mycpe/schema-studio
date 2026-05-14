"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/**
 * Right-side sliding drawer primitive. Used by:
 *   - Migration preview drawer (Solutions + Migrations)
 *   - Discuss drawer (Solutions)
 *   - Export drawer (Migrations)
 *
 * Rendered into a portal at `document.body` so `position: fixed` always
 * resolves against the viewport. Otherwise any ancestor with `contain: …`
 * (e.g. cards using `content-visibility: auto` for perf) would clip the
 * drawer into the ancestor's box.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 540,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <>
      <div
        aria-hidden
        className={cn(
          "fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] transition-opacity",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        style={{ width }}
        className={cn(
          "fixed top-0 right-0 z-50 h-full max-w-[92vw] border-l border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-full flex-col">
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--color-hairline)] px-6 py-5">
            <div className="min-w-0">
              <h2 className="font-display text-[22px] leading-[1.1] tracking-[-0.015em] text-[var(--color-ink)]">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1 text-[12.5px] text-[var(--color-charcoal)]">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--color-hairline)] text-[var(--color-charcoal)] hover:text-[var(--color-ink)]"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M2 2L10 10M10 2L2 10"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>
          <div className="grow overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <footer className="shrink-0 border-t border-[var(--color-hairline)] px-6 py-4">
              {footer}
            </footer>
          )}
        </div>
      </aside>
    </>,
    document.body,
  );
}
