> **Status:** template — one record per validation pass, written to `.pipeline/evidence/<branch>/system-design/pass-<pass>.md` (SD-03).
> **Passes:** `approach-conformance` · `pattern-fit` · `component-fit` · `boundary-integrity` · `invariant-safety` · `blast-radius` — see [validation-and-correction](../guides/validation-and-correction.md) §2.

# Validation pass — {{Pass name}}

- **Pass:** {{approach-conformance}}
- **Design:** {{path to system-design.md}} · **Run at:** {{YYYY-MM-DD}}
- **Verdict:** {{SOUND | SOUND-WITH-CONDITIONS | UNSOUND | NOT-READY}}

## Findings

{{"No findings." — or one CORRECTION block per finding, delivered one at a time:}}

### CORRECTION {{C-01}}
- **Finding:** {{what is wrong, in one sentence}}
- **Cites:** {{the pattern / component / invariant / defect it violates — an uncited finding is dropped, never gated on}}
- **Proposal:** {{the recommended change}}
- **Cost:** {{migration? contract change? none?}}
- **Verdict-if-ignored:** {{SOUND-WITH-CONDITIONS | UNSOUND}}
