> **Status:** guide — Milestone 5 (Testing). The TDD-vs-architecture reconciliation.
> **Last updated at:** 2026-09-08 · Pairs with Milestone 3 (Architecture).

# Aligning Tests to Architecture Without Destroying the Concept

TDD has a real drawback: **tests written in advance can push the design toward a bad architecture.** You commit to a test structure before you understand the implementation, and then the code contorts to satisfy the tests. This guide is how the framework keeps TDD's discipline while refusing its architectural damage.

```
IRON LAW
Refactoring — including test-to-architecture alignment — happens in a SEPARATE pass,
never inside the red→green loop. Alignment may change test SHAPE, never test COVERAGE.
```

---

## 0. The tension, stated plainly

| TDD gives you | TDD threatens |
|---------------|---------------|
| Behaviour proven before code | Test structure frozen before design understood |
| Fast feedback, minimal code | Tests coupled to premature internal shapes |
| Regression safety | Refactors that "fix" architecture break dozens of tests |

The resolution is **sequencing**, not compromise: get behaviour green first (blue-green-red), then align in a dedicated pass that is allowed to reshape tests but forbidden to lose coverage.

## 1. Two forces, kept apart

- **The red→green loop** proves behaviour. It runs in vertical slices and does **not** refactor.
- **The alignment pass** reshapes code and tests to the validated architecture (Milestone 3's DDD layering). It runs **after** a slice (or a cluster of slices) is green, as its own step.

Keeping them apart is what prevents both failure modes: you neither freeze structure too early (horizontal slicing) nor let architecture rot because "the tests would break."

## 2. What alignment is allowed to change

| Allowed (shape) | Forbidden (concept/coverage) |
|-----------------|------------------------------|
| Move a test to the correct seam (e.g. from a concrete class to its domain port) | Delete a behaviour's assertion |
| Replace mocks-of-internal-collaborators with real objects + boundary mocks | Reduce the set of covered failure modes |
| Rename tests to behavioural names as the domain vocabulary settles | Weaken an assertion to make a refactor pass |
| Consolidate duplicate wrappers testing the same behaviour at the same seam | Change the requirement the test traces to |
| Re-point a test from an implementation detail to a public boundary | Skip/pend a test to unblock a refactor |

The invariant: **the set of requirements-with-passing-coverage is identical before and after alignment.** Only the *arrangement* of tests changes.

## 3. The alignment pass, step by step

```
1. Take a green slice.
2. Apply the architecture (Milestone 3): push logic into rich domain models,
   move I/O behind ports, relocate adapters to infrastructure.
3. For each test that now sits at the wrong level:
      - re-point it to the correct seam (usually: up, to the domain/use-case boundary)
      - swap internal-collaborator mocks for boundary-only mocks
4. Re-run: coverage set unchanged, suite green.
5. If a refactor WANTS you to drop a test — stop. The test guards a behaviour;
   the requirement still holds. Re-point it, don't delete it.
```

## 4. The signal that architecture is fighting the tests

If aligning to the architecture makes many tests want to break, that is **information**, not friction:

- Tests coupled to internals → they were written at the wrong seam. Re-point them up.
- A behaviour asserted in ten places → it was tested at ten seams. Assert it once at the boundary.
- A refactor that can't be done without weakening assertions → the assertion is testing *how*, not *what*. Rewrite it to assert the observable outcome.

Every one of these is fixed by moving tests to behavioural seams — never by deleting coverage.

---

## 5. Gate

- [ ] No refactoring happened inside the red→green loop.
- [ ] The alignment pass ran as its own step, after slices were green.
- [ ] Coverage set is provably unchanged across alignment (same requirements, same failure modes).
- [ ] Tests now sit at behavioural seams; internal-collaborator mocks are gone.
- [ ] No test was skipped, pended, or weakened to pass a refactor.
