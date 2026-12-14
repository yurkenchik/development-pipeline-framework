> **Status:** pass brief · **Milestone 4 — cross-cutting.** Spec: [`../ROOMS.md`](../ROOMS.md).
> **Last updated at:** 2026-11-17

# Documentation pass

**Purpose.** Close the room that just passed its gate: the fragments it was due to leave exist, have the right shape, and agree with each other. Nothing new is decided here (FW-DEC-22).

**Enter with.** The previous room's gate `GatePassed`. The pass runs automatically; it is not entered by choice.

## Writes / Refused

| Writes | Refused |
|--------|---------|
| The fragments due for the closed room ([M4 §2](../../04-documentation-maintenance/CONSTRAINTS.md#2-what-each-milestone-must-leave)) · the workspace README (`Files` row, `History` line, `Last updated at`) | everything else |

After the Testing room the pass runs **in full**, with `AS-BUILT.md` and the as-built reconciliation (DM-06).

**A fix that needs new content is not a docs fix.** If closing a fragment means writing a new requirement or a new design decision, that is an Escape to the room that owns it.

## Human-only steps

- Resolutions of each `NeedsConsideration` and each `TradeOffApplied` reason.

## How to work

[M4 constraints](../../04-documentation-maintenance/CONSTRAINTS.md) · [fragment templates](../../../_templates/doc-fragments/README.md)

## Exit

`ValidationRun::DocumentationMaintenance` ([`DM-*`](../../04-documentation-maintenance/CONSTRAINTS.md)). Both the room's gate and this pass must be `GatePassed` before the next room opens.
