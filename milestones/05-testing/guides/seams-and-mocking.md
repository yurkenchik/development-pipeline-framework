> **Status:** guide — Milestone 5 (Testing).
> **Last updated at:** 2026-09-08 · Referenced by [`test-wrappers-first.md`](./test-wrappers-first.md).

# Seams and Mocking

Where you test, and what you fake, determines whether your tests survive a refactor or shatter on the first one. Two rules do most of the work: **test at pre-agreed seams**, and **mock only at system boundaries**.

```
IRON LAW
Test through public boundaries; mock only what you don't own.
Never mock your own collaborators. Never test at an unconfirmed seam.
```

---

## 0. What a seam is

A **seam** is a public boundary at which behaviour is observable without reaching inside. Good seams are stable (they change only when behaviour changes); bad seams are internal shapes (they change on every refactor).

| Good seam (test here) | Bad seam (don't) |
|-----------------------|------------------|
| A use-case / application-service entry point | A private method |
| A domain entity's public behaviour | A field's value mid-computation |
| An HTTP/transport handler's contract | A specific collaborator being called |
| A domain port's contract | An internal helper's return shape |

**Confirm seams with the human before writing wrappers.** The ideal number of seams for a behaviour is **one** — the fewer, the more refactor-proof the suite.

## 1. Mock only at system boundaries

Mock the things you **don't own** and can't control in a test; use the real thing for everything you **do** own.

| Mock these (boundaries) | Use the real thing (yours) |
|-------------------------|----------------------------|
| External APIs / vendors | Your domain entities |
| Databases / persistence | Your value objects |
| Time (`now`), randomness | Your use-cases |
| Filesystem, network | Your domain services |
| Message queues | Your pure functions |

Mocking your own collaborators couples the test to the current wiring: the test asserts *that a method was called*, not *that the user got the right outcome*. Refactor the wiring and the test breaks though behaviour is intact.

## 2. Enabling mockability without over-mocking

- Inject boundaries as **ports/interfaces** (dependency inversion) so the test supplies a fake at the boundary, not a mock in the middle.
- Inject `now` as a value; never call the wall clock below the transport seam.
- One **composition root** wires real adapters in production and fakes in tests — the code under test never knows which it got.

## 3. The three anti-patterns

The wrappers you write, and the alignment pass, must actively avoid these:

| Anti-pattern | What it is | Fix |
|--------------|-----------|-----|
| **Implementation-coupled** | Mocks internal collaborators / asserts on privates. Breaks on refactor. | Test at a public seam; mock only boundaries. |
| **Tautological** | The expected value is recomputed the way the code computes it, so the test can never fail. | Source the expected value independently (the spec/requirement). |
| **Horizontal slicing** | All tests written first, then all implementation; tests verify imagined shapes. | Vertical slices — one test, one implementation, repeat (see [`blue-green-red.md`](./blue-green-red.md)). |

## 4. The testing pyramid

Bias the suite toward fast, boundary-honest tests.

```
        ▲  few    E2E / integration  — real boundaries, whole flows
       ╱ ╲        (the money/data/critical paths)
      ╱   ╲ some  integration        — a real adapter against a real boundary
     ╱─────╲ many unit               — domain logic, pure, no I/O
```

- **Unit (many):** rich domain models and pure logic — no mocks needed, because there are no boundaries inside them.
- **Integration (some):** one real adapter against one real (or test-double-at-boundary) dependency.
- **E2E (few):** the critical flows end to end, boundaries stubbed only where non-deterministic.

---

## 5. Gate

- [ ] Every wrapper sits at a confirmed public seam (ideally one per behaviour).
- [ ] Mocks appear only at system boundaries; no internal-collaborator mocks.
- [ ] `now`/randomness are injected, not read from the environment below the transport seam.
- [ ] No test exhibits the three anti-patterns.
- [ ] The suite's shape matches the pyramid (many unit, few E2E).
