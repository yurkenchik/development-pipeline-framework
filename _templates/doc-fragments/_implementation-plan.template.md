> **Status:** {{draft | agreed | in-progress | done}} · **Created:** {{YYYY-MM-DD}} · **Last updated at:** {{YYYY-MM-DD}} · **Last updated by:** {{name}}
> **Feature:** {{FEATURE}} · **Fragment:** implementation-plan.

# {{Feature Name}} — Implementation Plan

> Ordered, testable build plan. Every step follows **blue-green-red** ([testing](../../milestones/05-testing/README.md)): write the failing test (quoting its requirement ID) → minimum code to green → align to architecture in review. Each step is a **vertical slice**, not a horizontal layer.

## 1. Seams under test

{{List the public boundaries you will test at, confirmed before any test is written. Fewest seams wins — ideally one. No test at an unconfirmed seam.}}

| Seam | Why it is the right boundary |
|------|------------------------------|
| {{seam}} | {{reason}} |

## 2. Slices

| # | Slice (vertical) | Requirement(s) | Test wrapper(s) first | Done when |
|---|------------------|----------------|-----------------------|-----------|
| 1 | {{one thin end-to-end capability}} | {{FEATURE}}-FR-01 | {{FEATURE}}-FR-01-UNIT-TST-01 (red) | test green + architecture-aligned |
| 2 | {{next slice}} | {{FEATURE}}-FR-02 | {{…}} | {{…}} |

## 3. Ordering rationale

- **{{Why this order}}** — {{e.g. slice 1 proves the riskiest seam first; later slices build on proven ground}}.

## 4. Architecture alignment notes

{{Where a test-first shape may pull against the DDD layering, and how it is corrected in review without losing coverage — the [architecture-alignment](../../milestones/05-testing/guides/architecture-alignment.md) concern.}}

> **How to use:** confirm §1 seams with the human before writing tests; work §2 top-to-bottom, one slice at a time; record any surprise as a `DECISIONS.md` row. Correct this file in place — no draft copies.
