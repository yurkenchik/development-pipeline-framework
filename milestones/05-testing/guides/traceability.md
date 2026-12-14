> **Status:** guide — Milestone 5 (Testing). The requirement ↔ test ↔ code linkage.
> **Last updated at:** 2026-09-08 · Feeds the [production-ready gate](../../01-requirements-compliance/guides/production-ready-gate.md).

# Traceability: Requirement → Test → Code

Tests are the executable specification — but only if you can prove which requirement each one serves and which code serves each requirement. Traceability is that proof, and it is what the 95% gate actually measures.

```
IRON LAW
Every test carries its requirement ID as a code comment.
Every requirement-implementing code block carries its ID in a comment or doc-string.
An orphan test (no requirement) and a dark requirement (no test) are both defects.
```

---

## 0. The test-ID scheme

Test IDs are **derived from the requirement ID** so the link is readable without a lookup table.

| Level | Pattern | Example |
|-------|---------|---------|
| Unit | `{FEAT}-FR-NN-UNIT-TST-NN` | `PAY-FR-07-UNIT-TST-01` |
| Integration | `{FEAT}-FR-NN-INT-TST-NN` | `PAY-FR-07-INT-TST-01` |
| End-to-end | `{FEAT}-BR-NN-E2E-TST-NN` | `PAY-BR-01-E2E-TST-01` |

- `{FEAT}` and the `BR/FR-NN` come straight from the requirements doc.
- The trailing `TST-NN` is zero-padded and never reused within its requirement.
- Business behaviours are usually proven at **E2E** (`BR`); system properties at **unit/integration** (`FR`).

## 1. The three annotations

Traceability is carried in three places, all greppable:

1. **On the test** — the ID as a comment above the test, plus (optionally) inside the test name.
   ```
   // PAY-FR-07-UNIT-TST-01  (PAY-FR-07: reject charge on expired card)
   test("charge is rejected when the card is expired", ...)
   ```
2. **On the implementation** — the requirement ID in a comment or doc-string on the code block that satisfies it.
   ```
   // PAY-FR-07: reject charges against an expired card
   resolveCardChargeEligibility(...) { ... }
   ```
3. **In the requirements doc** — each requirement's **Tests:** field lists its test IDs, and the production-ready gate's ledger counts them.

## 2. Forward and backward, both directions

| Direction | Question it answers | How |
|-----------|---------------------|-----|
| **Forward** (req → test → code) | "Is this requirement covered and built?" | Requirements doc **Tests:** field → grep the test ID → grep the requirement ID in code |
| **Backward** (code → req) | "Why does this code exist?" | The ID comment on the code → the requirement it serves |

A requirement is **covered** only when the forward chain is unbroken: it has a listed test, the test exists and passes, and code annotated with the requirement ID exists.

## 3. Orphans and dark requirements

| Defect | Definition | Resolution |
|--------|-----------|------------|
| **Orphan test** | A test with no requirement ID / traces to nothing | Either it guards a real behaviour → write/attach the requirement; or it's noise → delete. |
| **Dark requirement** | A requirement with no owning test | Write the wrapper (blue) — it never passed the [wrappers-first](./test-wrappers-first.md) rule. |
| **Ghost code** | Requirement-shaped code with no ID and no requirement | Trace it to a requirement or remove it. |

The gate's `Test→Requirement` axis exists specifically to hunt orphans; the `Requirement→Test` axis hunts dark requirements.

## 4. The coverage map

Maintain one table per feature (part of the test plan) — it is the artifact the gate reads.

| Requirement | Tests | Level | Code (by ID grep) | Status |
|-------------|-------|-------|-------------------|--------|
| `PAY-BR-01` | `PAY-BR-01-E2E-TST-01/02` | E2E | `// PAY-BR-01` present | ✅ |
| `PAY-FR-07` | `PAY-FR-07-UNIT-TST-01..04` | Unit | `// PAY-FR-07` present | ✅ |
| `PAY-FR-09` | — | — | — | ❌ dark requirement |

---

## 5. Gate

- [ ] Every test carries its requirement ID as a comment.
- [ ] Every requirement-implementing code block carries its ID.
- [ ] The coverage map has no dark requirements and no orphan tests.
- [ ] Forward and backward traces resolve for every requirement.
- [ ] IDs are zero-padded and never reused.
