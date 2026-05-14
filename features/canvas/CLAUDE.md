# features/canvas/

## Purpose
The **Canvas** tab. Renders the user's full schema as an interactive ERD using React Flow. Also exports a sub-graph extractor used by the Solutions page mini-canvas.

## Visual reference
`mockup-v4.html`, Canvas tab. Match it pixel-for-pixel.

## What lives here
### `components/`
- `Canvas.tsx` — Client Component, the React Flow shell with controls
- `TableNode.tsx` — Custom React Flow node rendering the `.tn` element from the mockup (header + column rows + footer)
- `FKEdge.tsx` — Custom edge with bezier path and optional dashed style for inferred relationships
- `Toolbar.tsx` — Zoom/pan/fit controls (top-left in mockup) using `useReactFlow()`
- `Minimap.tsx` — React Flow's `<MiniMap />` themed to match the mockup
- `Legend.tsx` — Static bottom-left legend
- `CanvasTitle.tsx` — Editorial overlay in top-left

### `lib/`
- `layout.ts` — `elkjs` wrapper. `(schema: Schema) => { nodes, edges }` with positions.
- `persistence.ts` — Save/load node positions to `shared/db/node_layouts` table per snapshot.
- `mini-extract.ts` — Take a Schema + a finding's affected tables → return a tiny 380×240 sub-graph for the Solutions page MiniCanvas.

## What does NOT live here
- ❌ The Schema model itself (lives in `shared/schema/`)
- ❌ The mini-canvas React component (lives in `features/solutions/components/MiniCanvas.tsx` — it imports the data from `mini-extract.ts` here)

## Key entry points
- `components/Canvas.tsx` — what gets rendered by `app/(app)/projects/[id]/canvas/page.tsx`
- `lib/layout.ts` — the elkjs adapter
- `lib/mini-extract.ts` — the subgraph extractor

## Libraries used
- `@xyflow/react` (React Flow) — canvas
- `elkjs` — auto-layout

## Dependencies
- Reads from: `shared/schema`, `shared/findings` (for flagged table indicators)
- Read by: `app/(app)/projects/[id]/canvas/page.tsx`, `features/solutions/components/MiniCanvas.tsx`
