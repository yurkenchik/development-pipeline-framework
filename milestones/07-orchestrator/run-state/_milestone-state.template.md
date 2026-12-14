> **Status:** template — copy per run; do not edit in place.
> **Last updated at:** 2026-11-17 · **Milestone 7 · Orchestrator · run-state.** Rooms, Escape, parking: [`../ROOMS.md`](../ROOMS.md).

# Run State — {{feature-name}}

> Live tracker for one pipeline run. The Orchestrator updates this after every milestone step. **Lines, not files** — advance rows, append log entries; never fork this into dated copies.

- **Run ID:** {{run-id}}
- **Feature code:** {{FEATURE}}
- **Profile:** {{pipeline.profile name}}
- **Host repo(s):** {{repo}} · **Doc style:** {{style}}
- **Started:** {{YYYY-MM-DD}} · **Last updated:** {{YYYY-MM-DD}}
- **Current room:** {{Requirements / Design / Architecture / Testing}} · **Mode:** {{Blue / Red / Green / Alignment — Testing only}} · **Slice:** {{requirement ID — Testing only}}

## 1. Phase status

| # | Milestone | Status | Verdict | Evidence | Placed at |
|---|-----------|--------|---------|----------|-----------|
| 1 | Requirements Compliance | ⚪️ pending | — | — | — |
| 2 | System Design | ⚪️ pending | — | — | — |
| 3 | Architecture | ⚪️ pending | — | — | — |
| 4 | Documentation Maintenance (after each gate + full after 5) | ⚪️ pending | — | — | — |
| 5 | Testing | ⚪️ pending | — | — | — |
| 6 | Pipeline Rules | ⚪️ pending | — | — | — |

> Status vocabulary: ⚪️ pending · 🟡 in-progress · 🟢 done · 🔴 blocked · ⏭️ skipped.

## 2. Gate results

| Milestone | Gate (scoped rule-sets) | Checked IDs | Violated IDs | Verdict |
|-----------|-------------------------|-------------|--------------|---------|
| 1 | `CONSTRAINTS.md` (`RC-*`) | {{ids}} | {{none / ids}} | {{GatePassed / GateFailed / NeedsConsideration / TradeOffApplied / NOT-READY}} |
| 2 | design validation (rules with `earliest_milestone` 2) | {{ids}} | {{…}} | {{…}} |
| 3 | rules with `earliest_milestone` 3 | {{ids}} | {{…}} | {{…}} |
| 4 | `CONSTRAINTS.md` (`DM-*`) — one row per run (after 1, 2, 3, 5; full after 5) | {{ids}} | {{…}} | {{…}} |
| 5 | rules with `earliest_milestone` 5 | {{ids}} | {{…}} | {{…}} |
| 6 | full enabled catalogue | {{ids}} | {{…}} | {{…}} |

> Disabled rule-sets (feature isolation) are recorded as `n/a (disabled)`, never as silent passes.

## 3. Decision log

| ID | Date | Decision | Made by | Reason | Overrides |
|----|------|----------|---------|--------|-----------|
| DEC-001 | {{date}} | {{decision}} | {{human / framework}} | {{why}} | {{correction id, if any}} |

## 4. Blockers

| ID | Date | Blocker | Blocks milestone | Owner | Status |
|----|------|---------|------------------|-------|--------|
| BLK-001 | {{date}} | {{what}} | {{#}} | {{who}} | 🔴 open |

## 5. Parked (forward-looking ideas, FW-DEC-28)

| ID | Raised in | Belongs to | Item | Raised by | Date | Status | Resolution |
|----|-----------|-----------|------|-----------|------|--------|------------|
| PARK-001 | {{room}} | {{later room / ROADMAP}} | {{item}} | {{human / agent}} | {{date}} | {{parked / taken / dropped}} | {{what became of it, or why dropped}} |

> Shown first when the room it belongs to opens; every item is `taken` or `dropped` (with a reason) before that room's gate passes. Leftovers go to `ROADMAP.md` at Final check.

## 6. Escapes (backward moves, FW-DEC-27)

| ID | Date | From → To | Reason | Trigger | Confirmed by | Returned on |
|----|------|-----------|--------|---------|--------------|-------------|
| ESC-001 | {{date}} | {{room → earlier room}} | {{why}} | {{constraint / finding ID}} | {{human}} | {{date, after the gates in between re-ran}} |

## 7. Coverage map (filled at finish)

| Requirement ID | Test IDs | Implementation | Status |
|----------------|----------|----------------|--------|
| {{FEATURE}}-BR-01 | {{FEATURE}}-BR-01-E2E-TST-01 | {{where}} | 🟢 covered |

## 8. History

- {{YYYY-MM-DD}} — run initialised from profile `{{profile}}`.

> **How to use:** copy this file to `run-state/<feature>.md`, fill the header, then let the Orchestrator advance the rows. Keep one file per run. Append to §3–§6 logs; never delete history.
