> **Status:** approved by the owner 2026-12-09 (OP-V1..V6) · **V1–V4 built** (63 tests) — every Blocking and Should-fix mechanical / evidence part has a check; validated by the owner 2026-12-10 (G6 done).
> **Last updated at:** 2026-12-09 · **Gap G6 (the checks still to build).** Specs it implements: the milestone `CONSTRAINTS.md` files (check kinds) · [`ENFORCEMENT-LAYERS.md`](../ENFORCEMENT-LAYERS.md) §5. Builds on the engine's validator slot: [`engine/REQUIREMENTS.md`](../engine/REQUIREMENTS.md) ENG-FR-12. Decisions: FW-DEC-02, 06, 33, 34.

# Validators — Requirements

- **Feature Code:** `VAL`
- **Author / owner:** framework owner
- **Status:** approved
- **Last updated at:** 2026-12-09

---

## 0. Summary

The engine runs every gate, but only 12 constraints have a real check: RS-01/02/03/06, RC-06/07/08, SD-02, AR-20/21, TS-02/03. Every other mechanical or evidence part reports `NeedsConsideration · validator not built` (FW-DEC-33). The human then settles it by hand, on every run. So a gate today is mostly a list of things the human signs off.

G6 builds the missing checks. **65 constraints** have at least one mechanical or evidence part with no validator. The old figure, "26", counted only the places the docs say "validator to build". The engine's count is the true one.

| Milestone | Blocking | Should-fix | Hardening | Total |
|-----------|---------:|-----------:|----------:|------:|
| RunStart (RS) | — | 1 | 1 | 2 |
| 1 · Requirements (RC) | 6 | 4 | 1 | 11 |
| 2 · Design (SD) | 2 | 4 | 1 | 7 |
| 3 · Architecture (AR) | 10 | 2 | — | 12 |
| 4 · Documentation (DM) | 6 | 3 | 1 | 10 |
| 5 · Testing (TS) | 14 | 8 | 1 | 23 |
| **Total** | **38** | **22** | **5** | **65** |

**Out of scope for G6:**
- judgment parts (they stay the agent's opinion, FW-DEC-02);
- GitHub CI running the checks (G7);
- the 5 Hardening sets (OP-V5).

---

## 1. Business Requirements (`VAL-BR-NN`)

### VAL-BR-01: A gate checks what a script can check
- **Acceptance:** every Blocking and Should-fix constraint's mechanical and evidence parts have a validator. Each validator answers `GatePassed` or `GateFailed`, with the file and line that failed. `validator not built` no longer appears for them.
- **Tests:** `VAL-BR-01-E2E-TST-01` (a host walks Requirements → Testing; no `validator not built` among Blocking or Should-fix)

### VAL-BR-02: A check never claims more than it proves
- **Acceptance:** each validator states what it covers. What it can't decide is handed to the constraint's judgment part (OP-V3), never passed silently.
- **Tests:** `VAL-BR-02-UNIT-TST-01`

### VAL-BR-03: Same answer everywhere
- **Acceptance:** a validator is deterministic over the host's files, git history and the profile. It needs no network or clock beyond the engine's, so the engine, git hooks and CI (G7) get the same verdict.
- **Tests:** `VAL-BR-03-UNIT-TST-01`

---

## 2. Approach — five check families

Each constraint part falls into one family. The family decides how its validator is built.

| Family | What it decides | Built as | Used by |
|--------|-----------------|----------|---------|
| **F1 · Doc shape** | A fragment has its slots: IDs, required fields, tables, a single classification, provenance marks | Engine parser over the framework's templates (`_templates/`, `REQUIREMENTS.template.md`, `ARCHITECTURE.template.md`) | RC-01/03/04/11/16, DM-01/02/04/07/08, SD-05 |
| **F2 · Evidence record** | A required record exists where the constraint says, has the right headings or columns, and every row is dispositioned. The content stays judgment | One generic `EvidenceShapeEvaluator`, configured per constraint (file, required sections, row rule) | RC-09/14/15, SD-01/03/06/08/09, AR-02/04/06–09/12/15, DM-06, TS-11/20/21/22 |
| **F3 · Git history** | What changed against the branch's base: no ID reused, decision logs append-only, scope added as new IDs, docs moved with code, a changed requirement resets its rounds | Engine reads `git diff` / `git log` from the merge-base (OP-V4) | RC-02/09/10, DM-03/05/10, TS-08/09 |
| **F4 · Code trace** | Requirement IDs ↔ tests ↔ code, both ways; coverage set never shrinks; no skipped or focused tests | Port of `enforcement/checkers/check-traceability.mjs` into the engine, plus a marker scan | TS-01/04/05/07/08/10/19 |
| **F5 · Host tool** | Architecture, format and safety rules the host's own linters decide (ESLint, dependency-cruiser, tsc strict, ArchUnit, Spotless) | The engine runs a command the profile declares per constraint and records its exit code and output (OP-V1) | AR-01/03/05, TS-06/12/13/14/15/18/26/27/29/31 |

AR-11 (vendor names stay in their adapter) and RS-04 (profile hygiene) are small engine checks of their own. AR-11 is a token scan over the profile's vendor list. RS-04 covers ISO-051/062/063/064 over the parsed profile.

---

## 3. Technical / Functional Requirements (`VAL-FR-NN`)

### Slice V1 — RunStart and Requirements (11 constraints)
The first room every feature, improvement and analysis branch enters.

### VAL-FR-01: Requirement catalogue shape (F1)
RC-01: one catalogue per capability. RC-03: exactly one classification. RC-04: Acceptance and Tests on every requirement. RC-11: owner, value, status and links. RC-16: decisions have their own IDs, out-of-scope is explicit. All of these are parsed from `REQUIREMENTS.md` in the template's shape.
- **Tests:** `VAL-FR-01-UNIT-TST-01..05` (one per constraint, a passing and a failing fixture each)

### VAL-FR-02: Requirement history (F3)
RC-02: no ID removed then reused. RC-10: new scope enters under a new ID, not into an existing requirement's text. RC-09: a requirement edited after its last re-validation round counts as 0 rounds.
- **Tests:** `VAL-FR-02-UNIT-TST-01..03` (scratch git repos)

### VAL-FR-03: Requirements evidence (F2) and RS-04
RC-09: at least 2 rounds in the ledger. RC-14: the ledger has lens columns. RC-15: a `Predicted outcome` field with a baseline. RS-04: the mechanical half of profile hygiene.
- **Tests:** `VAL-FR-03-UNIT-TST-01..04`

### Slice V2 — Documentation pass (9 constraints)
Runs after **every** gate, so it is the check hit most often.

### VAL-FR-04: Workspace shape (F1)
DM-01: README is complete and lists every file. DM-02: no iteration folders or versioned copies. DM-04: every claim has a provenance mark. DM-07: one workspace per capability, fixed slot names. DM-08: each slot keeps its shape.
- **Tests:** `VAL-FR-04-UNIT-TST-01..05`

### VAL-FR-05: Docs history (F3) and as-built (F2)
DM-03: decision logs are append-only. DM-05: docs change in the same change set as the code they describe. DM-10: a History line for each change. DM-06: the as-built record exists and is reconciled (full run only). A finished run is checked against the documents as they were at its last commit; the branch that adds a claim reconciles it (B16). Backticks don't count when a claim is matched (B17).
- **Tests:** `VAL-FR-05-UNIT-TST-01..04`, `B16-UNIT-TST-01`, `B17-UNIT-TST-01`

### Slice V3 — Design and Architecture (18 constraints)

### VAL-FR-06: Evidence records (F2)
SD-01/03/06/08/09 and AR-02/04/06/07/08/09/12/15: each record is in its template slot, with the required headings or rows, and every row is dispositioned. SD-05 (boundaries and dependencies table) is F1.
- **Tests:** `VAL-FR-06-UNIT-TST-01` (table-driven over every configured record)

### VAL-FR-07: Skeleton checks (F5 + AR-11)
AR-01, AR-03 and AR-05 run the profile's declared architecture command (Java: ArchUnit; TS: dependency-cruiser and ESLint from `enforcement/`). AR-11 is the vendor token scan; the composition root's name is the first word of its §3 cell (B15).
- **Tests:** `VAL-FR-07-UNIT-TST-01..02`, `B15-UNIT-TST-01`

### Slice V4 — Testing (22 constraints)

### VAL-FR-08: Traceability (F4)
TS-01: a wrapper for every requirement before its code. TS-07: IDs in tests and code. TS-08: no orphans, and changes propagate. TS-10: the 95% traceable completeness bar. TS-19: trace hygiene. This is one engine port of `check-traceability.mjs`, reading the profile's test and production globs.
- **In scope** (TS-01, TS-07, TS-10, TS-20): every active requirement of a `REQUIREMENTS.md` new on the branch; from an existing one, only those added or reworded (a header, a table or a `Re-validation` line adds none); and always the run's slices (B11).
- **Tests:** `VAL-FR-08-UNIT-TST-01..05`, `B11-UNIT-TST-01..03`

### VAL-FR-09: Suite integrity (F4 + F3)
TS-04: the coverage set never shrinks across Alignment. TS-05: no skipped, focused or failing tests (marker scan per vector). TS-09: the run's history shows the upstream gates passed, in order.
- **Tests:** `VAL-FR-09-UNIT-TST-01..03`

### VAL-FR-10: Host tool checks (F5)
TS-06 runs the suite repeated and shuffled. TS-12/13/14/15/18/26/27/29/31 each run their profile-declared command. A constraint with no command declared → `GateFailed · no check command in pipeline.profile` (OP-V1).
- **Tests:** `VAL-FR-10-UNIT-TST-01..02`

### VAL-FR-11: Testing evidence (F2)
TS-11: the debt list is dispositioned. TS-20: the coverage map is current. TS-21: one slice per cycle (read from the engine's slice records). TS-22: alignment notes.
- **Tests:** `VAL-FR-11-UNIT-TST-01`

---

## 4. Points settled with the owner (2026-12-09)

| # | Point | Settled |
|---|-------|----------|
| OP-V1 | Many code checks (layers, imports, formatting, safety) are already decided by the host's tools in `enforcement/`. Re-implementing them in the engine would duplicate them per language. | The profile gets a **Check commands** table (constraint → command). The engine runs it and records exit code and output (F5). A Blocking or Should-fix F5 constraint with no command fails RunStart's profile check (RS-01), so it is never silently skipped. |
| OP-V2 | What "evidence" checks. | Shape only — the step was **recorded completely and consistently**, not **done well**: the record exists in its slot; has the template's headings, columns or fields; every row is settled (no blank, no TBD); it cross-checks with what it covers (every requirement has a ledger row, every row names a real ID); and it is dated after what it vouches for. Quality stays judgment: a script grading quality would guess from keywords, be gamed, and claim a pass it never proved (VAL-BR-02). |
| OP-V3 | A validator that covers only part of a mechanical check. | It answers for what it covers. The rest is named in the constraint's `judgment` part, so the agent judges it (FW-DEC-34) and it isn't left open as `validator not built`. |
| OP-V4 | F3 needs a base to diff against. | The merge-base with `main` (work branches are cut only from `main`). A profile row can override it. |
| OP-V5 | The 5 Hardening sets (RS-05, RC-17, SD-10, DM-11, TS-32) never gate. | Out of G6. They keep reporting `validator not built`, advisory only. |
| OP-V7 | Milestone 2 had no design-doc template: `core-design` has none of the sections SD-01/05/06/08/09 read, and SD-03's pass records had no shape. | Settled 2026-12-09: add `milestones/02-system-design/_templates/system-design.template.md` (fragment `system-design.md`, owned by Design, due in Design) and `validation-pass.template.md` (`.pipeline/evidence/<branch>/system-design/pass-<pass>.md`), and check against them. |
| OP-V6 | F1 and F2 parse markdown. | The framework's templates are the contract: a fragment not in its template's shape fails with "not in template shape: <file>" and the gate can't proceed. The templates gain no new fields in G6; what a template has no slot for stays judgment. |

---

## 5. V1 as built (2026-12-09)

- **Which docs:** every `REQUIREMENTS.md` under the docs home is read for RC-01 (repo-wide uniqueness). The other checks judge the **branch's** docs: those changed since the merge-base with the profile's `Base branch` (default `main`, OP-V4). None → every check fails with "no REQUIREMENTS.md … changed on this branch".
- **History:** every committed version of the file in HEAD's history, then the working tree. A round counts only when recorded in a **later** change than the requirement's text (RC-09); a rewrite in the same change as its ticks is 0 rounds.
- **RC-10** returns `NeedsConsideration`, never `GateFailed`: it is a signal for the agent's judgment, as the constraint says.
- **What stays judgment** is written into each constraint's Check text in `milestones/01-requirements-compliance/CONSTRAINTS.md` (RC-11 invariants; RC-16 out-of-scope, minimum slice, dependencies — the template has no slot for them).
- **RS-04** checks ISO-063 (unknown or repeated toggle rows) and ISO-051 (milestones disabled so the branch's ladder has no room left). ISO-062 and ISO-064 were already RS-01 and RS-03.
- **Profile template** gained an optional `Base branch` row.

## 5b. V2 as built (2026-12-09)

- **Which workspaces:** `<docs home>/<capability>/` folders holding a file changed since the merge-base (OP-V4). None → every DM check fails with "no documentation workspace … changed on this branch".
- **DM-05** reads the room's due fragments from `rooms.json` (`fragments.due`, Milestone 4 CONSTRAINTS §2). A fragment counts as changed when it has uncommitted changes, or a commit at or after the room opened (compared to the second — git's precision). The full run also needs every fragment due on the ladder. The change-set declaration half stays CI's (G7).
- **DM-04** returns `NeedsConsideration`, never `GateFailed`: unmarked sections of claim-bearing fragments (BUSINESS_ANALYSIS, CONTEXT, DECISIONS, AS-BUILT, core-design, happy-path, ADRs) are a signal for judgment.
- **DM-06** reads `.pipeline/evidence/<branch>/documentation-maintenance/reconciliation.md`. That folder is now writable in **every** room: the full pass runs while the run is still in Testing, whose own evidence folder is `testing/`.
- **DM-03** compares against the base: a decided `DECISIONS.md` row or an accepted ADR's body may not change; new rows and ADR status changes may.
- **What stays judgment** is written into DM-07 / DM-08 / DM-10's Check text in `milestones/04-documentation-maintenance/CONSTRAINTS.md`.

## 5c. V3 architecture half as built (2026-12-09)

- **Which doc:** `ARCHITECTURE.md` in each documentation workspace changed on the branch, read in its template's shape (context map, one `### 2.x` inventory block per context with its five labelled tables, composition root, cross-cutting placement).
- **Evidence:** AR-01 four layers + an inventory block per context · AR-02 a published contract per dependency, deps in the map · AR-03 an adapter per port, repository ports in Ports → adapters · AR-04 a capability per port, a writing context has a port · AR-06 invariants per aggregate, a write use-case opens one of its context's aggregates · AR-07 idempotency keys, ack strategies for message-driven use-cases, events raised and dispatched by listed aggregates / use-cases · AR-08 one composition root per deployable with switch and singletons · AR-09 edge authentication, a tenant predicate (or n/a) per repository · AR-12 contexts unique, shared kernel stated · AR-15 one repository per aggregate root, none generic.
- **Host tools (OP-V1):** AR-01, AR-03, AR-05 run the `pipeline.profile` §7 command (new section in the template). RS-01 fails while an active host-tool constraint has no command.
- **AR-11** is now mechanical: the Vendor column's names, scanned in the production paths outside `infrastructure/**/vendors/<vendor>/` and the composition root.

## 5d. V3 design half as built (2026-12-09)

- **New templates (OP-V7):** `system-design.template.md` — §1 component map with a recognised approach, §2 boundaries / external dependencies / features, §3 data & control flow, §4 invariants → guardians, §5 effect order and events, §6 seams, §7 inventory, §8 carried forward. `validation-pass.template.md` — pass, verdict, "No findings." or CORRECTION blocks.
- **Room model:** `system-design.md` is a Design fragment (`fragments.owners`) and due in Design (`fragments.due`); SD-02's `design-authorship.md` now attests it (it attested `core-design.md`); DM-04 counts it as claim-bearing.
- **Checks:** SD-01 approach per component, boundaries and flow drawn, a §1 guardian per invariant, no ASSUMED inventory entry · SD-03 six pass records in shape, complete cited corrections, `UNSOUND` / `NOT-READY` fail, uncited findings dropped · SD-05 one flag ↔ one feature (mechanical); boundary, disabled path, failure stories (evidence) · SD-06 seams · SD-08 effects numbered per use-case with failure semantics, event payload + version · SD-09 inventory provenance and seen-at, §8 stated.

## 5e. V4 as built (2026-12-09)

- **Engine additions:** a trace scan (`TraceScanner`, the engine's port of `check-traceability.mjs`) — requirements from every `REQUIREMENTS.md`, derived test IDs (`{ID}-<LEVEL>-TST-NN`) in the test paths, requirement IDs annotated in the production paths. `pipeline test` rewrites `.pipeline/evidence/<branch>/testing/coverage-map.json` on every capture. `pipeline align` records each alignment pass (`alignments` in the run state: start run, coverage set before / after, end run).
- **Scope:** the requirements of the docs changed on the branch, plus the branch's slices.
- **Checks:** TS-01 a wrapper per requirement, committed before any code annotating it · TS-04 alignment passes start and end on recorded green full runs and never lose a live wrapper · TS-05 no unmarked `.only` / `.skip` / `xit` / `@Disabled` / commented-out tests (a `DEBT-NN` tracks one), last full run green · TS-07 requirement → test → code, except §6's named exceptions · TS-08 no orphan IDs; a requirement edited with no test / code change is flagged for judgment · TS-09 Requirements passed before the first production commit; no room left on a failed gate · TS-10 the three ratios ≥ 95% · TS-11 debt ledger owned / resolved, every added TODO / FIXME cites a `DEBT-NN` · TS-19 IDs written canonically · TS-20 the coverage map current and complete, §6 verdict recorded · TS-21 slices are requirements, red before green · TS-22 no alignment pass open at the gate.
- **Host tools (OP-V1):** TS-06, 12, 13, 14, 15, 18, 26, 27, 29, 31 run their `pipeline.profile` §7 command; RS-01 requires them while Milestone 5 is active.
- **New template:** `milestones/05-testing/_templates/debt.template.md` (the ledger had no shape).
- **TS-10** gained a judgment part: "Blocking and critical requirements at 100%" needs a requirement severity the template doesn't carry.
- **Left to G7:** what only CI can see — every committed state green (TS-05), the test-before-production commit order in CI (TS-02), replaying the state history (TS-09).

## 6. Delivery order

V1 → V2 → V3 → V4, each tests-first and each paused for owner validation. V1 first because every full-ladder branch starts there. V2 next because it runs after every gate.
