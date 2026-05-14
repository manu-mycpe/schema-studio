"use client";

import { Diamond, Fingerprint, Hash, Key } from "lucide-react";

const SIZE = 12;
const STROKE = 1.25;

const ITEMS: { label: string; icon: React.ReactNode }[] = [
  {
    label: "Primary key",
    icon: (
      <Key
        size={SIZE}
        strokeWidth={STROKE}
        className="text-[var(--color-accent-yellow)]"
      />
    ),
  },
  {
    label: "Foreign key",
    icon: (
      <span
        className="font-mono leading-none text-[var(--color-accent-blue)]"
        style={{ fontSize: SIZE + 1 }}
        aria-hidden
      >
        →
      </span>
    ),
  },
  {
    label: "Identity",
    icon: <Hash size={SIZE} strokeWidth={STROKE} />,
  },
  {
    label: "Unique",
    icon: <Fingerprint size={SIZE} strokeWidth={STROKE} />,
  },
  {
    label: "Nullable",
    icon: <Diamond size={SIZE} strokeWidth={STROKE} />,
  },
  {
    label: "Non-Nullable",
    icon: <Diamond size={SIZE} strokeWidth={STROKE} fill="currentColor" />,
  },
];

export function SchemaGraphLegend() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
      <div className="pointer-events-auto flex items-center gap-5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/85 px-4 py-1.5 font-mono text-[11px] text-[var(--color-charcoal)] backdrop-blur">
        {ITEMS.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            {item.icon}
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
