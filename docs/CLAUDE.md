# docs/

## Purpose
Long-form documentation that doesn't fit in CLAUDE.md files (which stay short and folder-scoped).

## What lives here
- `architecture.md` — System architecture diagram + walk-through
- `data-flow.md` — How a schema flows from upload → analysis → findings → migrations
- `threat-model.md` — Security posture, attack surface, mitigations
- `adr/` — Architecture Decision Records (one per significant decision)

## What does NOT live here
- ❌ Short folder-level docs (those are `CLAUDE.md` in each folder)
- ❌ User-facing docs (those will live in a separate `docs-site/` for the marketing/help site)
- ❌ API reference (generated from code via TypeDoc, not hand-written)

## ADR format
Each ADR is a numbered file: `adr/0001-feature-sliced-architecture.md`. Template:
```markdown
# ADR-NNNN: Title

## Status
Proposed | Accepted | Superseded by ADR-MMMM

## Context
What problem are we solving?

## Decision
What did we decide?

## Consequences
What are the trade-offs?
```

## Dependencies
- Reads from: nothing
- Read by: humans, mostly
