> **Status:** room brief · **Milestone 2.** Spec: [`../ROOMS.md`](../ROOMS.md).
> **Last updated at:** 2026-12-26

# Design room

**Purpose.** Settle *how the system behaves* as a whole: the components, their boundaries, the data and control flow, the invariants and who guards each one, and the approach per component. No framework, no folders, no code.

**Enter with.** Requirements room passed, and its documentation pass passed. Parked items for Design are shown first.

## Writes / Refused

| Writes | Refused |
|--------|---------|
| `core-design.md`, `happy-path.md`, design inventory, `adr/` · `DECISIONS.md` rows · `BLOCKERS.md` · evidence `system-design/` (one file per validation pass) | test, production, other paths · `ARCHITECTURE` · `REQUIREMENTS`, `BUSINESS_ANALYSIS`, `CONTEXT` (frozen: a wrong requirement is an Escape) |

## Human-only steps

- The design itself is the human's. The AI validates and asks; it does not draw the design.
- `pipeline approve`, once `system-design.md` is committed: approves the design as it is now (DSN-006). Any later edit needs a new approval.
- The resolution of each correction.

## How to work

[how-to-understand-the-system](../../02-system-design/guides/how-to-understand-the-system.md) · [system-design-approaches](../../02-system-design/guides/system-design-approaches.md) · [patterns-and-components-inventory](../../02-system-design/guides/patterns-and-components-inventory.md) · [validation-and-correction](../../02-system-design/guides/validation-and-correction.md) · [focus-guide](../../02-system-design/guides/focus-guide.md)

## Belongs here / Belongs elsewhere

| Belongs here | Belongs elsewhere |
|--------------|-------------------|
| "The feed is assembled from the reader's subscriptions and the published articles." | "FeedService in `com.onlinenewsmagazine.feed.application`." → park for Architecture |
| "Only the editorial component may change an article's status." | "A JPA entity with `@Version`." → park for Architecture |
| "Notifications are sent asynchronously; a failure never blocks publishing." | "A test that publishing still succeeds when mail is down." → park for Testing |
| "Is this an observer here?" (pattern as a design approach) | "We forgot to require an unsubscribe." → **Escape** to Requirements, not a park |

## Exit

`ValidationRun::SystemDesign` ([`SD-*`](../../02-system-design/CONSTRAINTS.md)), then the documentation pass.
