> **Status:** milestone constraints — what `ValidationRun::RequirementsCompliance` evaluates. Constraint IDs `RC-NN` are provisional (ID scheme still open, see [`DECISIONS.md`](../../DECISIONS.md)).
> **Last updated at:** 2026-12-09 · **Milestone 1 of 7.** Verdicts and the run format: [`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run). Rules cited: [`../06-pipeline-rules/rules/requirements.md`](../06-pipeline-rules/rules/requirements.md).

# Milestone 1 — Constraints

The constraints this milestone's gate is made of. Each one **cites** rules from the catalogue (the rules stay there, FW-DEC-04) and adds what the catalogue does not say: **how** it is checked, **what evidence** it reads, and **which layer** holds it. The runner lives in the engine, not here (FW-DEC-04).

Scope: every rule whose `earliest_milestone` is `1` in [`registry.json`](../06-pipeline-rules/registry.json) — **66 rules** (65 `REQ-` + `TST-013`), each cited by exactly one constraint below. Rules that need code are checked later (§4).

> **Iron Law**
> ```
> THE REQUIREMENTS STAGE PRODUCES REQUIREMENTS — NOTHING ELSE.
> READING THE CODEBASE IS ALLOWED; WRITING ANY OTHER ARTIFACT IS NOT. (FW-DEC-03)
> ```

---

## 1. Inputs the run reads

| Input | Where | Writable by |
|-------|-------|-------------|
| Requirements doc(s) | Host location (placement input), shaped by [`_templates/REQUIREMENTS.template.md`](./_templates/REQUIREMENTS.template.md) | human + agent |
| Evidence records | `.pipeline/evidence/<branch>/requirements-compliance/` (e.g. `open-questions.md`) | human + agent |
| Attestations + resolutions | `.pipeline/attestations/<branch>/requirements-compliance/` | **human only** — the agent is refused at Layer 1 |
| Git history | the branch | — (used for reuse / change detection) |

**Check kinds:** `mechanical` (a script decides) · `evidence` (a script checks a required record exists and has the right shape — it proves the step was recorded, not that it was done well) · `attestation` (a human-only record) · `judgment` (the AI's opinion — a suggestion, FW-DEC-02).

---

## 2. Blocking constraints

### RC-01 — One source of truth for the requirement catalogue
- **Rules:** REQ-093, REQ-016, REQ-007, REQ-019
- **Check:** mechanical — exactly one requirements doc per feature code; every ID defined exactly once; the feature code declared once and unique across the repo.
- **Layer:** 2 (CI) · 1 (refuse creating a second definition of an existing ID)

### RC-02 — Every requirement is identified, and no ID is ever reused
- **Rules:** REQ-011, REQ-012
- **Check:** mechanical — every requirement heading carries a `{FEAT}-BR-NN` / `{FEAT}-FR-NN` ID; no retired ID reappears in git history with a different requirement behind it.
- **Layer:** 2

### RC-03 — Exactly one classification
- **Rules:** REQ-001, REQ-006, REQ-009
- **Check:** mechanical — the ID's `BR`/`FR` matches the section it sits in (classification is encoded, so "both" or "neither" cannot exist). **+ judgment** — a requirement that straddles business and technical, or a cross-cutting constraint filed as `BR` → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part

### RC-04 — Every requirement has Acceptance and Tests
- **Rules:** REQ-022, REQ-023
- **Check:** mechanical — `Acceptance` and `Tests` fields present and non-empty on every requirement.
- **Layer:** 2

### RC-05 — Acceptance is testable
- **Rules:** REQ-025, REQ-028, REQ-029
- **Check:** judgment — acceptance is observable and binary, thresholds are numeric, error/edge behaviour is stated → otherwise `NeedsConsideration`.
- **Layer:** 3/4 — backstopped by the human resolution (FW-DEC-06)

### RC-06 — No contradiction or open question left unresolved
- **Rules:** REQ-047
- **Check:** evidence — `open-questions.md` lists every open question from the sharp-questions pass; each one is `resolved` or `deferred (owner, date)`. An item with no disposition → `GateFailed`.
- **Layer:** 2

### RC-07 — The human narrated the major scenarios unaided
- **Rules:** REQ-041
- **Check:** attestation — `narration.md` exists in the attestations folder: the human's own scenario narration (happy path + top failure paths).
- **Layer:** 1 (agent cannot write it) + 2 (CI checks it exists)

### RC-08 — Shared understanding is confirmed, and still current
- **Rules:** REQ-040
- **Check:** attestation — `shared-understanding.md` exists **and is newer than the last change to the requirements doc**. Any requirement edit after confirmation makes it stale → `GateFailed` until re-confirmed.
- **Layer:** 1 + 2

### RC-09 — At least two re-validation rounds, reset on change
- **Rules:** REQ-042, REQ-045
- **Check:** evidence — each requirement in force's `Re-validation` line / ledger row shows ≥2 passed rounds; a requirement marked `- **Retired:**` needs none. **+ mechanical** — a requirement whose text changed (git) after its last round is treated as having 0 rounds.
- **Layer:** 2

### RC-10 — New scope enters as a new requirement
- **Rules:** REQ-083
- **Check:** judgment, with a mechanical signal — git flags an existing ID whose Acceptance changed after Round 1; the AI judges whether that is a clarification or new scope → `NeedsConsideration`.
- **Layer:** 2 (signal) · 3/4 (judgment)

---

## 3. Should-fix and Hardening constraints

| ID | Constraint | Rules | Severity | Check |
|----|-----------|-------|----------|-------|
| RC-11 | Each requirement is complete: owner, value, status, linked decisions, invariants, derived test IDs | REQ-004, REQ-020, REQ-024, REQ-026, REQ-030, REQ-031, TST-013 | Should-fix | mechanical (owner named, value statement on each BR, a State per requirement in the ledger, Linked to filled, test IDs derived from the requirement ID) + judgment (invariants named, and whether the content is right) |
| RC-12 | Each requirement is well-formed: outcomes not mechanisms, one assertion, no paths/code, FR traces to a business outcome | REQ-002, REQ-003, REQ-008, REQ-010, REQ-027, REQ-058 | Should-fix | judgment |
| RC-13 | Negotiation was a real stress test | REQ-033, REQ-036, REQ-038, REQ-039 | Should-fix | judgment (Layer 4) |
| RC-14 | Re-validation had distinct lenses, was recorded, re-confirmed value, tracked assumptions, involved the owner | REQ-043, REQ-044, REQ-046, REQ-048, REQ-050 | Should-fix | evidence (ledger: ≥2 round columns with distinct lenses, one row per requirement, agreeing with its Re-validation line) + judgment (the rounds really re-confirmed value, tracked assumptions, involved the owner) |
| RC-15 | Every business requirement predicts a measurable outcome with a baseline | REQ-051, REQ-052, REQ-053 | Should-fix | evidence (`Predicted outcome` on each BR with metric · baseline · target · window · falsifier) + judgment (the metric really measures the value) |
| RC-16 | Scope and lifecycle are explicit: decisions have their own IDs, out-of-scope stated, minimum slice named, dependencies declared, versioned append-only | REQ-014, REQ-081, REQ-085, REQ-086, REQ-088, REQ-089 | Should-fix | mechanical (decision rows carry `{FEAT}-DEC-NN` IDs, Linked-to decisions exist, a superseded requirement names an existing successor, a `Retired` requirement says why and names a successor in force when it has one, nothing removed from history) + judgment (out-of-scope, minimum slice, dependencies stated — the template has no slot for them) |
| RC-17 | Hardening set (advisory) | REQ-005, REQ-013, REQ-021, REQ-034, REQ-035, REQ-037, REQ-049, REQ-054, REQ-055, REQ-056, REQ-057, REQ-082, REQ-084, REQ-087, REQ-090 | Hardening | mixed — never blocks |

---

## 4. Checked later (not part of this gate)

REQ rules that need tests, code, or a design: `earliest_milestone` 2 → REQ-015 · `post-launch` → REQ-059 (after shipping, no milestone gate) · `earliest_milestone` 5 → REQ-017, REQ-018, REQ-032, REQ-060 … REQ-080, REQ-091, REQ-092, REQ-094. They are evaluated by the later runs and by the final full run (Milestone 6); this gate reports them as `n/a (later milestone)`, never as passed.

---

## 5. Gate verdict

`ValidationRun::RequirementsCompliance` is **GatePassed** when:

- no Blocking constraint is `GateFailed`;
- no `NeedsConsideration` is left unresolved (each one resolved by the human as `GatePassed` or `TradeOffApplied` with a reason);
- every Should-fix `GateFailed` is fixed or `TradeOffApplied`.

Hardening findings are reported, never gating. Until the engine exists, the run is executed by the `cl-pipeline` skill in the same report format, and attestations are written by the human by hand.
