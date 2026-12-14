> **Status:** milestone — contract, guides, and `CONSTRAINTS.md` (the gate). Evolving with the framework.
> **Last updated at:** 2026-09-08 · **Milestone 5 of 7.** Runs alongside [Requirements Compliance](../01-requirements-compliance/).

# Milestone 5 — Testing

TDD by **blue-green-red**, driven directly by the requirements from milestone 1.

## Core discipline

- **Blue-green-red:** first write **failing test wrappers** that satisfy the requirements (blue: the requirement is stated / red: the test fails), then write the **real implementation** (green).
- Every test **quotes its requirement ID** (`{FEATURE}-FR-NN-UNIT-TST-NN`) as a code comment — tests are the executable specification.
- **The architecture caveat:** TDD's drawback is that tests written in advance can push toward a bad architecture. So after green, **correct the tests to match the architecture — without destroying the concept.** Refactoring lives in a separate review step, not inside the red→green loop (avoids the horizontal-slicing anti-pattern).
- Test only at **pre-agreed seams**; mock only at **system boundaries**, never your own collaborators.

## Gate to pass

Failing test wrappers exist for **every** requirement before implementation; each test carries its requirement ID; tests survive the architecture-alignment pass without losing coverage. The gate is defined constraint-by-constraint in [`CONSTRAINTS.md`](./CONSTRAINTS.md) and run as `ValidationRun::Testing` — the Blue → Red → Green order is proven from engine-captured test-run records, not claimed.

## Planned files

| File | Purpose |
|------|---------|
| `CONSTRAINTS.md` | The milestone's gate: constraints `TS-01…TS-32` (TDD order first), their check kind, evidence, and layer. |
| `guides/blue-green-red.md` | The loop, defined; what blue/green/red mean here; vertical slices. |
| `guides/test-wrappers-first.md` | How to author failing wrappers from requirements before implementation. |
| `guides/architecture-alignment.md` | The TDD-vs-architecture tension and how to correct tests without concept loss. |
| `guides/seams-and-mocking.md` | Pre-agreed seams; mock-at-boundaries; the three test anti-patterns. |
| `guides/traceability.md` | Test-ID scheme and requirement → test → code linkage. |
| `_templates/test-plan.template.md` | Per-feature test plan / coverage map. |
