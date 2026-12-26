> **Status:** milestone constraints — what `ValidationRun::SystemDesign` evaluates. Constraint IDs `SD-NN` are provisional (ID scheme still open, see [`DECISIONS.md`](../../DECISIONS.md)).
> **Last updated at:** 2026-12-26 · **Milestone 2 of 7.** Verdicts and the run format: [`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run). Rules cited: [`../06-pipeline-rules/rules/`](../06-pipeline-rules/rules/) — the stage's own rules are [`system-design.md`](../06-pipeline-rules/rules/system-design.md) (`DSN-`).

# Milestone 2 — Constraints

The constraints this milestone's gate is made of. Each one **cites** rules from the catalogue (the rules stay there, FW-DEC-04) and adds **how** it is checked, **what evidence** it reads, and **which layer** holds it. The runner lives in the engine, not here (FW-DEC-04).

Scope: every rule whose `earliest_milestone` is `2` in [`registry.json`](../06-pipeline-rules/registry.json) — **28 rules** (10 `DSN-`, 7 `ARC-`, 5 `ISO-`, 5 `TST-`, 1 `REQ-`), each cited by exactly one constraint below. This milestone is **only about designing the system** and **mostly the human's**: the human designs, the framework validates against the project's known patterns ([validation-and-correction](./guides/validation-and-correction.md)). Pipeline configuration (`pipeline.profile`, toggles) is not part of it — that is checked at every run start by `ValidationRun::RunStart` ([Orchestrator constraints](../07-orchestrator/CONSTRAINTS.md), FW-DEC-13).

> **Iron Law**
> ```
> THE DESIGN STAGE PRODUCES THE DESIGN — NOT CODE, NOT TESTS.
> THE HUMAN AUTHORS IT; THE FRAMEWORK CHALLENGES IT AGAINST KNOWN PATTERNS, NEVER AGAINST ITS OWN PREFERENCE.
> ```

---

## 1. Inputs the run reads

| Input | Where | Writable by |
|-------|-------|-------------|
| Design doc `system-design.md` — component map (approach per component), boundaries, dependencies and features, data & control flow, invariants with guardians, effects and events, seams, inventory, carried-forward corrections | Capability workspace, shaped by [`_templates/system-design.template.md`](./_templates/system-design.template.md) | human + agent |
| Patterns & components inventory, each entry with a provenance mark | `system-design.md` §7, shaped by [patterns-and-components-inventory](./guides/patterns-and-components-inventory.md) | human + agent |
| Evidence records | `.pipeline/evidence/<branch>/system-design/pass-<pass>.md` — one per validation pass, shaped by [`_templates/validation-pass.template.md`](./_templates/validation-pass.template.md) | human + agent |
| Attestations + resolutions | `.pipeline/attestations/<branch>/system-design/` — `approval.json` (written by `pipeline approve`), correction resolutions | **human only** — the agent is refused at Layer 1 |

**Check kinds:** `mechanical` · `evidence` (the record exists and has the right shape — it proves the step was recorded, not that it was done well) · `attestation` (human-only record) · `judgment` (the AI's opinion — a suggestion, FW-DEC-02).

---

## 2. Blocking constraints

### SD-01 — Design preconditions are on paper
- **Rules:** DSN-001, DSN-002, DSN-003, DSN-004
- **Check:** evidence — `system-design.md` (§1–§4, §7) names a recognised design approach for every component, draws the component map, boundaries, and data & control flow, and names a guardian for every invariant; no inventory entry the design relies on is marked `ASSUMED ⏳`. A gap → `GateFailed` (the guide's NOT-READY). **+ judgment** — an approach that does not match the component's real behaviour → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part, backstopped by the human resolution (FW-DEC-06)

### SD-02 — The design is the human's
- **Rules:** DSN-006
- **Check:** attestation — the human approved `system-design.md` with `pipeline approve`, which first shows the one-way decisions it lists (§9, optional). The approval records the document's content: it holds while that content is unchanged, and any edit → `GateFailed` until the human approves again. Every `system-design.md` this run changed needs it; other runs' documents never count. A run from before v0.3.0 that has only `design-authorship.md` is still checked the old way: the file is newer than the design doc's last change in that run.
- **Layer:** 1 (the agent can't run the command or write the record) + 2 (CI compares the content)

### SD-03 — The design is validated, and every correction is closed
- **Rules:** DSN-007, DSN-008, DSN-009
- **Check:** evidence — one record per validation pass (approach conformance, pattern fit, component fit, boundary integrity, invariant safety, blast radius) in the validation-pass template's shape, each with its verdict and either CORRECTION blocks (finding, cites, proposal, cost, verdict-if-ignored) or an explicit "No findings."; a missing pass, an incomplete correction, or an `UNSOUND` / `NOT-READY` verdict → `GateFailed`. Each finding cites a pattern, component, invariant, or defect — an uncited finding is dropped, never gated on. **+ judgment** — the findings themselves are `NeedsConsideration`, each resolved by the human as `GatePassed` (applied / AI wrong) or `TradeOffApplied` (overridden with a reason).
- **Layer:** 2 (passes recorded) · 3/4 (findings) — backstopped by the human resolution (FW-DEC-06)

### SD-04 — A breaking contract change is designed to break compilation
- **Rules:** ARC-138
- **Check:** judgment — where the design changes a shared contract, it states how the break surfaces (renamed/removed symbol, new version), never a silent semantic change → otherwise `NeedsConsideration`.
- **Layer:** 3/4 — backstopped by the human resolution (FW-DEC-06); re-checked against code at Milestone 5

---

## 3. Should-fix and Hardening constraints

| ID | Constraint | Rules | Severity | Check |
|----|-----------|-------|----------|-------|
| SD-05 | Features have explicit boundaries, declared external dependencies, one flag each, and a documented disabled-path for their data | ISO-020, ISO-030, ISO-042, ISO-049 | Should-fix | mechanical (`ISO-020`: one flag per feature, one feature per flag) + evidence (`system-design.md` §2: a handling per boundary, a component and failure story per dependency, a boundary and disabled path per feature) |
| SD-06 | The seams under test are written down before any test | TST-023 | Should-fix | evidence (`system-design.md` §6: each seam, what it sits between, real or faked) |
| SD-07 | Modules and vendors: extract at the second consumer, a real port/adapter seam even with one vendor, routing decided at birth | ARC-136, ARC-144, ARC-149 | Should-fix | judgment |
| SD-08 | Effects and events: explicit effect ordering, self-sufficient events, versioned event contracts | ARC-087, ARC-102, ARC-104 | Should-fix | evidence (`system-design.md` §5: effects numbered in order per use-case with failure semantics; each event's payload and contract version) + judgment (whether the payload is self-sufficient and the order safe) |
| SD-09 | Inventory entries carry provenance; corrections touching layering, ports, or the model boundary are carried forward to Milestone 3 | DSN-005, DSN-010 | Should-fix | evidence (`system-design.md` §7: every inventory entry cites where it was seen and carries a provenance mark; §8 states the carried-forward corrections, or "none" — the architecture doc §6 honours them) + judgment (whether each carried correction is honoured) |
| SD-10 | Hardening set (advisory) | REQ-015, TST-024, TST-027, TST-064, TST-074, ISO-044 | Hardening | mixed — never blocks |

---

## 4. Checked elsewhere (not part of this gate)

- **Run start** — pipeline-configuration rules (`pipeline.profile` validity, toggles, sign-offs for disabled Blocking rules) are checked by `ValidationRun::RunStart` before every run ([Orchestrator constraints](../07-orchestrator/CONSTRAINTS.md)).
- **Milestone 1 rules** — already gated by `ValidationRun::RequirementsCompliance`; this run requires that gate to be `GatePassed`.
- **Rules with `earliest_milestone` 3 and 5** — need an architecture record or code; reported `n/a (later milestone)`, never as passed.
- **Off-ladder rules** — REQ-059 (outcomes reviewed after launch) is `post-launch`; ISO-057 (framework core independent of any rule-set) is checked in the framework's own release, never in a host run.

---

## 5. Gate verdict

`ValidationRun::SystemDesign` is **GatePassed** when:

- no Blocking constraint is `GateFailed`;
- no `NeedsConsideration` is left unresolved (each one resolved by the human as `GatePassed` or `TradeOffApplied` with a reason);
- every Should-fix `GateFailed` is fixed or `TradeOffApplied`.

This is the guide's **SOUND** (or **SOUND-WITH-CONDITIONS** with every condition closed); a missing precondition (SD-01) is its **NOT-READY**. Hardening findings are reported, never gating. Until the engine exists, the run is executed by the `cl-pipeline` skill in the same report format, and attestations are written by the human by hand.
