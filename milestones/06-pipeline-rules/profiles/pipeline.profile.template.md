> **Status:** copy-me template — one profile per host project (or per feature-pipeline).
> **Last updated at:** 2026-11-15 · Copy to `<project>.profile.md`, fill the `{{placeholders}}`, commit it in the host repo.

# Pipeline Profile — `{{project-or-feature-name}}`

A **profile** is the single input that narrows the framework to a host project or a single feature-pipeline. It selects which **milestones** run, which **rule-sets** are active, and any **per-rule overrides**. The Orchestrator reads exactly this file to resolve the active rule-set from [`../REGISTRY.md`](../REGISTRY.md); nothing else changes a framework outcome.

> **Iron Law**
> ```
> A DISABLED RULE IS AN EXPLICIT, RECORDED DECISION — NEVER A SILENT OMISSION.
> ```
> Every `off` below must carry a `reason`. A rule with `isolatable: false` in the registry **cannot** be turned off here; disabling its whole area is the only lever.

---

## 1. Host inputs (consumed by the Orchestrator for placement only)

| Input | Value |
|-------|-------|
| Repository / root | `{{path-or-url}}` |
| Architecture vector | `typescript` \| `java-spring-boot` |
| Documentation home | `{{e.g. docs/}}` — one workspace per capability under it (DOC-001, DOC-036) |
| Documentation routing map | `{{path to the host's fact → fragment map, or "framework default"}}` (DOC-036) |
| Documentation style | `{{house-doc-style: format conventions beyond the fragment set}}` |
| Base package / import alias root | `{{e.g. @app/* or com.acme.<context>}}` |
| Test paths (globs) | `{{e.g. src/test/** · **/*.spec.ts}}` — writable in Blue / Red (Milestone 5, Layer 1) |
| Production paths (globs) | `{{e.g. src/main/** · src/**/!(*.spec).ts}}` — writable in Green only |
| Slice test command | `{{e.g. npx vitest run -t {slice} · ./gradlew test --tests "*{slice}*"}}` — run by `pipeline test` for the open slice; `{slice}` is replaced by the requirement ID (ENG-FR-16) |
| Full-suite command | `{{e.g. npx vitest run · ./gradlew test}}` — must pass for a slice to leave Green (ENG-FR-16) |
| Base branch | `main` — what the history checks diff against (G6, OP-V4). Optional: `main` when the row is absent |
| Framework ref | `{{framework repository URL}}` @ `{{release tag or commit SHA}}` — what CI fetches (OP-C5); a moving branch is refused (CI-FR-12) |
| Ladder override: `<type>/` *(optional, one row per type)* | `{{e.g. testing → final}}` — {{reason; recorded and shown in `pipeline status`}} (FW-DEC-31) |

These affect **where and how** output is placed — never **what** a milestone concludes.

---

## 2. Active milestones

Disable a milestone only when its concern genuinely does not apply to this pipeline (feature isolation). A disabled milestone's gate is skipped and recorded.

| Milestone | Active | Reason if `off` |
|-----------|:------:|-----------------|
| 1 · Requirements Compliance | on | |
| 2 · System Design | on | |
| 3 · Architecture | on | |
| 4 · Documentation Maintenance | on | |
| 5 · Testing | on | |
| 6 · Pipeline Rules | on | (never off — this is the gate) |

---

## 3. Active rule-sets

Toggle whole areas. When an area is `on`, every rule in it applies **unless** overridden in §4.

| Rule-set | Prefix | Active | Reason if `off` |
|----------|--------|:------:|-----------------|
| Requirements | `REQ-` | on | |
| Architecture | `ARC-` | on | |
| Testing | `TST-` | on | |
| Project Formatting | `FMT-` | on | |
| Feature Isolation | `ISO-` | on | |
| System Design | `DSN-` | on | |
| Documentation | `DOC-` | on | |

---

## 4. Per-rule overrides

Only rules with `isolatable: true` in the registry may appear here. Each row needs a `reason`.

| Rule ID | Override | Reason |
|---------|----------|--------|
| `{{ARC-0xx}}` | off | {{why this rule does not apply here}} |
| `{{FMT-0xx}}` | severity → Hardening | {{why demoted for this project}} |

---

## 5. Severity gate policy

How each severity affects this pipeline's gate (defaults shown).

| Severity | Gate effect |
|----------|-------------|
| Blocking | Fails the gate; must be fixed to advance. |
| Should-fix | Gate finding; fix or explicitly waive (record the waiver). |
| Hardening | Advisory; surfaced, never blocks. |

---

## 6. Resolution record

Filled by the Orchestrator at run start — the frozen set of rules this run is judged against.

- **Resolved at:** `{{timestamp}}`
- **Active rules:** `{{count}}` of 570
- **Disabled (with reasons):** `{{list}}`
- **Registry hash / version:** `{{ref}}`

---

## 7. Check commands

The host's own tools decide these constraints on the code (G6, OP-V1): the engine runs the command in the repo root and records its exit code (0 = passed) and the end of its output. Every host-tool constraint of an active milestone needs a row, or RunStart's RS-01 fails — nothing is skipped silently. One command may serve several constraints.

| Constraint(s) | Command |
|---------------|---------|
| `AR-01` · `AR-03` · `AR-05` | `{{e.g. ./gradlew test --tests "*ArchitectureRulesTest*" · npx depcruise --config enforcement/typescript/dependency-cruiser.config.cjs src}}` — layers present, ports in domain / adapters in infrastructure, framework-free domain |
| `TS-06` | `{{e.g. npx vitest run --sequence.shuffle && npx vitest run}}` — random order, twice |
| `TS-12` | `{{a unit + integration run with outbound network blocked}}` |
| `TS-13` | `{{a scan for assertion-free tests}}` |
| `TS-14` · `TS-27` | `{{dependency-cruiser / ArchUnit / ESLint on the code}}` — the dependency rule, mechanical architecture conventions |
| `TS-15` | `{{node enforcement/checkers/check-secrets.mjs && npx eslint .}}` — safety-critical rules |
| `TS-18` · `TS-31` | `{{the feature removal test (feature off → prior behaviour)}}` |
| `TS-26` | `{{the fast suite under its time budget, flaky tests quarantined}}` |
| `TS-29` | `{{formatter check + ESLint}}` — mechanical formatting and hygiene |

> Duplicate this file per feature-pipeline to run a subset of the framework as its own gated pipeline. The registry (570 rules) is the menu; the profile is the order.
