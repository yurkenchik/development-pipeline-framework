# {{Capability Name}} — {{Review topic}}

| Field | Value |
|---|---|
| **Date** | {{YYYY-MM-DD}} |
| **Reviewer** | {{who}} |
| **Baseline** | {{the docs/decisions the code is reviewed against}} |
| **Code reviewed** | {{repo @ commit / version — exact}} |
| **Audience** | {{fix owner, decision owner}} |
| **Status** | Findings register — frozen after writing (DOC-016) |

> Placed as `reviews/YYYY-MM-DD-<topic>.md`. **Frozen once written**: resolution progress goes into a separate living tracker, never into this file.

## Executive verdict

{{Three to five sentences: what held, what did not, what must happen before which gate.}}

## Findings

Severity: 🔴 must fix before the named gate · 🟠 fix soon / decide explicitly · 🟡 backlog.

### F-01 🔴 — {{one-line finding}}
- **Evidence:** {{file:line / command + output}} `VERIFIED`
- **Consequence:** {{what breaks, for whom}}
- **Fix direction:** {{recommended change}}
- **Gate:** {{which gate it blocks}}

## Remediation sequence

1. {{F-NN first, because …}}
