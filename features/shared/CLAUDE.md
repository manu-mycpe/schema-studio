# features/shared/

## Purpose
UI components and primitives used across **multiple features**. If a component is used by only one feature, it lives there — not here.

## What lives here
### `components/`
- `NavBar.tsx` — Top navigation with logo + tab pills + connection status + sync button
- `Drawer.tsx` — The right-side slide-over primitive (used by MigrationDrawer, DiscussDrawer, ExportDrawer)
- `CodeWindow.tsx` — Resend-style code block with traffic-light dots + filename header + syntax-highlighted body
- `SourcePill.tsx` — The colored `NORM` / `LINT` / `AI` pill seen on every finding and migration
- `AskFab.tsx` — Floating bottom-right "Ask Claude" button (opens DiscussDrawer un-scoped)
- `Glow.tsx` — Atmospheric radial-gradient wash for section tops (orange / blue / green)
- `ConnectionStatus.tsx` — The "ecommerce_prod · Connected" indicator in the nav

### `ui/`
Lower-level primitives (shadcn-derived, customized to match `DESIGN.md`):
- `Button.tsx` — `btn-primary` (white pill), `btn-outline`, `btn-ghost`
- `Pill.tsx` — Generic pill for tags/badges
- `Toggle.tsx` — Before/After-style toggle
- `Input.tsx` — Text input matching `DESIGN.md` token spec
- `Tooltip.tsx`

## What does NOT live here
- ❌ Feature-specific components — if it's only used in Solutions, it goes in `features/solutions/components/`
- ❌ Pure business logic — that's `lib/` in the relevant feature
- ❌ Layout shells for routes — those are in `app/`

## Conventions
- Components here must work without depending on any single feature's data shape.
- The Drawer primitive is composable: concrete drawers in `features/{solutions,migrations}/components/` use it via children.

## Dependencies
- Reads from: `shared/` (top-level — for `Finding`, `Schema` types when needed)
- Read by: All `features/*` and `app/*`
