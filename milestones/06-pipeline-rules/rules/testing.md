> **Status:** rule catalogue — `TST-` (Testing).
> **Last updated at:** 2026-09-08 · **Area:** Testing · **Authority:** [Milestone 6 README](../README.md) · **Gated milestone:** [05 Testing](../../05-testing/).

# Pipeline Rules — Testing (`TST-`)

The `TST-` catalogue governs test-driven development by **blue-green-red**, the seam discipline, mocking boundaries, the banned anti-patterns, and how tests trace to requirements. Testing runs alongside Requirements (Milestone 1); these rules are the gate checked during Milestone 5.

| # | Category | Rules |
|---|----------|-------|
| 1 | Blue-green-red order | TST-001 … TST-011 |
| 2 | Traceability & naming | TST-012 … TST-021 |
| 3 | Seams | TST-022 … TST-031 |
| 4 | Mocking & boundaries | TST-032 … TST-041 |
| 5 | Banned anti-patterns | TST-042 … TST-051 |
| 6 | Assertions & expected values | TST-052 … TST-060 |
| 7 | Vertical slicing | TST-061 … TST-068 |
| 8 | Refactor placement | TST-069 … TST-074 |
| 9 | Coverage as a map | TST-075 … TST-082 |
| 10 | Test structure & hygiene | TST-083 … TST-093 |

---

## 1. Blue-green-red order

### TST-001 — No implementation before its failing test wrapper exists
- **Rule:** No implementation is written before a failing test wrapper for the driving requirement exists.
- **Defect prevented:** Code-first work invents its own success criteria and skips the requirement it was meant to satisfy.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-002 — The wrapper quotes its requirement
- **Rule:** Each failing test wrapper quotes the requirement ID it satisfies before any implementation begins.
- **Defect prevented:** Wrappers with no requirement link test imagined behaviour rather than the specification.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-003 — Red is observed before green
- **Rule:** A new test must be seen to fail (red) for the intended reason before code is written to pass it.
- **Defect prevented:** A test that never failed may be asserting nothing and give false confidence.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-004 — Minimum code to green
- **Rule:** Write only enough implementation to turn the current failing test green — no speculative extra.
- **Defect prevented:** Speculative code is untested-by-this-test scope that drifts from the requirement.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-005 — One slice per cycle
- **Rule:** Each blue-green-red cycle covers one seam / one test / one minimal implementation.
- **Defect prevented:** Multi-slice cycles entangle unrelated changes and hide which test drove which code.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-006 — Green means all tests, not just the new one
- **Rule:** A cycle is green only when the new test and all existing tests pass.
- **Defect prevented:** Passing only the new test while breaking others ships a regression.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-push
- **Check:** judgment

### TST-007 — No commit on red
- **Rule:** Code is not committed to a shared branch while a test is red, unless the commit is explicitly a marked WIP on a private branch.
- **Defect prevented:** Red commits on shared branches block everyone and normalise broken builds.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-push
- **Check:** judgment

### TST-008 — Each test is a tracer bullet
- **Rule:** Each test responds to what the previous cycle taught; test structure is not committed upfront in bulk.
- **Defect prevented:** Bulk-authored tests lock in an imagined design before the implementation is understood.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-009 — Wrappers exist for every requirement before implementation begins
- **Rule:** Before implementation of a feature starts, a failing wrapper exists for each of its requirements.
- **Defect prevented:** Requirements without a wrapper are the ones quietly dropped from delivery.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-010 — Bug fixes start with a failing reproduction test
- **Rule:** A bug fix begins by writing a test that reproduces the bug (red) before the fix — on a `fix/` branch, the reproduction's failing run is the branch's first run record. If reproduction is genuinely impossible, the human documents why, with evidence (logs, traces, environment facts, attempts made), before the fix; that record replaces the reproduction run, it does not waive it.
- **Defect prevented:** Fixes without a reproduction test can't prove the bug is gone or prevent its return; an undocumented "couldn't reproduce" turns a fix into a guess nobody can audit.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-011 — The loop is test → code → repeat, never code → test
- **Rule:** The cycle order is fixed: failing test, then implementation; never implementation, then a retrofitted test.
- **Defect prevented:** Retrofitted tests are shaped to pass the code that exists, not to check the requirement.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

## 2. Traceability & naming

### TST-012 — Every test carries its requirement ID
- **Rule:** Every test carries the ID of the requirement it verifies as a code comment.
- **Defect prevented:** Tests with no requirement link can't demonstrate coverage of the catalogue.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-013 — Test IDs follow the derived scheme
- **Rule:** Test IDs are `{FEATURE}-{BR|FR}-NN-<LEVEL>-TST-NN`, where LEVEL ∈ {UNIT, INT, E2E}.
- **Defect prevented:** Ad-hoc test IDs can't be mechanically mapped to their requirement or test level.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### TST-014 — Test names describe behaviour, not implementation
- **Rule:** A test's name states the user-facing behaviour it checks, not the method it calls.
- **Defect prevented:** Implementation-named tests must be renamed on every refactor and describe HOW not WHAT.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-015 — Every requirement has at least one test
- **Rule:** No requirement reaches production-ready without at least one verifying test.
- **Defect prevented:** Untested requirements are claims, not delivered behaviour.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-016 — Tests are the executable specification
- **Rule:** Every test traces back to a requirement, use case, or error code; the test suite is treated as the executable spec.
- **Defect prevented:** Tests that verify nothing in the spec test incidental behaviour that blocks refactors.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-017 — Given/When/Then structure for behavioural tests
- **Rule:** Behavioural tests are structured as Given (state), When (action), Then (observable result).
- **Defect prevented:** Unstructured tests hide what is set up versus what is asserted.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-018 — A test verifies one requirement's behaviour
- **Rule:** A single test targets a single requirement's behaviour; multi-requirement tests are split.
- **Defect prevented:** A test spanning requirements can't tell you which requirement broke when it fails.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-019 — Deleting a requirement deletes or retires its tests
- **Rule:** Retiring a requirement retires its tests in the same change.
- **Defect prevented:** Orphan tests for dead requirements fail forever or pass and mislead.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-020 — The test level matches what is being verified
- **Rule:** Unit tests verify a unit's logic; integration tests verify collaboration across a boundary; e2e tests verify a user-facing flow. Levels are not substituted for convenience.
- **Defect prevented:** Verifying a flow only at unit level leaves the real integration untested.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-021 — Traceability is greppable both ways
- **Rule:** A plain-text search on a requirement ID finds all its tests, and a test's comment names its requirement.
- **Defect prevented:** Non-greppable trace makes coverage auditing a manual guess.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

## 3. Seams

### TST-022 — Test only at pre-agreed seams
- **Rule:** A test is written only at a public seam agreed before writing it.
- **Defect prevented:** Testing at arbitrary internal points couples tests to implementation and blocks refactors.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-023 — Write down the seams before the test
- **Rule:** The seams under test are written down and confirmed before any test at them is authored.
- **Defect prevented:** Undocumented seams drift, and reviewers can't tell an intended seam from an accident.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### TST-024 — Prefer the fewest seams
- **Rule:** Prefer the smallest number of seams that fully verifies the behaviour; the ideal is one.
- **Defect prevented:** Excess seams multiply brittle coupling points and slow every refactor.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### TST-025 — A seam is a public boundary
- **Rule:** Seams are public interfaces (a module's API, a port, an HTTP endpoint), never private methods or fields.
- **Defect prevented:** Testing privates freezes internals and breaks on every legitimate refactor.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-026 — Behaviour is verified through the seam, not around it
- **Rule:** Assertions observe results emitted at the seam, not internal intermediate state.
- **Defect prevented:** Peeking at internals asserts implementation detail rather than behaviour.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-027 — A new seam requires justification
- **Rule:** Introducing a new test seam requires a stated reason; it is not added on impulse.
- **Defect prevented:** Unjustified seams accrete until the test suite mirrors the implementation shape.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### TST-028 — Seams are stable across the feature's tests
- **Rule:** Tests for one feature converge on the same seams rather than each choosing its own.
- **Defect prevented:** Divergent seams fragment the suite and duplicate setup.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-029 — The seam matches the requirement's altitude
- **Rule:** A business requirement is verified at a business-visible seam; a technical requirement at its technical seam.
- **Defect prevented:** Verifying a business outcome only at a low-level seam misses the outcome it claims.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-030 — Contract at a seam is versioned with the seam
- **Rule:** When a seam's contract changes, its tests change in the same commit.
- **Defect prevented:** Seam tests asserting an old contract pass falsely after the contract moves.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-031 — Cross-boundary flows are verified end to end at least once
- **Rule:** Each requirement that spans multiple boundaries has at least one test exercising the full flow.
- **Defect prevented:** All-unit coverage of a multi-boundary flow leaves the wiring untested.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 4. Mocking & boundaries

### TST-032 — Mock only at system boundaries
- **Rule:** Mocks stand in only for external systems (third-party APIs, databases, clock, randomness, filesystem, network).
- **Defect prevented:** Mocking beyond boundaries tests the mock, not the system.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-033 — Never mock your own collaborators
- **Rule:** Internal classes and functions you own are used directly, never mocked.
- **Defect prevented:** Mocking your own code couples tests to internal structure and hides real integration bugs.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-034 — Time is injected, never read ambiently
- **Rule:** Tests control time through an injected clock; production code below the transport seam does not read the wall clock directly.
- **Defect prevented:** Ambient time makes tests flaky and time-dependent behaviour unverifiable.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-035 — Randomness is injected
- **Rule:** Sources of randomness are injected so tests are deterministic.
- **Defect prevented:** Uncontrolled randomness produces intermittently failing tests no one trusts.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-036 — Boundaries are behind an interface to be mockable
- **Rule:** Each external boundary sits behind an interface/port so it can be substituted in tests.
- **Defect prevented:** Boundaries wired concretely can't be isolated, forcing real network calls in tests.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-037 — Fakes are preferred over mocks for stateful boundaries
- **Rule:** For stateful boundaries (e.g. a store), prefer an in-memory fake over per-call mock expectations.
- **Defect prevented:** Over-specified mock call sequences make tests brittle to harmless reordering.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-038 — Do not assert on mock call internals unless the interaction is the requirement
- **Rule:** Interaction assertions (was X called) are used only when the interaction itself is the specified behaviour.
- **Defect prevented:** Asserting incidental calls tests HOW the code works, breaking on refactor.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-039 — No live external calls in unit or integration tests
- **Rule:** Unit and integration tests make no calls to real external services.
- **Defect prevented:** Live calls make tests slow, flaky, and dependent on someone else's uptime.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-push
- **Check:** judgment

### TST-040 — External contracts are verified by a dedicated contract/e2e test
- **Rule:** The real external contract is verified by a separate, explicitly-scoped contract or e2e test, not by unit mocks alone.
- **Defect prevented:** Mocks that drift from the real contract pass while production fails.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-041 — Mocks reflect the real contract
- **Rule:** A mock's shape and error behaviour match the real boundary's documented contract.
- **Defect prevented:** Optimistic mocks hide the failure modes the real system actually produces.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 5. Banned anti-patterns

### TST-042 — No implementation-coupled tests
- **Rule:** Tests must not couple to implementation detail (private methods, internal collaborators, field layout).
- **Defect prevented:** Implementation-coupled tests break on every refactor and discourage improving the code.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-043 — No tautological tests
- **Rule:** A test's expected value must not be recomputed the same way the code computes it.
- **Defect prevented:** A tautological test passes by construction and verifies nothing.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-044 — No horizontal slicing
- **Rule:** Do not write all tests first and then all implementation; work in vertical slices.
- **Defect prevented:** Horizontal slicing commits to imagined test structure before the implementation is understood — the primary way TDD damages architecture.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-045 — No assertion-free tests
- **Rule:** Every test makes at least one meaningful assertion about an observable result.
- **Defect prevented:** Assertion-free tests report green while checking nothing.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-046 — No conditional logic in tests
- **Rule:** Tests avoid branching (if/loops-over-cases) that hides which path actually ran.
- **Defect prevented:** Branching tests can pass through a path that skips the assertion.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-047 — No test interdependence
- **Rule:** Tests do not depend on the order or side effects of other tests.
- **Defect prevented:** Order-dependent tests pass in one runner and fail in another, eroding trust.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-push
- **Check:** judgment

### TST-048 — No shared mutable state between tests
- **Rule:** Tests do not share mutable global state; each test sets up and tears down its own.
- **Defect prevented:** Shared state produces flakiness that appears and vanishes with test ordering.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-049 — No over-mocking
- **Rule:** A test mocks the minimum boundaries needed; mocking everything leaves nothing real under test.
- **Defect prevented:** Over-mocked tests verify a scaffold of mocks rather than the system.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-050 — No snapshot tests as a substitute for behaviour
- **Rule:** Snapshot/golden tests do not replace explicit behavioural assertions for logic.
- **Defect prevented:** Blind snapshot updates rubber-stamp regressions as "expected changes."
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-051 — No sleeping to synchronise
- **Rule:** Tests do not use fixed sleeps to wait for async work; they await explicit signals.
- **Defect prevented:** Fixed sleeps are simultaneously slow and flaky as timing varies.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 6. Assertions & expected values

### TST-052 — Expected values come from an independent source of truth
- **Rule:** Expected values are derived independently of the code under test (hand-computed, from the spec, or a reference oracle).
- **Defect prevented:** Deriving expectations from the code makes the test agree with whatever the code does, right or wrong.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-053 — One logical assertion focus per test
- **Rule:** A test asserts one logical outcome (which may be several related fields), not several unrelated behaviours.
- **Defect prevented:** Multi-focus tests fail ambiguously and hide which behaviour regressed.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-054 — Assert on observable outputs, not internal state
- **Rule:** Assertions target return values, emitted events, or persisted results — not private internals.
- **Defect prevented:** Internal-state assertions freeze implementation and break under refactor.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-055 — Assertion messages name the expectation
- **Rule:** Failing assertions communicate what was expected versus observed.
- **Defect prevented:** Opaque failures cost debugging time to reconstruct the intent.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-056 — Test the boundary values
- **Rule:** Tests cover boundary and off-by-one values, not just typical inputs.
- **Defect prevented:** Boundary bugs are the most common and the least covered by happy-path tests.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-057 — Test the error and failure paths
- **Rule:** Each requirement's failure behaviour has an explicit negative test.
- **Defect prevented:** Untested error paths are the ones that misbehave in production.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-058 — Invariants are covered by property or exhaustive tests where feasible
- **Rule:** Named invariants are verified by property-based or exhaustive tests when the input space allows.
- **Defect prevented:** Example-only tests of an invariant miss the input that breaks it.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-059 — Assertions are deterministic
- **Rule:** Assertions do not depend on uncontrolled ordering, timing, or environment.
- **Defect prevented:** Non-deterministic assertions produce flaky suites that get ignored.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-060 — No magic literals without meaning
- **Rule:** Test data literals that carry meaning are named or explained, not bare magic values.
- **Defect prevented:** Unexplained literals make a failing test impossible to interpret.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 7. Vertical slicing

### TST-061 — Work in vertical slices
- **Rule:** Deliver one requirement end to end (test → implementation) before starting the next.
- **Defect prevented:** Building all of one layer first produces integration surprises at the end.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-062 — A slice is shippable-shaped
- **Rule:** Each vertical slice leaves the system in a coherent, testable state.
- **Defect prevented:** Half-slices leave the system in an inconsistent state that can't be validated.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-063 — Slice order follows learning, not layers
- **Rule:** Slice sequencing is driven by what each cycle teaches, not by completing layers in order.
- **Defect prevented:** Layer-ordered work defers the riskiest integration to the end.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-064 — The riskiest slice goes first
- **Rule:** The slice with the most uncertainty is tackled early to surface unknowns.
- **Defect prevented:** Leaving the risky slice for last invalidates work already built on wrong assumptions.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### TST-065 — A slice maps to a requirement
- **Rule:** Each slice corresponds to one requirement (or a coherent sub-part), not an arbitrary chunk.
- **Defect prevented:** Slices unaligned to requirements make progress impossible to measure against the spec.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-066 — Do not batch-write tests across requirements
- **Rule:** Tests are authored slice by slice, not as a bulk batch across the whole requirement set.
- **Defect prevented:** Bulk test authoring is horizontal slicing under another name.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-067 — Each slice ends green
- **Rule:** A slice is not considered done until its tests and all prior tests are green.
- **Defect prevented:** Leaving a slice red carries breakage into the next slice.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-push
- **Check:** judgment

### TST-068 — Spike code is thrown away, not promoted
- **Rule:** Exploratory spike code written to learn is discarded; the real slice is built test-first.
- **Defect prevented:** Promoting untested spike code smuggles unverified work past the loop.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 8. Refactor placement

### TST-069 — Refactor is not part of the red-green loop
- **Rule:** Structural refactoring happens in a dedicated review/refactor step, not inside the red→green implementation cycle.
- **Defect prevented:** Refactoring mid-loop entangles behaviour change with structure change and obscures what a test proves.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-070 — Refactor only on green
- **Rule:** Refactoring begins only when all tests are green and changes no observable behaviour.
- **Defect prevented:** Refactoring on red hides whether a failure is from the refactor or the pending feature.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-071 — Tests are corrected to match architecture without losing coverage
- **Rule:** When tests written test-first pushed toward a poor structure, the tests are realigned to the corrected architecture while preserving every requirement's coverage.
- **Defect prevented:** Either keeping architecture-damaging tests, or dropping tests to "fix" architecture, both defeat the purpose.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-072 — Realigning tests must not weaken assertions
- **Rule:** Moving a test to a better seam preserves the strength of its assertions.
- **Defect prevented:** "Realignment" that quietly weakens assertions launders a coverage loss.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-073 — Behaviour-preserving refactors keep tests green throughout
- **Rule:** A refactor is done in steps that keep the suite green at each step.
- **Defect prevented:** Big-bang refactors that go red for hours can't localise the breakage they introduce.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-074 — Architecture concerns raised in review feed back to the rules
- **Rule:** A recurring architecture-vs-test tension surfaced in review is recorded so the seam guidance improves.
- **Defect prevented:** Repeatedly re-discovering the same tension wastes effort and never fixes the guidance.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

## 9. Coverage as a map

### TST-075 — Coverage is a map, not a percentage
- **Rule:** The suite maintains a requirement → tests coverage map; a bare percentage is insufficient.
- **Defect prevented:** A percentage hides which specific requirements are uncovered.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-076 — Line coverage is a diagnostic, not the gate
- **Rule:** Line/branch coverage tools inform where tests are thin but do not by themselves satisfy the gate.
- **Defect prevented:** Chasing a line-coverage number produces assertion-free tests that lift the number without verifying behaviour.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-077 — The testing pyramid shape is respected
- **Rule:** Many fast unit tests, fewer integration tests, few e2e tests — inversions are justified.
- **Defect prevented:** An inverted pyramid (mostly e2e) yields slow, flaky suites that get skipped.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-078 — Redundant tests are pruned
- **Rule:** Tests that verify nothing a stronger test already covers are removed under the blue-green-red discipline.
- **Defect prevented:** Redundant tests slow the suite and create false confidence through count.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-079 — Coverage of critical requirements is complete
- **Rule:** Safety/compliance/invariant requirements are covered to 100%, independent of the aggregate bar.
- **Defect prevented:** Averaging lets a critical requirement hide in the tolerated remainder.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-080 — The coverage map is kept current
- **Rule:** The coverage map is updated in the same change that adds or removes tests.
- **Defect prevented:** A stale map misreports readiness and defeats the gate.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-081 — Coverage informs, but requirement trace decides
- **Rule:** The production-ready decision uses the requirement→test→code trace as the authority; coverage tooling is corroborating evidence.
- **Defect prevented:** Deferring the decision to a coverage tool lets untested requirements slip through a green number.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-082 — Coverage does not regress silently
- **Rule:** A change reducing coverage below its prior level is flagged and must be justified or repaired.
- **Defect prevented:** Silent coverage erosion returns shipped work to unverified without notice.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

## 10. Test structure & hygiene

### TST-083 — Tests are fast by default
- **Rule:** The default (unit) suite runs quickly enough to run on every save/commit.
- **Defect prevented:** Slow default suites get skipped, so regressions land uncaught.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### TST-084 — Tests are isolated and repeatable
- **Rule:** A test produces the same result on every run in any order, on any machine.
- **Defect prevented:** Non-repeatable tests train the team to ignore red.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-push
- **Check:** judgment

### TST-085 — Setup is explicit and minimal
- **Rule:** Each test sets up only the state it needs, visibly.
- **Defect prevented:** Hidden or excessive setup obscures what the test actually exercises.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-086 — Test data builders over inline fixtures
- **Rule:** Reusable, intention-revealing builders construct test data instead of copy-pasted inline blobs.
- **Defect prevented:** Duplicated fixtures drift and make a schema change a mass edit.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-087 — No skipped or commented-out tests on the main branch
- **Rule:** Disabled/skipped tests do not reach the main branch without a tracked reason and an owner.
- **Defect prevented:** Silently skipped tests give the illusion of coverage they no longer provide.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** mechanical

### TST-088 — Flaky tests are quarantined and fixed, never ignored
- **Rule:** A test found flaky is quarantined with a ticket and fixed; it is not left to fail intermittently.
- **Defect prevented:** Tolerated flakiness desensitises the team to all failures.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-089 — Tests live beside or in a defined place relative to their subject
- **Rule:** Test location follows one project convention consistently.
- **Defect prevented:** Scattered test locations make it hard to find or run a subject's tests.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### TST-090 — The suite runs in CI as the authority
- **Rule:** The authoritative pass/fail is the CI run; local runs are feedback.
- **Defect prevented:** Trusting local-only runs lets environment-specific passes hide real failures.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-091 — A failing suite blocks merge
- **Rule:** A red test suite blocks the merge, with no override except a recorded, owner-approved exception.
- **Defect prevented:** Merging over red normalises broken main and hides regressions.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-092 — Tests are reviewed like production code
- **Rule:** Test code is held to the same review standard as production code.
- **Defect prevented:** Unreviewed tests accumulate anti-patterns and false confidence.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### TST-093 — "Clean" is a valid verdict, but silence is not
- **Rule:** A test cycle explicitly reports its result; an absent result is not treated as a pass.
- **Defect prevented:** Assuming green from silence ships unverified changes.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment
