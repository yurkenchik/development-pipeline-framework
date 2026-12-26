> **Status:** room brief · **Milestone 3.** Spec: [`../ROOMS.md`](../ROOMS.md).
> **Last updated at:** 2026-12-26

# Architecture room

**Purpose.** Turn the design into a code shape: bounded contexts and their contracts, aggregates, use cases, ports and adapters, repositories, events, and the composition root. Recorded in one `ARCHITECTURE.md` and approved by the human before any behaviour is written (FW-DEC-20).

**Enter with.** Design room passed, and its documentation pass passed. Parked items for Architecture are shown first.

## Writes / Refused

| Writes | Refused |
|--------|---------|
| `ARCHITECTURE.md` ([template](../../03-architecture/_templates/ARCHITECTURE.template.md)), `adr/` · `DECISIONS.md` rows · `BLOCKERS.md` · evidence `architecture/` · **skeleton** in production paths: packages / folders, port interfaces, composition root, no behaviour · other paths (build setup, layering checks) | test paths · `REQUIREMENTS`, `BUSINESS_ANALYSIS`, `CONTEXT`, `core-design`, `happy-path` (frozen) |

"No behaviour" in the skeleton is judged at the gate (`AR-*`), not refused at write time ([`../ROOMS.md` §2](../ROOMS.md#2-what-each-room-may-write)).

## Human-only steps

- `pipeline approve`, once `ARCHITECTURE.md` is committed: shows the one-way decisions, then approves the document as it is now (ARC-171). Any later edit needs a new approval. This room cannot pass without it.
- Resolutions of each `NeedsConsideration` and each `TradeOffApplied` reason.

## How to work

[ddd-core-concepts](../../03-architecture/ddd-foundations/ddd-core-concepts.md) · [layering](../../03-architecture/ddd-foundations/layering.md) · [gof-patterns](../../03-architecture/ddd-foundations/gof-patterns.md) · vector guides: [java-spring-boot](../../03-architecture/java-spring-boot/STRUCTURE.md) · [typescript](../../03-architecture/typescript/STRUCTURE.md)

## Belongs here / Belongs elsewhere

| Belongs here | Belongs elsewhere |
|--------------|-------------------|
| "News feed and Subscriptions are separate contexts; the feed reads subscriptions through a port." | "Implement `findPublishedSince` with a query." → park for Testing (Green) |
| "Article is the aggregate root; status changes go through it." | "Assert the article can't be published twice." → park for Testing (Blue) |
| "Notifications subscribe to `ArticlePublished` (observer)." | "Design never said who may unpublish." → **Escape** to Design |

## Exit

`ValidationRun::Architecture` ([`AR-*`](../../03-architecture/CONSTRAINTS.md)), then the documentation pass.
