> **Status:** reference for the `cl-pipeline` skill — reading the engine's gate report and judging the judgment parts.
> **Last updated at:** 2026-12-26 · Read [`../SKILL.md`](../SKILL.md) first. Verdicts: `<framework>/ENFORCEMENT-LAYERS.md` §5.

# Running a gate

A gate answers one question: **may the run leave this room?** `pipeline gate` evaluates the room's `CONSTRAINTS.md` and prints the report. You add the one thing it can't: judgment.

## 1. Who checks what

| Check kind | Who | Your part |
|------------|-----|-----------|
| `mechanical` | the engine (validator, or the host's command from `pipeline.profile` §7) | fix what it reports |
| `evidence` | the engine (records, their shape, captured test runs) | produce the record by doing the work — never write engine records by hand |
| `attestation` | the engine checks the human's approval still matches the document (SD-02, AR-21), or that the human's file exists (`repro-impossible.md`, rule sign-offs) | tell the human what to run or write; never do it yourself |
| `judgment` | **you**, via `pipeline judge` | below |

A constraint with two kinds reports the worse of the two.

## 2. Judging

- Read the rules the constraint cites against the actual work.
- Nothing wrong → `pipeline judge <ID> --pass`.
- Something wrong → `pipeline judge <ID> --concern "<file / section: the defect>"`. One concern per defect, specific enough to act on.
- A concern shows as `NeedsConsideration`, never `GateFailed`. The human settles it with `pipeline resolve` (they run it — the human's command, not yours).
- Clean is a valid verdict. Never invent a concern to look thorough.

## 3. What blocks the move

- **Blocking `GateFailed`** → fix it. No trade-off; the only other lever is the human disabling the rule in `pipeline.profile` with a signed-off reason.
- **Should-fix `GateFailed`** → fix it, or the human trades it off.
- **`NeedsConsideration`** → fixed, or settled by the human.
- **Hardening** → reported, never blocks.

`pipeline advance` moves only when the gate and the documentation pass after it both pass.

## 4. Report shape (printed by the engine)

```
ValidationRun::RequirementsCompliance   branch=feature/news-feed   stage=Requirements
 RC-01  one source of truth                  mechanical   L2      GatePassed
 RC-05  acceptance is testable               judgment     L3/4    NeedsConsideration  NEWS-FR-04: "fast" has no threshold
 RC-06  no open question left unresolved     evidence     L2      GateFailed          open-questions.md missing
VERDICT: GateFailed (1 Blocking) · 1 NeedsConsideration open → stage stays at Requirements
```

Show it as it is, then your judgments and what the human does next.
