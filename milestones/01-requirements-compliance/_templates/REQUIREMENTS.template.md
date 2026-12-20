> **Status:** template — copy into the host project's docs; do not edit in place.
> **Last updated at:** 2026-12-20 · Produced by Milestone 1. Placement decided by the [Orchestrator](../../07-orchestrator/README.md).

# {{Feature Name}} — Requirements

- **Feature Code:** `{{FEAT}}` (short, uppercase; prefixes every ID below)
- **Author / owner:** {{name}}
- **Status:** {{draft | in-revalidation | production-ready | shipped}}
- **Last updated at:** {{YYYY-MM-DD}}

---

## 0. Summary

{{One paragraph: the problem, the actor, the value. No solution detail, no file paths — those go stale.}}

---

## 1. Business Requirements (`{{FEAT}}-BR-NN`)

<!-- What the gate reads here (keep these shapes):
     - Every `###` heading in §1 and §2 is a requirement: `### {{FEAT}}-BR-NN: title` (RC-02). No other subsection headings.
     - Fields are `- **Name:** value` lines. A value may continue on indented lines below it, e.g. a Given / When / Then list
       under `- **Acceptance:**` (RC-04).
     - Every decision ID in `Linked to` must also be a row in §3 (RC-16).
     - Rounds count only when the `Re-validation` line changes in a LATER commit than the requirement's text: commit the
       text first, then the marks (RC-09). An edit to the text after that resets the rounds until re-validated.
     - Never delete a block (RC-16, append-only). To take a requirement out of force, add
       `- **Retired:** superseded by {{FEAT}}-BR-NN` · `merged into {{FEAT}}-BR-NN` · `deferred — why` · `dropped — why`.
       A retired block needs no rounds, acceptance, tests, ledger row or coverage; its ID is never reused. -->

### {{FEAT}}-BR-01: {{short title}}
{{Prose: what value, for which actor. Survives a rewrite of the system.}}
- **Acceptance:** {{observable condition a non-engineer could confirm}}
- **Predicted outcome:** {{metric · baseline · target · window · falsifier — see outcome-prediction.md}}
- **Tests:** `{{FEAT}}-BR-01-E2E-TST-01`, `{{FEAT}}-BR-01-E2E-TST-02`
- **Linked to:** `{{FEAT}}-DEC-NN`
- **Re-validation:** R1 {{✅/⏳/❌}} · R2 {{✅/⏳/❌}} · R3 {{✅/—}}

<!-- Duplicate the BR block above per business requirement. -->

---

## 2. Technical / Functional Requirements (`{{FEAT}}-FR-NN`)

### {{FEAT}}-FR-01: {{short title}}
{{Prose: the system property or behaviour. Verifiable in code/logs/infra.}}
- **Acceptance:** {{threshold or property, measurable}}
- **Predicted property:** {{property + threshold + falsifier}}
- **Tests:** `{{FEAT}}-FR-01-UNIT-TST-01`, `{{FEAT}}-FR-01-INT-TST-01`
- **Linked to:** `{{FEAT}}-DEC-NN`, `{{FEAT}}-BR-NN` (the business req it enables)
- **Re-validation:** R1 {{✅/⏳/❌}} · R2 {{✅/⏳/❌}}

<!-- Duplicate the FR block above per technical requirement. -->

---

## 3. Decisions (`{{FEAT}}-DEC-NN`)

| ID | Date | Decision | Chosen | Rejected | Reversible? |
|----|------|----------|--------|----------|:-----------:|
| `{{FEAT}}-DEC-01` | {{YYYY-MM-DD}} | {{what was decided}} | {{option}} | {{options}} | {{one-way / two-way}} |

---

## 4. Bottlenecks & risks (`{{FEAT}}-BTL-NN`)

| ID | Risk / constraint | Severity | Owner | Status |
|----|-------------------|----------|-------|--------|
| `{{FEAT}}-BTL-01` | {{constraint}} | {{Blocking / Should-fix / Hardening}} | {{name}} | {{open / owned / accepted}} |

---

## 5. Re-validation ledger

| Requirement | R1 Value | R2 Feasibility | R3 Adversarial | State |
|-------------|:--------:|:--------------:|:--------------:|-------|
| `{{FEAT}}-BR-01` | {{✅}} | {{✅}} | {{✅}} | {{Ready}} |

---

## 6. Production-ready gate

| Axis | Score | ≥95%? |
|------|:-----:|:-----:|
| Requirement→Test | {{%}} | {{✅/❌}} |
| Requirement→Impl | {{%}} | {{✅/❌}} |
| Test→Requirement | {{%}} | {{✅/❌}} |
| Failure-mode coverage | {{%}} | {{✅/❌}} |

**Verdict:** {{PRODUCTION-READY / READY-WITH-EXCEPTIONS / NOT-READY}}
**Named exceptions (the ≤5%):** {{list, each with owner + date, or "none"}}

> Duplicate the BR/FR blocks as needed. Keep IDs zero-padded and never reused. Do not embed file paths or code snippets — they outdate; trace to code via ID comments instead (see the Testing milestone's `traceability.md`).
