import { MarketingNav } from "@/features/shared/components/MarketingNav";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <MarketingNav />
      <div className="pt-14">{children}</div>
    </div>
  );
}
