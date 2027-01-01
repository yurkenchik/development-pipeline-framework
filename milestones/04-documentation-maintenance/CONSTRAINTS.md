> **Status:** milestone constraints — what `ValidationRun::DocumentationMaintenance` evaluates. Constraint IDs `DM-NN` are provisional (ID scheme still open, see [`DECISIONS.md`](../../DECISIONS.md)).
> **Last updated at:** 2026-12-09 · **Milestone 4 of 7 — cross-cutting.** Verdicts and the run format: [`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run). Rules cited: [`../06-pipeline-rules/rules/documentation.md`](../06-pipeline-rules/rules/documentation.md).

# Milestone 4 — Constraints

The constraints this milestone's gate is made of. Each one **cites** rules from the catalogue (the rules stay there, FW-DEC-04) and adds **how** it is checked, **what evidence** it reads, and **which layer** holds it.

Scope: every rule whose `earliest_milestone` is `4` in [`registry.json`](../06-pipeline-rules/registry.json) — **36 `DOC-` rules**, each cited by exactly one constraint below.

> **Iron Law**
> ```
> A MILESTONE IS NOT DONE UNTIL ITS DOCUMENTS ARE DONE.
> DOCS CHANGE WITH THE CODE — NEVER "LATER".
> ```

---

## 1. When it runs (FW-DEC-22)

| Run | Scope | Constraints applied |
|-----|-------|---------------------|
| **After each milestone gate** (1, 2, 3, 5) | The fragments that milestone was due to leave (§2), plus the workspace README | all except DM-06 |
| **Full run after Milestone 5**, before Milestone 6 | The whole workspace against the code as built | all, including DM-06 |

A milestone's gate is not considered closed until this run returns `GatePassed` for it.

## 2. What each milestone must leave

| Milestone | Fragments due (created or updated) | Shape |
|-----------|------------------------------------|-------|
| 1 · Requirements | `BUSINESS_ANALYSIS.md`, `REQUIREMENTS.md`, `CONTEXT.md` (terms introduced), `BLOCKERS.md` (open questions / risks found), `DECISIONS.md` rows | [`_business-analysis`](../../_templates/doc-fragments/_business-analysis.template.md) · [`REQUIREMENTS`](../01-requirements-compliance/_templates/REQUIREMENTS.template.md) · [`_context`](../../_templates/doc-fragments/_context.template.md) · [`_blockers`](../../_templates/doc-fragments/_blockers.template.md) · [`_decisions`](../../_templates/doc-fragments/_decisions.template.md) |
| 2 · System Design | `system-design.md`, `core-design.md`, `happy-path.md`, `DECISIONS.md` rows (+ `adr/` for one-way doors) | [`system-design`](../02-system-design/_templates/system-design.template.md) · [`_core-design`](../../_templates/doc-fragments/_core-design.template.md) · [`_happy-path`](../../_templates/doc-fragments/_happy-path.template.md) · [`_adr`](../../_templates/doc-fragments/_adr.template.md) |
| 3 · Architecture | `ARCHITECTURE.md`, `DECISIONS.md` rows / `adr/` | [`ARCHITECTURE`](../03-architecture/_templates/ARCHITECTURE.template.md) |
| 5 · Testing | `implementation-plan.md`, `AS-BUILT.md`, `REQUIREMENTS.md` statuses + coverage map | [`_implementation-plan`](../../_templates/doc-fragments/_implementation-plan.template.md) · [`_as-built`](../../_templates/doc-fragments/_as-built.template.md) |
| every milestone | README: `## Files` row for each new fragment, one `## History` line, `Last updated at` | [`_readme`](../../_templates/doc-fragments/_readme.template.md) |

## 3. Inputs the run reads

| Input | Where | Writable by |
|-------|-------|-------------|
| The capability workspace | Host documentation home (placement input) | human + agent |
| The routing map | Host input — which fact goes to which fragment | human |
| Git history | the branch | — (append-only, frozen-file, and freshness checks) |
| Reconciliation record | `.pipeline/evidence/<branch>/documentation-maintenance/reconciliation.md` (writable in every room — the pass runs after each) | human + agent |
| Attestations + resolutions | `.pipeline/attestations/<branch>/documentation/` | **human only** — the agent is refused at Layer 1 |

**Check kinds:** as defined in [Milestone 1 `CONSTRAINTS.md` §1](../01-requirements-compliance/CONSTRAINTS.md#1-inputs-the-run-reads).

---

## 4. Blocking constraints

### DM-01 — The workspace has a complete, current README
- **Rules:** DOC-002, DOC-003
- **Check:** mechanical — `README.md` exists with a status header, a `## Files` map that lists every file present and nothing absent, and a dated `## History`.
- **Layer:** 2 (CI) · 1 (the agent is refused creating a fragment without adding its `## Files` row in the same change — validator to build)

### DM-02 — No iteration folders or versioned copies
- **Rules:** DOC-005
- **Check:** mechanical — no `v2/`, `draft`, `old`, `copy`, or dated-draft paths; dated filenames only under `reviews/` (and incident records).
- **Layer:** 2 · 1 (write refused on such paths)

### DM-03 — Decision logs are append-only
- **Rules:** DOC-012
- **Check:** mechanical — `git diff` against the base: no decided `DECISIONS.md` row and no accepted ADR body changed; only new rows, status changes, and superseded markers.
- **Layer:** 2 (validator to build)

### DM-04 — Every claim carries a provenance mark
- **Rules:** DOC-019
- **Check:** judgment, with a mechanical signal — sections of claim-bearing fragments with no provenance mark are listed; the AI judges which are non-obvious claims. A pass judgment recorded since the room opened settles the list; a concern stays `NeedsConsideration` for the human.
- **Layer:** 2 (signal) · 3/4 — backstopped by the human resolution (FW-DEC-06)

### DM-05 — Docs move with the work
- **Rules:** DOC-025
- **Check:** mechanical — each change set declares its documentation impact (the fragments updated, or `none` with a reason; CI, G7); after each milestone gate, every fragment due for that milestone (§2) was created or changed since the milestone opened (engine, G6); on the full run, every fragment due on the ladder exists. Missing → `GateFailed`.
- **Layer:** 1 (the engine will not close a milestone with fragments due) · 2 (change-set declaration check in CI — validator to build)

### DM-06 — As-built reconciliation before production-ready (full run only)
- **Rules:** DOC-032
- **Check:** evidence — `reconciliation.md` lists every behavioural claim in `AS-BUILT.md` and every requirement status, each re-verified against the code (`file:line` or run) or recorded as a standing warning; a finished run answers for the documents as they were at its last commit. **+ judgment** — a claim the code contradicts → `NeedsConsideration`.
- **Layer:** 2 (record present and complete) · 3/4 (contradictions) — backstopped by the human resolution (FW-DEC-06)

---

## 5. Should-fix and Hardening constraints

| ID | Constraint | Rules | Severity | Check |
|----|-----------|-------|----------|-------|
| DM-07 | Workspace structure: one workspace per capability, UPPER-CASE fixed slots and kebab-case otherwise, no loose files, a metadata header on every fragment | DOC-001, DOC-004, DOC-006, DOC-007 | Should-fix | mechanical (`DOC-004` UPPER-CASE slots / kebab-case names, `DOC-006` no loose files in the docs home, `DOC-007` the banner header on every fragment that has one) + judgment (`DOC-001` one workspace per capability, tasks never get folders) |
| DM-08 | Each slot keeps its shape: glossary-only CONTEXT, business analysis with actors / use cases / Given-When-Then / rules / NFRs / scope, complete decision entries, indexed ADRs, owned blockers, present-tense as-built, frozen reviews | DOC-009, DOC-010, DOC-011, DOC-013, DOC-014, DOC-015, DOC-016 | Should-fix | mechanical (`DOC-010` §1–6 present, a Given/When/Then per use case, in / out of scope stated · `DOC-013` ADRs numbered, statused, dated, indexed · `DOC-014` every entry with ID, owner, status, and a mitigation or `PARKED until …` · `DOC-016` reviews dated, findings complete, never edited after commit) + judgment (`DOC-009` glossary-only CONTEXT, `DOC-011` complete decision entries, `DOC-015` present-tense as-built) |
| DM-09 | Provenance quality: VERIFIED cites evidence, every other mark its source or trigger, wrong docs fixed or flagged | DOC-020, DOC-021, DOC-022 | Should-fix | judgment |
| DM-10 | Currency: read before write, lines not files, a History line per change, current last-updated dates, README agrees with fragments, code citations resolve, superseded docs archived with a tombstone, a routing pass at task end, one declared docs home | DOC-024, DOC-026, DOC-027, DOC-028, DOC-029, DOC-030, DOC-031, DOC-034, DOC-036 | Should-fix | mechanical (`DOC-027` a new History line when the branch changed the workspace · `DOC-028` a changed fragment's date moved, the README's is never older · `DOC-030` cited code paths and lines exist) + judgment (`DOC-024`, `DOC-026`, `DOC-029`, `DOC-031`, `DOC-034`, `DOC-036`) |
| DM-11 | Hardening set (advisory): ticket IDs out of filenames, ROADMAP only for programs, one concern per fragment, standing warnings for known gaps, periodic drift sweep, knowledge kept apart from machinery | DOC-008, DOC-017, DOC-018, DOC-023, DOC-033, DOC-035 | Hardening | mixed — never blocks |

---

## 6. Gate verdict

`ValidationRun::DocumentationMaintenance` is **GatePassed** when:

- no Blocking constraint is `GateFailed`;
- no `NeedsConsideration` is left unresolved (each one resolved by the human as `GatePassed` or `TradeOffApplied` with a reason);
- every Should-fix `GateFailed` is fixed or `TradeOffApplied`.

Hardening findings are reported, never gating. Until the engine exists, the run is executed by the `cl-pipeline` skill in the same report format.
