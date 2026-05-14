"use client";

import { useState, useRef, useEffect } from "react";
import { Drawer } from "@/features/shared/components/Drawer";
import { Button } from "@/features/shared/ui/Button";
import { cn } from "@/lib/cn";
import type { Finding } from "@/shared/findings/types";

type Msg = { role: "user" | "assistant"; content: string };

export function DiscussDrawer({
  open,
  onClose,
  finding,
}: {
  open: boolean;
  onClose: () => void;
  finding: Finding;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    if (!input.trim() || streaming) return;
    const userMsg = { role: "user" as const, content: input.trim() };
    setMessages((m) => [...m, userMsg, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/ai/discuss", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          findingId: finding.id,
          // projectId + snapshotHash injected by server route from context
          // when real data flow lands. For Phase 6 demo this fails gracefully.
          projectId: "00000000-0000-0000-0000-000000000000",
          snapshotHash: "demo",
          history: [...messages, userMsg],
        }),
      });
      if (!res.body) throw new Error("no stream body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => {
          const next = [...m];
          next[next.length - 1] = { role: "assistant", content: acc };
          return next;
        });
      }
    } catch (e) {
      setMessages((m) => {
        const next = [...m];
        next[next.length - 1] = {
          role: "assistant",
          content: `*Discuss is offline in the demo project — wire up a real snapshot to enable Claude chat.*`,
        };
        return next;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Discuss with Claude"
      subtitle={finding.title}
      width={520}
      footer={
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Claude about this finding…"
            rows={2}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                send();
              }
            }}
            className="grow resize-none rounded-[8px] border border-[var(--color-hairline-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono text-[12.5px] text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
          />
          <Button
            size="sm"
            variant="primary"
            disabled={streaming || input.trim() === ""}
            onClick={send}
          >
            {streaming ? "…" : "Send"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {messages.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-deep)] p-4">
            <p className="text-[13px] text-[var(--color-charcoal)] leading-[1.55]">
              Claude has the schema and this finding in context. Ask about
              trade-offs, alternative migrations, or risk to existing queries.
            </p>
          </div>
        ) : null}
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              "rounded-[10px] px-4 py-3 text-[13.5px] leading-[1.55]",
              m.role === "user"
                ? "self-end bg-[var(--color-surface-elevated)] text-[var(--color-ink)]"
                : "bg-[var(--color-surface-deep)] text-[var(--color-body)]",
            )}
          >
            {m.content || (
              <span className="text-[var(--color-ash)]">…</span>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </Drawer>
  );
}
