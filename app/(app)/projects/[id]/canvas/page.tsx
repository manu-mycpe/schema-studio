import { Canvas } from "@/features/canvas/components/Canvas";
import { DEMO_SCHEMA } from "@/features/canvas/lib/demo-schema";
import { PreviewCanvasLoader } from "@/features/canvas/components/PreviewCanvasLoader";

export default async function CanvasPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Preview-mode projects live entirely in the browser tab's sessionStorage.
  // Defer rendering to a client component that reads from sessionStorage.
  if (id.startsWith("preview-")) {
    return (
      <main className="canvas-grid relative h-[calc(100vh-64px)] w-full overflow-hidden">
        <PreviewCanvasLoader projectId={id} />
      </main>
    );
  }

  // Built-in demo schema for the "demo" project id.
  // Real persisted projects (post-Clerk) will load via `getLatestSnapshot(id)`.
  const schema = DEMO_SCHEMA;
  const projectName = id === "demo" ? "E-commerce · demo" : id;

  // Highlight the denormalized columns surfaced by the Phase 4 normalizer.
  const flaggedTables = ["public.orders", "public.order_items"];
  const flaggedColumns = [
    "public.orders.customer_email",
    "public.orders.customer_name",
    "public.orders.customer_phone",
    "public.orders.customer_address",
    "public.order_items.product_name",
    "public.order_items.product_sku",
  ];

  return (
    <main className="canvas-grid relative h-[calc(100vh-64px)] w-full overflow-hidden">
      <Canvas
        schema={schema}
        projectName={projectName}
        flaggedTables={flaggedTables}
        flaggedColumns={flaggedColumns}
      />
    </main>
  );
}
