> **Status:** template — copy into the host project's docs; do not edit in place.
> **Last updated at:** 2026-09-08 · Produced by Milestone 5. Placement decided by the [Orchestrator](../../07-orchestrator/README.md).

# {{Feature Name}} — Test Plan

- **Feature Code:** `{{FEAT}}`
- **Requirements source:** {{link to REQUIREMENTS doc}}
- **Last updated at:** {{YYYY-MM-DD}}

---

## 0. Seams under test

Confirmed with the human before any wrapper was written.

| Seam | Level | Why this seam | Confirmed |
|------|-------|---------------|:---------:|
| {{use-case / entity / handler / port}} | {{unit/int/e2e}} | {{stable public boundary}} | {{✅}} |

---

## 1. Boundaries mocked

| Boundary | Owned by us? | Mocked / faked how |
|----------|:------------:|--------------------|
| {{external API / DB / clock / queue}} | no | {{test double at the boundary}} |

> If "owned by us? = yes", it should NOT be mocked. Use the real object.

---

## 2. Coverage map (requirement → test → code)

| Requirement | Tests | Level | Code (ID grep) | Blue-Green-Red | Status |
|-------------|-------|-------|----------------|:--------------:|:------:|
| `{{FEAT}}-BR-01` | `{{FEAT}}-BR-01-E2E-TST-01` | E2E | `// {{FEAT}}-BR-01` | {{done}} | {{✅}} |
| `{{FEAT}}-FR-01` | `{{FEAT}}-FR-01-UNIT-TST-01` | Unit | `// {{FEAT}}-FR-01` | {{done}} | {{✅}} |

Legend: ✅ covered · ⏳ blue written, not green · ❌ dark requirement.

---

## 3. Failure-mode coverage

For each requirement, the failure modes from sharp-questions and their guarding tests.

| Requirement | Failure mode | Guarding test | Status |
|-------------|--------------|---------------|:------:|
| `{{FEAT}}-FR-01` | {{empty / duplicate / boundary / dependency down}} | `{{FEAT}}-FR-01-UNIT-TST-0N` | {{✅}} |

---

## 4. Architecture-alignment log

| Slice | Aligned? | Coverage unchanged? | Notes |
|-------|:--------:|:-------------------:|-------|
| {{slice}} | {{✅}} | {{✅}} | {{tests re-pointed from class to domain port}} |

---

## 5. Anti-pattern audit

| Anti-pattern | Present? | Where / fix |
|--------------|:--------:|-------------|
| Implementation-coupled | {{no}} | — |
| Tautological | {{no}} | — |
| Horizontal slicing | {{no}} | — |

---

## 6. Gate summary

| Axis | Score | ≥95%? |
|------|:-----:|:-----:|
| Requirement→Test | {{%}} | {{✅/❌}} |
| Test→Requirement (no orphans) | {{%}} | {{✅/❌}} |
| Failure-mode coverage | {{%}} | {{✅/❌}} |

**Verdict:** {{green / red}}

> Keep this map in sync with the requirements doc. Every new requirement adds a row here in the same commit. Do not embed file paths — trace to code by ID grep.
