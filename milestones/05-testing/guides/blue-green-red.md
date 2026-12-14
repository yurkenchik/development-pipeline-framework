> **Status:** guide — Milestone 5 (Testing). Runs alongside Milestone 1.
> **Last updated at:** 2026-09-08 · **Read** [`../README.md`](../README.md) first.

# Blue-Green-Red

The testing loop of this framework. Named for its three moments: **blue** (the requirement, stated as a test that cannot yet pass), **red** (that test failing for the right reason), **green** (the minimum implementation that makes it pass). One requirement, one slice, one cycle.

```
IRON LAW
No implementation exists before its failing test wrapper exists.
The wrapper quotes the requirement it satisfies.
```

---

## 0. The three moments

| Moment | Meaning | You have | You do NOT yet have |
|--------|---------|----------|---------------------|
| **Blue** | The requirement expressed as an executable test wrapper, quoting its `{FEAT}-…-TST-NN` ID. | A test that names the behaviour | Any implementation |
| **Red** | Run it. It fails — and fails for the **intended** reason (missing behaviour), not a typo or a wiring error. | Proof the test can fail | The behaviour |
| **Green** | Write the **minimum** code to pass exactly this test. | Passing test + minimal behaviour | Anything beyond this slice |

Blue → Red → Green, then the next slice. Refactoring is deliberately **not** a fourth moment here — see [`architecture-alignment.md`](./architecture-alignment.md).

```
  requirement (BR/FR)
        │
   ┌────▼─────┐   write wrapper, quote the ID
   │  BLUE    │
   └────┬─────┘
        │ run
   ┌────▼─────┐   fails for the RIGHT reason?
   │   RED    │──no──► fix the test, not the code
   └────┬─────┘
        │ yes
   ┌────▼─────┐   minimum code to pass THIS test
   │  GREEN   │
   └────┬─────┘
        │ next slice ──► BLUE …
        ▼
  (architecture alignment happens in a SEPARATE review pass)
```

---

## 1. Vertical slices, not horizontal layers

Work **one behaviour top-to-bottom at a time** — a tracer bullet. Each cycle responds to what the last one taught you.

| Vertical slice (do this) | Horizontal slice (anti-pattern) |
|--------------------------|--------------------------------|
| One test → one implementation → repeat | All tests first, then all implementation |
| Tests respond to real emerging design | Tests commit to imagined structure before you understand it |
| Coverage grows with working behaviour | Coverage is a pile of assertions about shapes |

Horizontal slicing is the classic way TDD **damages** architecture: you freeze the test structure before you understand the implementation, then the design bends to fit the tests. Vertical slices avoid it. (More in [`seams-and-mocking.md`](./seams-and-mocking.md#3-the-three-anti-patterns).)

## 2. Red must be red for the right reason

A test that fails because of a missing import, a typo, or an unwired harness has told you nothing. Before you accept a red:

- The failure message names the **missing behaviour**, not the scaffolding.
- The test would **pass** the moment the behaviour exists — no other change needed.
- The assertion's expected value comes from an **independent source of truth**, not recomputed the way the code will compute it (that would be a tautological test).

## 3. Green means minimum

"Green" is the *smallest* code that passes this one test. Resist writing the next slice's code now — you don't yet have its red test, so you'd be building untested behaviour and pre-committing structure. If you feel the pull to generalise, that's a signal to write the **next blue test**, not to expand this green.

---

## 4. One cycle, worked

```
BLUE : PAY-FR-07-UNIT-TST-01 — "charge is rejected when card is expired"
       (test written; references PAY-FR-07; no charge logic exists)
RED  : run → fails: "expected RejectedExpiredCard, got undefined"  ✅ right reason
GREEN: add the expiry check; test passes; nothing else touched
NEXT : BLUE PAY-FR-07-UNIT-TST-02 — "charge succeeds when card is valid" …
```

---

## 5. Gate

- [ ] Every requirement has ≥1 **blue** wrapper before its implementation.
- [ ] Every wrapper was seen **red for the right reason** before green.
- [ ] Green is minimal — no untested behaviour rode along.
- [ ] Work proceeded in vertical slices; no bulk "all tests then all code".

Next: how to author the wrappers — [`test-wrappers-first.md`](./test-wrappers-first.md).
