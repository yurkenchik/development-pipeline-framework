> **Status:** rule catalogue — `DSN-` (System Design).
> **Last updated at:** 2026-11-15 · **Area:** System Design · **Authority:** [Milestone 6 README](../README.md) · **Gated milestone:** [02 System Design](../../02-system-design/).

# Pipeline Rules — System Design (`DSN-`)

The `DSN-` catalogue governs the system-design stage itself: that a design exists before it is validated, that it is the human's, and that the framework's validation of it is citable and closed. These rules formalise the Milestone 2 guides ([validation-and-correction](../../02-system-design/guides/validation-and-correction.md), [patterns-and-components-inventory](../../02-system-design/guides/patterns-and-components-inventory.md), [focus-guide](../../02-system-design/guides/focus-guide.md)); pipeline-configuration rules do not belong here (they are `ISO-` rules checked at run start).

| # | Category | Rules |
|---|----------|-------|
| 1 | Design preconditions | DSN-001 … DSN-005 |
| 2 | Authorship | DSN-006 |
| 3 | Validation & correction | DSN-007 … DSN-010 |

---

## 1. Design preconditions

### DSN-001 — Every component has a named design approach
- **Rule:** Each component in the design names the design approach it follows (from [system-design-approaches](../../02-system-design/guides/system-design-approaches.md)), so its obligations are known before it is validated.
- **Defect prevented:** A component with no stated approach cannot be checked for conformance; its hidden obligations surface only in production.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-002 — The component map, boundaries, and data & control flow are drawn
- **Rule:** The design shows the component map, every boundary (trust, ownership, transport), and how data and control flow across them.
- **Defect prevented:** Without a drawn map, boundary failures (validation in the wrong place, a network hop with no failure story) cannot be seen until they happen.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-003 — Every invariant has a named guardian
- **Rule:** Each invariant the design relies on names the component that guards it on every path.
- **Defect prevented:** An invariant with no guardian is enforced only on the happy path, or nowhere.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-004 — The design relies on no assumed inventory entry
- **Rule:** No pattern or component the design depends on is marked `ASSUMED ⏳` in the project's patterns & components inventory; an assumed entry is confirmed first or the dependency is removed.
- **Defect prevented:** A design built on an unconfirmed pattern inherits a guess as if it were a fact.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-005 — Inventory entries carry provenance
- **Rule:** Every entry in the patterns & components inventory carries a provenance mark (`VERIFIED` / `VENDOR-CLAIMED` / `OWNER-STATED` / `ASSUMED ⏳`).
- **Defect prevented:** Without provenance, validation cannot tell a verified pattern from a remembered one, and corrections cite guesses.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

## 2. Authorship

### DSN-006 — The design is the human's
- **Rule:** The human authors the design and approves it with `pipeline approve` — having been shown the irreversible decisions it lists — after its last change; the framework validates, it never designs on the human's behalf.
- **Defect prevented:** An AI-authored design that the human only approved is a design nobody owns; its one-way doors were never consciously chosen.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

## 3. Validation & correction

### DSN-007 — The validation passes are run
- **Rule:** The design is validated by all six passes — approach conformance, pattern fit, component fit, boundary integrity, invariant safety, blast radius — and each pass records its findings or an explicit "no findings".
- **Defect prevented:** A skipped pass is a silent pass; the class of defect it covers ships unexamined.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-008 — A correction cites a pattern, a component, or a defect
- **Rule:** Every correction the framework raises cites the known pattern, component, invariant, or defect it rests on; a correction that cites nothing is dropped as opinion.
- **Defect prevented:** Uncited corrections push the framework's preference over the project's reality and erode trust in every other finding.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-009 — Every correction is closed
- **Rule:** Each correction is either applied or explicitly overridden by the human with a recorded reason before the gate passes.
- **Defect prevented:** Open corrections become forgotten conditions; the design "passes" with known defects nobody decided to accept.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### DSN-010 — Corrections that touch architecture are carried forward
- **Rule:** A correction that changes layering, ports, or the rich-model boundary is recorded as an obligation for Milestone 3.
- **Defect prevented:** A design correction lost between milestones reappears as an architecture defect found only in code.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment
