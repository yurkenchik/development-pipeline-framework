> **Status:** protocol — the Orchestrator's drive loop.
> **Last updated at:** 2026-11-17 · **Milestone 7 · Orchestrator (the driver).** Read the [milestone README](./README.md) and [MILESTONES](../../MILESTONES.md) first. Rooms, Escape, parking: [`ROOMS.md`](./ROOMS.md).

# Orchestrator Protocol

The Orchestrator **drives** the pipeline: it initialises a run, walks milestones 1→6 one at a time, gates each against the [Pipeline Rules](../../milestones/06-pipeline-rules/README.md), and places output using host [inputs](./documentation-placement.md). This file is the step-by-step loop.

```
Iron Law
THE ORCHESTRATOR CHANGES WHERE AND HOW OUTPUT IS PLACED — NEVER WHAT A MILESTONE CONCLUDES.
Swap the repo or the doc tool and every gate verdict is byte-for-byte identical.
```

## 1. The invariant, stated precisely

- **Outcomes are a pure function of the work and the enabled rules.** — Host inputs (repo layout, doc style) are consumed **only** at placement time; they are never read by any gate.
- **The Orchestrator is a navigator, not an author of verdicts.** — It runs each milestone's own logic and records the verdict that logic produces; it does not soften, skip, or invent a verdict.
- **A red gate stops the run.** — There is no "advance and fix later"; the loop halts and reports.

## 2. Inputs to a run

| Input | Kind | Consumed by |
|-------|------|-------------|
| The work item | subject | every milestone |
| `pipeline.profile` | framework config | milestone selection + rule enablement |
| Host repository layout | host input | placement only |
| Host documentation style | host input | placement only |

See [documentation-placement](./documentation-placement.md) for how the two host inputs are used without leaking into outcomes.

## 3. The drive loop

```
INIT
 ├─ load pipeline.profile → resolve active milestones + enabled rule-sets
 ├─ run ValidationRun::RunStart (CONSTRAINTS.md) → not GatePassed = STOP, no milestone opens
 ├─ create run-state from _milestone-state.template.md
 └─ load host inputs (repo layout, doc style) — tag them "placement-only"

FOR each active milestone M in ladder order (1 → 2 → 3 → 5 → 6):
 ├─ OPEN M      → record status = in-progress; current room = M; load M's room brief (ROOMS.md §1)
 │                 └─ show the items parked for M first
 ├─ WORK M      → run M's own process; writes limited to M's row in ROOMS.md §2;
 │                 later-room ideas → park; earlier-room gaps → propose an Escape
 ├─ PARKED M    → every item parked for M is taken or dropped with a reason — else STOP
 ├─ GATE M      → evaluate M's gate = M's CONSTRAINTS.md (ValidationRun::<Milestone>)
 │                 ├─ PASS  → record verdict + evidence; status = done
 │                 └─ FAIL  → record verdict + the violated rule IDs; status = blocked
 │                            └─ STOP the run (no advance)
 ├─ PLACE M     → write M's artifacts per host inputs (placement-only)
 ├─ DOCS M      → ValidationRun::DocumentationMaintenance scoped to M's fragments
 │                 (after M = 5: the full run + as-built reconciliation) — not GatePassed = STOP
 └─ ADVANCE to the next milestone (Milestone 4 is never visited on its own)

FINISH (only if every active milestone reached PASS)
 ├─ final gate: all enabled gates green
 ├─ record run summary + coverage map
 └─ close run-state
```

## 4. Milestone creation

For each active milestone the Orchestrator **instantiates**, in [run-state](./run-state/_milestone-state.template.md):

- a **phase row** (milestone → status → verdict → evidence link),
- the milestone's **expected artifacts** (from that milestone's README "Planned files" / gate),
- the **gate definition** it will be evaluated against (the scoped, enabled rule IDs).

Milestone 4 (Documentation Maintenance) is **cross-cutting** (FW-DEC-22): it is not visited in ladder order; instead its run follows every other gate (see the drive loop), and runs in full after Milestone 5.

## 5. Gate evaluation

- **A milestone's gate is its `CONSTRAINTS.md`, run as `ValidationRun::<Milestone>`** (FW-DEC-04). — Constraints cite the enabled [rules](../../milestones/06-pipeline-rules/README.md) whose `earliest_milestone` is that milestone (FW-DEC-05); rules due later are reported `n/a (later milestone)`. Milestone 6 itself is the full enabled catalogue. A milestone without a `CONSTRAINTS.md` yet falls back to its area rules scoped by `earliest_milestone`.
- **A gate verdict cites constraint and rule IDs.** — Each constraint ends `GatePassed` · `GateFailed` · `NeedsConsideration` · `TradeOffApplied` ([`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run)). No verdict without citations.
- **Disabled rules do not gate.** — If `pipeline.profile` disables a rule-set (feature isolation), those IDs are absent from the gate and recorded as `n/a (disabled)` — never silently passed.

## 6. Stop, resume, override

| Event | Orchestrator action |
|-------|---------------------|
| `GateFailed` | Halt; record violated IDs + evidence; hand back to the author |
| `NeedsConsideration` open | Halt until the human resolves it as `GatePassed` or `TradeOffApplied` (FW-DEC-06) |
| Missing precondition (NOT-READY) | Halt; record the gap; not counted as a failure |
| Human override (`TradeOffApplied`) | Record in the decision log with a reason; never allowed on a Blocking `GateFailed` (FW-DEC-07) |
| Escape | Backwards only, confirmed by the human, recorded in run-state §6 (FW-DEC-08, 27). The run moves to the earlier room; on return every gate in between re-runs ([`ROOMS.md` §3.2](./ROOMS.md#32-backward--escape-fw-dec-27)) |
| Park | Recorded in run-state §5 for the room it belongs to; the current room's work continues (FW-DEC-28) |
| Resume | Reload run-state; continue from the first non-`done` milestone |

## 7. Feature isolation via profile

`pipeline.profile` can narrow the ladder — disable a milestone or a rule-set so a **subset runs as its own pipeline**. The Orchestrator honours the profile at INIT (milestone selection) and at each GATE (rule enablement). Every narrowing is **explicit and recorded**; nothing is skipped silently.

## Related

- [Rooms](./ROOMS.md) · [Documentation placement](./documentation-placement.md) · [Milestone-state template](./run-state/_milestone-state.template.md) · [Run scaffold template](./_templates/run-scaffold.template.md) · [MILESTONES](../../MILESTONES.md)
