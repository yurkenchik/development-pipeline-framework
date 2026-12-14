> **Status:** milestone — contract, guides, and `CONSTRAINTS.md` (the gate). Evolving with the framework.
> **Last updated at:** 2026-09-08 · **Milestone 6 of 7.** The gate every other milestone is checked against.

# Milestone 6 — Pipeline Rules

The **catalogue** — the largest and hardest milestone. ~570 rules / constraints, split by area, plus a machine-navigable `REGISTRY.md`. This is the authority against which every other milestone's gate is evaluated.

## Rule areas

| Area | File | ID prefix | Covers |
|------|------|-----------|--------|
| Requirements | `rules/requirements.md` | `REQ-` | Classification, IDs, re-validation, traceability, the 95% gate. |
| System Design | `rules/system-design.md` | `DSN-` | Design preconditions, authorship, validation passes, closed corrections (Milestone 2's own gate). |
| Documentation | `rules/documentation.md` | `DOC-` | Workspace & fragment set, slot discipline, provenance, update-first lifecycle, as-built reconciliation (Milestone 4). |
| Architecture | `rules/architecture.md` | `ARC-` | DDD layering, rich models, ports/adapters, import rules, no-infra-in-domain. |
| Testing | `rules/testing.md` | `TST-` | Blue-green-red, wrappers-first, seams, mocking, test-ID annotation. |
| Project Formatting | `rules/formatting.md` | `FMT-` | Naming, imports (no `../../` deep relatives), file layout, comments/doc-strings. |
| Feature Isolation | `rules/feature-isolation.md` | `ISO-` | Rules authored so a rule-set/feature can be switched on/off and run as a separate pipeline. |

## Rule authoring standard

- **No rule without the defect it prevents** (the Iron Law). Each rule states: the assertion, the defect it prevents, and its enforcement point.
- **Zero-padded, never-reused IDs** per area (`ARC-001`, `ARC-002`, …). Retire; never recycle.
- Each rule carries metadata: `severity` (Blocking / Should-fix / Hardening), `enabled` (default true), `isolatable` (can this rule be toggled off independently?).
- **Earliest milestone** (FW-DEC-05) — the first milestone at which a rule can be evaluated. Derived from `Enforced at` (requirements-review → 1 · design-review → 2 · architecture-review → 3 · code-review / pre-commit / pre-push / merge-gate → 5); a rule overrides it with an explicit `- **Earliest milestone:** N` line.
- `registry.json` and `REGISTRY.md` are generated: `node milestones/06-pipeline-rules/tools/build-registry.mjs` (add `--check` in CI to fail on a stale registry). Re-run it after editing any rule; never edit either file by hand.
- Example phrasings the catalogue formalises:
  - `ARC-xxx` — _Interfaces are declared in the domain (`ports/`) and implemented only in `infrastructure/`._
  - `TST-xxx` — _No implementation before its failing test wrapper exists._
  - `FMT-xxx` — _No deep relative imports (`../../…`); use path aliases._
  - `ARC-xxx` — _No domain / application / presentation code may know a real infrastructure implementation._
  - `REQ-xxx` — _Every requirement has an identification code; code implementing it is annotated with that code in comments and doc-strings._
  - `ARC-xxx` — _Entities are rich models with encapsulated mutation methods (`canActivate`, `resolveStatusChange`, `setShiftEndStatsCalculated`), never flat data bags._

## Gate to pass

No **enabled** rule is violated across the work produced by milestones 1→5. This milestone owns **no constraints of its own** — every rule is already cited by exactly one gate (`earliest_milestone`). Its run, `ValidationRun::PipelineRules`, **re-runs every gate on the final state** — RunStart, 1, 2, 3, 5, and the full documentation run — because a later stage can break an earlier gate (a code change that contradicts a requirement, a decision edited after its gate). It is `GatePassed` only when every re-run is.

## Planned files

| File | Purpose |
|------|---------|
| `REGISTRY.md` | Every rule ID → area → severity → enabled → isolatable. The Orchestrator's index. |
| `rules/requirements.md` | `REQ-` catalogue. |
| `rules/architecture.md` | `ARC-` catalogue. |
| `rules/testing.md` | `TST-` catalogue. |
| `rules/formatting.md` | `FMT-` catalogue. |
| `rules/feature-isolation.md` | `ISO-` catalogue + the toggle mechanics. |
| `profiles/pipeline.profile.template.md` | Per-project profile selecting active milestones & rule-sets. |
| `profiles/_example-typescript.md` | Worked example profile. |
