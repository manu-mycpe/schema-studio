"use client";

import { useState } from "react";
import { useReactFlow } from "@xyflow/react";
import {
  Check,
  Copy,
  Download,
  LayoutGrid,
  List,
  Maximize2,
  Minus,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { Schema } from "@/shared/schema/types";
import { serializeSchemaToSql } from "@/features/canvas/lib/serialize-sql";

export function Toolbar({
  schema,
  onAutoLayout,
  sidebarOpen,
  onToggleSidebar,
}: {
  schema: Schema;
  onAutoLayout: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const rf = useReactFlow();
  const [copied, setCopied] = useState(false);

  async function handleCopySql() {
    const sql = serializeSchemaToSql(schema);
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Fallback: open a window with the text so the user can copy manually.
      const w = window.open("", "_blank");
      if (w) {
        w.document.body.innerText = sql;
      }
    }
  }

  async function handleExportPng() {
    const el = document.querySelector(
      ".react-flow__viewport",
    ) as HTMLElement | null;
    if (!el) return;
    const { toPng } = await import("html-to-image");
    const dataUrl = await toPng(el, {
      backgroundColor: "#000000",
      pixelRatio: 2,
      filter: (node) =>
        !(node instanceof HTMLElement && node.classList.contains("react-flow__minimap")),
    });
    const a = document.createElement("a");
    a.setAttribute("download", "schema.png");
    a.setAttribute("href", dataUrl);
    a.click();
  }

  return (
    <>
      {/* Top-right action pill */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/85 p-1 backdrop-blur">
        <ToolButton
          title="Tables"
          onClick={onToggleSidebar}
          aria-pressed={sidebarOpen}
          className={cn(
            sidebarOpen &&
              "bg-[var(--color-surface-elevated)] text-[var(--color-ink)]",
          )}
        >
          <List className="h-3.5 w-3.5" />
          <span className="px-1 text-[11px]">Tables</span>
        </ToolButton>
        <ToolButton title="Auto layout" onClick={onAutoLayout}>
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="px-1 text-[11px]">Auto layout</span>
        </ToolButton>
        <ToolButton title="Copy as SQL" onClick={handleCopySql}>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[var(--color-accent-green)]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span className="px-1 text-[11px]">
            {copied ? "Copied" : "Copy as SQL"}
          </span>
        </ToolButton>
        <ToolButton title="Export as PNG" onClick={handleExportPng}>
          <Download className="h-3.5 w-3.5" />
          <span className="px-1 text-[11px]">PNG</span>
        </ToolButton>
      </div>

      {/* Bottom-left zoom pill */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/85 p-1 backdrop-blur">
        <ToolButton title="Zoom out" onClick={() => rf.zoomOut({ duration: 200 })}>
          <Minus className="h-3.5 w-3.5" />
        </ToolButton>
        <ToolButton title="Zoom in" onClick={() => rf.zoomIn({ duration: 200 })}>
          <Plus className="h-3.5 w-3.5" />
        </ToolButton>
        <ToolButton
          title="Fit to view"
          onClick={() => rf.fitView({ padding: 0.15, duration: 250 })}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </ToolButton>
      </div>
    </>
  );
}

function ToolButton({
  title,
  children,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      title={title}
      aria-label={title}
      {...rest}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[var(--color-charcoal)] outline-none transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-ink)] focus-visible:bg-[var(--color-surface-elevated)] focus-visible:text-[var(--color-ink)] focus-visible:ring-1 focus-visible:ring-[var(--color-hairline-strong)]",
        className,
      )}
    >
      {children}
    </button>
  );
}
