> **Status:** room brief · **Milestone 5.** Spec: [`../ROOMS.md`](../ROOMS.md).
> **Last updated at:** 2026-11-17

# Testing room

**Purpose.** Build the product one requirement at a time, tests first: **Blue → Red → Green**, then an optional **Alignment** pass on green. A slice is one requirement (FW-DEC-17).

**Enter with.** Architecture room passed (approval attestation fresh), and its documentation pass passed. Parked items for Testing are shown first. On a `fix/` branch, the first record is the reproduction's red run, or the human's `repro-impossible.md` (FW-DEC-18).

## Modes

Only the engine changes the mode, and only on a captured test run (`pipeline test`). The agent cannot set a mode. A mode change is **not** an Escape.

| Mode | Writes | Refused | Leaves when |
|------|--------|---------|-------------|
| **Blue** | test paths: the requirement's wrappers, each quoting its test ID | production paths | a captured run of the new wrappers → Red |
| **Red** | test paths ("fix the test, not the code") | production paths | a captured run shows them **failing** for the intended reason → Green |
| **Green** | production paths, other paths | test paths: **any** change to a test of the slice → back to Blue (FW-DEC-15) | a captured run shows the wrappers **and the whole suite** passing → slice done |
| **Alignment** | test + production + other paths | earlier rooms' fragments | a captured green run with an unchanged coverage set (TS-04) |

Also writable in every mode: `implementation-plan.md`, `REQUIREMENTS.md` **status and coverage columns only**, `DECISIONS.md` rows, `BLOCKERS.md`.

## Human-only steps

- `repro-impossible.md` on a `fix/` branch, with evidence.
- Resolutions of each `NeedsConsideration` and each `TradeOffApplied` reason.

## How to work

[blue-green-red](../../05-testing/guides/blue-green-red.md) · [test-wrappers-first](../../05-testing/guides/test-wrappers-first.md) · [traceability](../../05-testing/guides/traceability.md) · [seams-and-mocking](../../05-testing/guides/seams-and-mocking.md) · [architecture-alignment](../../05-testing/guides/architecture-alignment.md)

## Belongs here / Belongs elsewhere

| Belongs here | Belongs elsewhere |
|--------------|-------------------|
| "Wrapper for NEWS-FR-04: a draft is not in the feed." (Blue) | "While we're here, also hide drafts older than a week." → not a requirement → **Escape** to Requirements |
| "Minimal `Feed.of(...)` that filters by status." (Green) | "Let's tweak the assertion so it passes." (Green) → back to Blue, by rule |
| "Extract the filter into the domain after green." (Alignment) | "Split Feed into its own context." → **Escape** to Architecture |

## Exit

`ValidationRun::Testing` ([`TS-*`](../../05-testing/CONSTRAINTS.md)), then the **full** documentation pass with the as-built reconciliation, then Final check.
