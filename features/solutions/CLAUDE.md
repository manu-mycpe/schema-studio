# features/solutions/

## Purpose
The **Solutions** tab. Surfaces findings from all three analyzers (linter, normalizer, AI) as editorial-styled cards organized into three Roman-numeral chapters (I. Normalization · II. Linter rules · III. AI observations).

## Visual reference
`mockup-v4.html`, Solutions tab. Match it pixel-for-pixel.

## What lives here
### `components/`
- `SolutionsPage.tsx` — Top-level layout (Server Component shell + Client Component for filters/drawers)
- `ScoreCard.tsx` — One of the three Lighthouse-style score cards at top (NORM / LINT / AI). Shows grade letter, progress bar, finding count, source tool list.
- `FilterBar.tsx` — All / Critical / Warning / Info / By source filter pills + sort dropdown
- `ChapterDivider.tsx` — `I. Normalization` / `II. Linter rules` / `III. AI observations` editorial section break
- `FindingCard.tsx` — A single finding card (source pill + ID + severity + title + body + impact metrics + actions)
- `MiniCanvas.tsx` — The 380×240 sub-graph visualization on the right side of every finding (uses `features/canvas/lib/mini-extract.ts`)
- `MigrationDrawer.tsx` — Slide-over panel when "Preview migration" is clicked (uses `features/shared/components/Drawer.tsx`)
- `DiscussDrawer.tsx` — Slide-over panel for AI conversation, with pinned-context card and streaming chat thread

### `lib/`
- `group.ts` — Group findings into chapters by source
- `score.ts` — Compute the grade letter for a score card

## What does NOT live here
- ❌ Finding generation logic — that's in `features/linter/`, `features/normalizer/`, `features/ai/`
- ❌ The unified Finding type — that's in `shared/findings/types.ts`
- ❌ The migration SQL generation — that's in `features/migrations/lib/`

## Interaction model
- Default: scroll the findings list
- Click any "Preview migration" button → opens `MigrationDrawer`
- Click any "Discuss" link → opens `DiscussDrawer` with that finding pinned as context
- Click the floating "Ask Claude" FAB or press ⌘K → opens `DiscussDrawer` un-scoped
- ESC or backdrop click → close drawer

## Key entry points
- `components/SolutionsPage.tsx` — what `app/(app)/projects/[id]/solutions/page.tsx` renders
- `components/FindingCard.tsx` — the central reusable card
- `components/MiniCanvas.tsx` — the per-finding visualization

## Dependencies
- Reads from: `shared/findings`, `shared/schema`, `features/canvas/lib/mini-extract`, `features/ai/lib/conversation`
- Read by: `app/(app)/projects/[id]/solutions/page.tsx`
