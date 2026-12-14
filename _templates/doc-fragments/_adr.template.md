---
status: {{proposed | accepted | superseded-by NNNN}}
date: {{YYYY-MM-DD}}
---

# {{NNNN}} — {{Title}}

> Placed as `adr/NNNN-<kebab-title>.md` and listed in `adr/README.md` (DOC-013). Only for a decision that is hard to reverse **and** surprising **and** a real trade-off; anything smaller is a `DECISIONS.md` row. Once accepted, this file changes only through its `status` — a changed decision is a new ADR that supersedes this one.

## Context

{{The forces at play: requirements, constraints, what is known and what is not. Provenance-marked.}}

## Decision

{{What we decided, stated so an implementer without this conversation can act on it.}}

## Why

{{The reasoning; the defect avoided or the value gained.}}

## Alternatives rejected

| Alternative | Why not |
|-------------|---------|
| {{option}} | {{reason}} |

## Consequences

- {{what becomes easier / harder; what is now locked in}}

## Refactor triggers (if any)

- {{If <pending answer / assumption> turns out <X>, change <Y>.}} `ASSUMED ⏳`
