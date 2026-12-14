> **Status:** guide — Milestone 5 (Testing).
> **Last updated at:** 2026-09-08 · **Follows** [`blue-green-red.md`](./blue-green-red.md).

# Authoring Failing Test Wrappers First

A **test wrapper** is the executable form of a requirement, written before any implementation exists. It is the "blue" of blue-green-red. This guide is how to turn a requirement into a wrapper that fails for the right reason and traces cleanly.

```
IRON LAW
A wrapper is written only at a pre-agreed seam, and it quotes its requirement ID.
No wrapper at an unconfirmed seam; no wrapper without an ID.
```

---

## 0. From requirement to wrapper

Every requirement from Milestone 1 becomes one or more wrappers. The mapping is mechanical:

| Requirement field | Becomes in the wrapper |
|-------------------|------------------------|
| ID (`{FEAT}-BR/FR-NN`) | The test's ID comment + name |
| Acceptance | The assertion(s) |
| Actor / trigger | The arrange/act setup |
| Failure modes (from sharp-questions) | Additional negative-path wrappers |

## 1. Anatomy of a wrapper

```
// PAY-FR-07-UNIT-TST-01  (requirement: charge rejected when card expired)
test("charge is rejected when the card is expired", () => {
  // arrange: a valid charge command against an expired card
  // act:     attempt the charge
  // assert:  outcome is RejectedExpiredCard  ← expected value from the spec, not recomputed
})
```

Four properties every wrapper has:

1. **ID comment** — the requirement ID as a code comment on the test (the traceability anchor; see [`traceability.md`](./traceability.md)).
2. **Behavioural name** — describes *what* the user gets, not *how* the code does it.
3. **Independent expectation** — the expected value comes from the requirement/spec, never recomputed the way production code will compute it.
4. **A single behaviour** — one wrapper asserts one thing; failure points at one cause.

## 2. Cover the failure modes, not just the happy path

For each requirement, the sharp-questions failure modes become their own wrappers **before** implementation:

| Requirement | Wrappers to write blue |
|-------------|------------------------|
| `PAY-FR-07` (expiry rejection) | happy (valid card) · expired card · card missing expiry · boundary (expires today) |
| `PAY-BR-01` (saved-card checkout) | E2E happy · no saved card · saved card belongs to another tenant |

Write the negative and boundary wrappers in the **same** blue phase as the happy one. A feature is not covered if only its happy path is blue.

## 3. Confirm the seam before you write

A **seam** is the public boundary you test at. Before writing any wrapper:

- Write down the seam(s) under test and **confirm them with the human**.
- Prefer the **fewest** seams — ideally one per behaviour. Testing at many seams couples tests to structure.
- Never write a wrapper at an unconfirmed seam. (Seam selection: [`seams-and-mocking.md`](./seams-and-mocking.md).)

## 4. Wrappers are not yet architecture-shaped

At blue time you may not know the final class/module structure — and that's fine. Write the wrapper at the **behavioural seam** and let the green phases teach you the structure. You will **align** the wrappers to the architecture in a separate pass ([`architecture-alignment.md`](./architecture-alignment.md)) — do not pre-shape them to a design you haven't validated, or you re-introduce horizontal slicing.

---

## 5. Gate

- [ ] Every requirement has wrapper(s) covering happy + failure + boundary paths, all blue first.
- [ ] Every wrapper carries its requirement ID as a code comment.
- [ ] Every wrapper's expected value is independently sourced (not tautological).
- [ ] Every wrapper sits at a confirmed seam.
- [ ] Each wrapper asserts exactly one behaviour.

Next: [`seams-and-mocking.md`](./seams-and-mocking.md).
