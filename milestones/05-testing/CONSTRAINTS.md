> **Status:** milestone constraints — what `ValidationRun::Testing` evaluates. Constraint IDs `TS-NN` are provisional (ID scheme still open, see [`DECISIONS.md`](../../DECISIONS.md)).
> **Last updated at:** 2026-12-09 · **Milestone 5 of 7.** Verdicts and the run format: [`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run). Loop definitions: [`guides/blue-green-red.md`](./guides/blue-green-red.md) · [`guides/architecture-alignment.md`](./guides/architecture-alignment.md). Validators: [`../../enforcement/README.md`](../../enforcement/README.md).

# Milestone 5 — Constraints

The constraints this milestone's gate is made of. Each one **cites** rules from the catalogue (the rules stay there, FW-DEC-04) and adds **how** it is checked, **what evidence** it reads, and **which layer** holds it. The runner lives in the engine, not here.

Scope: every rule whose `earliest_milestone` is `5` in [`registry.json`](../06-pipeline-rules/registry.json) — every code-facing rule (tests, architecture in code, formatting, feature isolation, requirement trace and coverage), each cited by exactly one constraint below. Milestone 5 is where code first exists, so this is the largest gate.

> **Iron Law**
> ```
> THE LOOP IS BLUE → RED → GREEN, PER SLICE, IN THAT ORDER — AND THE ORDER IS RECORDED, NOT CLAIMED.
> NO PRODUCTION CODE FOR A REQUIREMENT CHANGES BEFORE A RECORDED RED RUN OF ITS TEST EXISTS.
> ```

The framework's moments, exactly as [`blue-green-red.md`](./guides/blue-green-red.md) defines them: **Blue** — the requirement written as a test wrapper that quotes its test ID; **Red** — that wrapper run and failing for the intended reason; **Green** — the minimum implementation that makes it pass. Refactoring is **not** a fourth moment: it is the separate **alignment pass** ([`architecture-alignment.md`](./guides/architecture-alignment.md)), run only on green.

---

## 1. Inputs the run reads

| Input | Where | Writable by |
|-------|-------|-------------|
| Source and test files | Host repo; **test paths** and **production paths** are declared as globs in `pipeline.profile` (host input) | human + agent, **per moment** (§2, TS-01 … TS-04) |
| Requirements doc(s) | Host location (from Milestone 1) — the IDs every test and code block must trace to | human + agent |
| Slice state | `.pipeline/state/<branch>.json` — the current slice (**one requirement**, FW-DEC-17) and its moment (`blue` · `red` · `green` · `alignment`) | **engine only** |
| Test-run records | `.pipeline/evidence/<branch>/testing/runs/` — one record per captured run: test IDs, pass/fail, failure message, timestamp, `HEAD` commit | **engine only** — written by `pipeline test` (the engine's test-run capture); the agent is refused at Layer 1. **Local, never committed** (git-ignored in the host, FW-DEC-16) |
| Coverage map | `.pipeline/evidence/<branch>/testing/coverage-map.json` — requirement → derived test IDs → annotated code sites, uncovered and orphan IDs; rewritten by the engine on every `pipeline test` | **engine only** |
| Debt ledger | `.pipeline/evidence/<branch>/testing/debt.md`, shaped by [`_templates/debt.template.md`](./_templates/debt.template.md) | human + agent |
| Attestations + resolutions | `.pipeline/attestations/<branch>/testing/` | **human only** |
| Git history | the branch | — (order checks) |

**Check kinds:** `mechanical` · `evidence` · `attestation` · `judgment` — as defined in [Milestone 1 `CONSTRAINTS.md` §1](../01-requirements-compliance/CONSTRAINTS.md#1-inputs-the-run-reads). Here `evidence` mostly means **engine-captured run records**: a record the agent cannot write, so a red run cannot be claimed without being run.

**Where each guarantee lives.** Run records stay on the developer's machine, so the **red-before-green proof is held at Layer 1** (the engine refuses production writes until it has captured the red run). **Layer 2 (CI) holds the order it can see in git**: a requirement's test commit precedes its first production commit (TS-01), and CI re-runs the full suite (TS-03, TS-05).

**A slice is one requirement** (FW-DEC-17): all of that requirement's wrappers go through Blue → Red → Green together, and the slice ends on one all-green run.

**Test path vs production path per moment (Layer 1).**

| Moment | Agent may write | Leaves the moment when |
|--------|----------------|------------------------|
| **Blue** | test paths only | `pipeline test` captures a run of the new wrapper |
| **Red** | test paths only ("fix the test, not the code") | a captured run shows the wrapper **failing** → Green |
| **Green** | production paths only — **any** change to a test of the slice, however small (a typo included), sends the slice back to Blue (FW-DEC-15) | a captured run shows the wrapper **and the whole suite passing** |
| **Alignment** | test + production paths | a captured green run after the change, with an unchanged coverage set (TS-04) |

---

## 2. Blocking constraints

### TDD order — the loop cannot be skipped

### TS-01 — Blue: a wrapper exists for every requirement before its implementation, and quotes its test ID
- **Rules:** TST-002, TST-009
- **Check:** mechanical — every requirement in scope (added or reworded on the branch, or one of the run's slices) has ≥1 wrapper carrying a derived test ID (`{FEAT}-FR-NN-UNIT-TST-NN` …) as a code comment; the wrapper's first appearance in git precedes the first production change annotated with that requirement.
- **Layer:** 1 (Blue allows test paths only) · 2 (engine trace scan for the ID; git order — a production file may not annotate the requirement in a commit before, or the same as, its first wrapper)

### TS-02 — Red: a recorded failing run precedes any production change for the requirement
- **Rules:** TST-001, TST-003, TST-010, TST-011
- **Check:** evidence — for every requirement whose production code changed on the branch, the engine holds a run record showing its wrappers **failing**, captured **before** that production change. Missing or later-than-the-code record → `GateFailed`. **+ judgment** — the failure is for the intended reason (missing behaviour, not a typo or wiring error) → otherwise `NeedsConsideration`.
- **`fix/` branches (FW-DEC-18):** the branch's **first** run record is the failing run of a reproduction test. If reproduction is genuinely impossible, the human writes `repro-impossible.md` in the attestations folder **before** the fix — why, with evidence (logs, traces, environment facts, attempts made). That record replaces the reproduction run; without either → `GateFailed`.
- **Layer:** 1 (no production writes until the slice state is Green, which only a captured red run sets; the agent cannot write `repro-impossible.md`) · 2 (CI checks the test-commit-before-production-commit order and the presence of `repro-impossible.md` where claimed — G7). Run records are local, so CI cannot re-prove the red run itself.

### TS-03 — Green: the same wrapper recorded passing, with the whole suite green
- **Rules:** TST-006, TST-007, TST-067
- **Check:** evidence — a run record after the red one shows that wrapper passing **and** the full suite passing; no commit lands on a red run; every slice ends on such a record.
- **Layer:** 1 (Green exits only on a captured all-green run) · 2 (pre-push hook runs the suite; CI re-runs it as the authority)

### TS-04 — Alignment only on green, and coverage never shrinks
- **Rules:** TST-070, TST-082, REQ-080
- **Check:** evidence + mechanical — an alignment pass starts from a recorded all-green run and ends on one; the engine diffs the **coverage set** (requirements with ≥1 passing wrapper, per failure mode) before vs after — any requirement or wrapper ID that disappears while its requirement is still live → `GateFailed`. Because this is Blocking, a deleted test **cannot** be traded off (FW-DEC-07): it is re-pointed, not removed. A *weakened* assertion is judgment → `NeedsConsideration` (TS-22 holds the Should-fix side).
- **Layer:** 1 (Alignment entered only from green; the engine records each pass's start run, coverage set before and after, and end run) · 2 (coverage-set diff)

### TS-05 — No skipped, focused, or failing tests reach the branch
- **Rules:** TST-087, TST-091, FMT-076, FMT-090
- **Check:** mechanical — no skip / focus / disabled markers (`.skip`, `.only`, `xit`, `@Disabled`, commented-out tests) without a tracked reason (`DEBT-NN` on the line or in a comment line right above, an item of the debt ledger); the last captured full-suite run passed; the full check suite and test suite pass on every committed state (CI, G7), except that a commit touching no production path may be red when a later commit is green: a test is committed before its code (TS-01, CI-FR-07).
- **Layer:** 2 (engine marker scan; CI is the authority on every committed state)

### TS-06 — The suite is a trustworthy signal: isolated, repeatable, independent
- **Rules:** TST-047, TST-084
- **Check:** mechanical — the suite passes when run in random order and twice in a row. **+ judgment** for hidden coupling → `NeedsConsideration`.
- **Layer:** 2 (the host's randomised + repeated run, through `pipeline.profile` §7, OP-V1)

### Traceability and coverage

### TS-07 — Every test and every implementing code block carries its requirement ID; the forward trace is complete
- **Rules:** REQ-060, REQ-061, REQ-062, REQ-070, TST-012, TST-015, FMT-031, FMT-033
- **Check:** mechanical — each requirement → ≥1 test → ≥1 annotated code site; each test names its requirement/test ID; trace completeness feeds the gate.
- **Layer:** 2 (traceability checker — holds REQ-060, FMT-031, FMT-033; extend it to the rest)

### TS-08 — No orphans, and requirement changes propagate
- **Rules:** REQ-017, REQ-018, REQ-091
- **Check:** mechanical — no ID annotated in code/tests that the requirements doc does not define, no requirement without tests and code; a requirement edited on the branch with no matching test/code change → `NeedsConsideration` (could be a wording fix).
- **Layer:** 2 (engine trace scan — reverse trace; git diff against the base)

### TS-09 — Upstream gates happened first, and a red gate stops the run
- **Rules:** REQ-032, REQ-077, REQ-079
- **Check:** mechanical — the engine state shows Milestone 1's `ValidationRun::RequirementsCompliance` at `GatePassed` before the first production change on the branch; "production-ready" is recorded only after every active gate passed; no stage advanced past a `GateFailed`.
- **Layer:** 1 (engine refuses to open Milestone 5 before the upstream gates) · 2 (the engine reads its gate history against the first production commit; CI replaying it is G7)

### TS-10 — The 95% bar, measured as traceable completeness
- **Rules:** REQ-071, REQ-072, REQ-076, TST-079
- **Check:** mechanical — from the engine's trace: requirement → test, requirement → implementation, and test → requirement each ≥95% (the named exceptions of the requirements doc's §6 count as misses). Line coverage is not an input. **+ judgment** — Blocking-severity and critical requirements at 100% (the requirement template has no severity slot) → `NeedsConsideration`.
- **Layer:** 2 (engine trace scan)

### TS-11 — No unaddressed technical debt
- **Rules:** REQ-073
- **Check:** evidence — every debt item in `debt.md` is resolved, or owned with a due date; every `TODO`/`FIXME` the branch adds cites a ledger item (`DEBT-NN`); an untracked item → `GateFailed`. Whether something *is* debt is judgment → `NeedsConsideration`.
- **Layer:** 2

### Test quality — judgment, backstopped by human resolution (FW-DEC-06)

### TS-12 — Tests sit at agreed seams and mock only at system boundaries
- **Rules:** TST-022, TST-025, TST-032, TST-033, TST-039
- **Check:** judgment — tests at pre-agreed public seams, no mocks of own collaborators → otherwise `NeedsConsideration`. **+ mechanical** for TST-039: unit and integration runs execute with outbound network blocked.
- **Layer:** 2 (the host's network-blocked test run, through `pipeline.profile` §7, OP-V1) · 3/4 for the rest

### TS-13 — No banned anti-patterns; assertions are independent and cover failure paths
- **Rules:** TST-042, TST-043, TST-044, TST-045, TST-052, TST-057
- **Check:** judgment — implementation-coupled, tautological, assertion-free tests; expected values not independently sourced; missing error paths → `NeedsConsideration`. **+ mechanical signals:** assertion-free tests — the host's static scan, through `pipeline.profile` §7 (OP-V1); horizontal slicing (TST-044) stays judgment.
- **Layer:** 2 (signals) · 3/4

### Architecture in code

### TS-14 — The dependency rule, enforced on code
- **Rules:** ARC-002, ARC-003, ARC-004, ARC-005, ARC-010, ARC-029, ARC-048, ARC-075, ARC-085, ARC-118, ARC-135, FMT-021, FMT-023, FMT-024
- **Check:** mechanical — layers depend inward only; no infrastructure or framework types in domain/application; no service locator, no infrastructure types on entities, use-cases depend on ports only and hold no presentation objects; no `if (env)` in the core; modules consumed via their published surface; no deep relative or circular imports.
- **Layer:** 2 — the host's tools, through `pipeline.profile` §7 (OP-V1): dependency-cruiser (TS: ARC-002/003/004/005/010/118/135, FMT-021/023/024) · ArchUnit (Java: ARC-002/003/004/005/010) · the host adds ARC-029, ARC-048, ARC-075, ARC-085 · 1 (import check on write)

### TS-15 — Safety-critical code rules
- **Rules:** ARC-056, ARC-112, ARC-113, ARC-123, ARC-127, FMT-049, FMT-081
- **Check:** mechanical — sensitive values self-mask; no swallowed errors or ignored promises; no sensitive data in error messages; the clock is injected; no money in floats; no hard-coded secrets.
- **Layer:** 2 — the host's tools, through `pipeline.profile` §7 (OP-V1): secret scan (FMT-049) · ESLint (FMT-081) · the host adds ARC-056, ARC-112, ARC-113, ARC-123, ARC-127

### TS-16 — Domain model integrity
- **Rules:** ARC-032, ARC-033, ARC-035, ARC-037, ARC-039, ARC-044, ARC-050, ARC-051, ARC-055, ARC-062, ARC-063, ARC-069, ARC-071
- **Check:** judgment — state changes only through guarded intent methods, terminal states sticky, entities and value objects valid on construction and immutable where required, aggregates reached through and guarded by their root → otherwise `NeedsConsideration`.
- **Layer:** 3/4

### TS-17 — Application, repository, composition and presentation boundaries
- **Rules:** ARC-007, ARC-026, ARC-074, ARC-077, ARC-091, ARC-093, ARC-094, ARC-116, ARC-133, ARC-143, ARC-151, ARC-152
- **Check:** judgment — no upward layer-skipping, no half-implemented ports, use-cases orchestrate only, repositories return whole aggregates and own their mapping, concrete types named only at the root, re-export never re-declare, no per-vendor branches, thin validating presentation → otherwise `NeedsConsideration`. (ARC-007 is a candidate for dependency-cruiser / ArchUnit.)
- **Layer:** 3/4

### Feature isolation

### TS-18 — Features toggle cleanly and are removable
- **Rules:** ISO-002, ISO-005, ISO-006, ISO-008, ISO-012, ISO-013, ISO-014, ISO-016, ISO-017, ISO-023, ISO-028, ISO-035, ISO-043, ISO-061, ISO-068
- **Check:** judgment — toggles are data read in one place, wiring at one composition root, absent features resolve to a defined default, cross-feature calls use published contracts, no handler-kind collisions, profiles only select → otherwise `NeedsConsideration`. **+ mechanical** for ISO-023: the removal test (feature off → prior behaviour) runs in CI.
- **Layer:** 2 (the host's removal test, through `pipeline.profile` §7, OP-V1) · 3/4

---

## 3. Should-fix and Hardening constraints

| ID | Constraint | Rules | Severity | Check |
|----|-----------|-------|----------|-------|
| TS-19 | Requirement trace hygiene: backward trace, canonical IDs, many-sites recorded, deletions clean up, doc updated before done | REQ-063, REQ-064, REQ-065, REQ-066, REQ-068, REQ-092, REQ-094 | Should-fix | mechanical (traceability checker: REQ-065) + judgment |
| TS-20 | Coverage is reported as a current map; the uncovered remainder is named; the gate result is recorded | REQ-074, REQ-075, REQ-078, TST-075, TST-076, TST-080, TST-081 | Should-fix | evidence (the engine's coverage map exists, is no older than the last run and lists every requirement in scope; the requirements doc's §6 records its verdict) + judgment (the uncovered remainder is named and justified) |
| TS-21 | Blue-green-red discipline: minimum green, one slice per cycle, vertical slices mapped to a requirement, no batch-written tests, spikes thrown away | TST-004, TST-005, TST-008, TST-061, TST-062, TST-065, TST-066, TST-068 | Should-fix | evidence (every slice is a defined requirement; each finished slice's red run is a failing run before its passing green run) + judgment (minimum green, no batch-written tests, spikes thrown away) |
| TS-22 | Alignment pass stays outside the loop and keeps assertions at full strength | TST-069, TST-071, TST-072 | Should-fix | evidence (no alignment pass open at the gate; each closed one recorded its end run and coverage set) + judgment (assertions kept at full strength) |
| TS-23 | Tests are the executable specification: behavioural names, one requirement each, right level, retired with their requirement | TST-014, TST-016, TST-018, TST-019, TST-020 | Should-fix | judgment |
| TS-24 | Seams and mocking quality: verify through the seam at the right altitude, inject time and randomness, contract tests for externals, mocks match the real contract | TST-026, TST-029, TST-030, TST-031, TST-034, TST-035, TST-036, TST-038, TST-040, TST-041 | Should-fix | judgment |
| TS-25 | Test anti-patterns and assertion quality: no conditionals, shared state, over-mocking, snapshot substitutes, sleeps; observable, deterministic, boundary-value assertions | TST-046, TST-048, TST-049, TST-050, TST-051, TST-053, TST-054, TST-056, TST-059 | Should-fix | judgment |
| TS-26 | Suite hygiene: fast by default, flaky tests quarantined and fixed, CI is the authority | TST-083, TST-088, TST-090 | Should-fix | mechanical (the host's tool, through `pipeline.profile` §7) + judgment |
| TS-27 | Mechanical architecture conventions | ARC-011, ARC-012, ARC-015, ARC-059, ARC-060, ARC-124, ARC-157, ARC-158, ARC-160, ARC-162 | Should-fix | mechanical — the host's tools, through `pipeline.profile` §7 (ESLint: ARC-158 · tsconfig.strict: ARC-157 · ArchUnit: ARC-160, ARC-162 · the host adds the rest) |
| TS-28 | Architecture quality by judgment: ports, entities, value objects, aggregates, use-cases, repositories, events, errors, composition, purity, modules, strategies, presentation, framework idioms | ARC-023, ARC-024, ARC-027, ARC-028, ARC-036, ARC-038, ARC-042, ARC-043, ARC-045, ARC-046, ARC-047, ARC-052, ARC-053, ARC-054, ARC-057, ARC-058, ARC-066, ARC-067, ARC-068, ARC-076, ARC-078, ARC-082, ARC-084, ARC-088, ARC-092, ARC-096, ARC-098, ARC-100, ARC-101, ARC-106, ARC-107, ARC-109, ARC-110, ARC-111, ARC-120, ARC-122, ARC-125, ARC-126, ARC-128, ARC-129, ARC-134, ARC-139, ARC-140, ARC-146, ARC-147, ARC-150, ARC-153, ARC-154, ARC-156, ARC-159, ARC-165, ARC-166 | Should-fix | judgment |
| TS-29 | Mechanical formatting and hygiene | FMT-001, FMT-002, FMT-009, FMT-010, FMT-011, FMT-012, FMT-014, FMT-017, FMT-022, FMT-026, FMT-029, FMT-032, FMT-037, FMT-043, FMT-044, FMT-054, FMT-059, FMT-061, FMT-063, FMT-064, FMT-066, FMT-067, FMT-068, FMT-072, FMT-073, FMT-074, FMT-075, FMT-077, FMT-082, FMT-091, FMT-092, FMT-094 | Should-fix | mechanical — the host's tools, through `pipeline.profile` §7 (ESLint · dependency-cruiser: FMT-022 · traceability checker: FMT-032 · formatter · the host adds the rest) |
| TS-30 | Formatting and naming by judgment | FMT-003, FMT-007, FMT-008, FMT-015, FMT-016, FMT-020, FMT-035, FMT-036, FMT-038, FMT-039, FMT-042, FMT-045, FMT-046, FMT-047, FMT-048, FMT-050, FMT-052, FMT-058, FMT-071, FMT-078, FMT-080, FMT-083, FMT-089, FMT-093 | Should-fix | judgment |
| TS-31 | Feature isolation quality: declarative single composition, runnable removal test, self-declaring registries, owned vertical slices, auditable effective ruleset | ISO-010, ISO-015, ISO-018, ISO-019, ISO-021, ISO-022, ISO-024, ISO-025, ISO-026, ISO-027, ISO-031, ISO-032, ISO-033, ISO-034, ISO-036, ISO-037, ISO-039, ISO-040, ISO-041, ISO-045, ISO-048, ISO-052, ISO-058, ISO-070 | Should-fix | judgment (+ ISO-037 mechanical — the host's tool, through `pipeline.profile` §7) |
| TS-32 | Hardening set (advisory) | REQ-067, REQ-069, ARC-130, TST-017, TST-021, TST-028, TST-037, TST-055, TST-058, TST-060, TST-063, TST-073, TST-077, TST-078, TST-085, TST-086, TST-089, TST-092, TST-093, FMT-004, FMT-005, FMT-006, FMT-013, FMT-018, FMT-019, FMT-025, FMT-027, FMT-028, FMT-034, FMT-040, FMT-041, FMT-051, FMT-055, FMT-057, FMT-060, FMT-062, FMT-065, FMT-069, FMT-070, FMT-079, FMT-084, FMT-085, FMT-086, FMT-087, FMT-088, ISO-029, ISO-046, ISO-047 | Hardening | mixed — never blocks |

---

## 4. Checked elsewhere (not part of this gate)

Rules whose `earliest_milestone` is 1, 2 or 3 are gated by their own milestone's run (Milestone 1: [`CONSTRAINTS.md`](../01-requirements-compliance/CONSTRAINTS.md); Milestones 2 and 3 fall back to their `earliest_milestone` rules until their `CONSTRAINTS.md` exists). This run reports them `n/a (other milestone)`, never as passed. Every enabled rule is re-checked together by the final full run (Milestone 6).

---

## 5. Gate verdict

`ValidationRun::Testing` is **GatePassed** when:

- no Blocking constraint is `GateFailed` — in particular TS-01 … TS-04: every requirement with production code has a recorded Blue → Red → Green sequence in that order, and no alignment pass shrank the coverage set;
- no `NeedsConsideration` is left unresolved (each one resolved by the human as `GatePassed` or `TradeOffApplied` with a reason);
- every Should-fix `GateFailed` is fixed or `TradeOffApplied`.

Hardening findings are reported, never gating. A Blocking `GateFailed` cannot be traded off (FW-DEC-07). Until the engine exists, the run is executed by the `cl-pipeline` skill in the same report format; without the engine's test-run capture, TS-02 … TS-04 can only be judged, not proven — so a manual run reports them as `NeedsConsideration`, never `GatePassed`.
