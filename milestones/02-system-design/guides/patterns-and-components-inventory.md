> **Status:** guide — how the framework learns and records the project's patterns & components.
> **Last updated at:** 2026-09-08 · **Milestone 2 · System Design.**

# Patterns & Components Inventory

For the framework to **validate and correct** a design ([validation-and-correction](./validation-and-correction.md)), it must first **know the project** — its recurring patterns and its components. This guide defines how that knowledge is learned, recorded, and kept honest. The inventory is the framework's memory of "how this project already does things", and it feeds the [Architecture](../../03-architecture/README.md) milestone.

```
Iron Law
THE INVENTORY RECORDS WHAT THE CODE DOES, NOT WHAT A DOC WISHES IT DID.
Every entry cites where it was observed; an entry with no citation is a rumour.
```

## 1. What the inventory is (and is not)

- **It is a record of observed reality** — the patterns and components that exist in the running system, each with a provenance mark.
- **It is not framework content.** — The framework owns the _idea_ of an inventory; the _contents_ are project-specific, learned per host. Swapping projects swaps the inventory, never the framework's behaviour.

## 2. How it is learned

```
1. READ    — explore the codebase (structure, entities, ports, adapters, flows)
2. OBSERVE — note recurring patterns: how does this project do persistence? errors? events? vendors?
3. NAME    — give each recurring pattern a stable name
4. CITE    — record where it was seen (path/symbol), with a provenance mark
5. RECONCILE — where code and docs disagree, code wins; flag the stale doc
```

- **Learn by reading, not by asking.** — Anything discoverable in the code is discovered, not put to the human; the human is consulted only for intent that the code cannot reveal.

## 3. Provenance marks

Every entry carries one — so a reader knows how much to trust it:

| Mark | Meaning |
|------|---------|
| **VERIFIED** | Observed directly in the running code / tests |
| **OWNER-STATED** | Asserted by the human owner; not yet code-verified |
| **ASSUMED ⏳** | Working assumption pending confirmation — must be resolved before it gates |

## 4. The component inventory

| Field | Fill with |
|-------|-----------|
| Component | Name used in the codebase |
| Responsibility | One sentence, no "and" |
| Owns (writes) / Reads | Facts it is source-of-truth for vs. consumes |
| Approach | Its named [design approach](./system-design-approaches.md) |
| Seen at | Path/symbol citation |
| Provenance | VERIFIED / OWNER-STATED / ASSUMED ⏳ |

## 5. The pattern inventory

Record the project's answer to each recurring concern, so a new design reuses it instead of reinventing it:

| Concern | The project's pattern | Seen at | Provenance |
|---------|-----------------------|---------|------------|
| Persistence | {{e.g. repository port + adapter}} | {{path}} | VERIFIED |
| Error handling | {{e.g. typed domain errors → transport mapping}} | {{path}} | VERIFIED |
| External vendors | {{e.g. one adapter per vendor behind a port}} | {{path}} | VERIFIED |
| Async/events | {{e.g. ack-then-work, at-least-once}} | {{path}} | OWNER-STATED |
| Composition/wiring | {{e.g. factory/resolver at one root}} | {{path}} | VERIFIED |
| Time | {{e.g. injected clock, never Date.now() below transport}} | {{path}} | VERIFIED |

## 6. Keeping it honest

- **Reconcile on every read.** — When the code has moved, correct the entry in place and note it; the inventory is a living record, not an archive.
- **Resolve every ASSUMED before it gates.** — An assumption may inform exploration but may never be the basis of a correction; promote it to VERIFIED or drop it.
- **Lines, not files.** — Updating the inventory adds/edits lines; it does not spawn dated snapshot files (see the [doc-fragment discipline](../../../_templates/doc-fragments/README.md)).

## 7. What it feeds

- **This milestone's [validation](./validation-and-correction.md)** — every correction cites an inventory entry.
- **The [Architecture](../../03-architecture/README.md) milestone** — the recorded patterns are the concrete shapes the DDD template must match for this project.

## Related

- [System design approaches](./system-design-approaches.md) · [How to understand the system](./how-to-understand-the-system.md) · [Validation & correction](./validation-and-correction.md)
