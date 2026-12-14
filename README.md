> **Status:** framework contract (the entry point — read this before any milestone).
> **Last updated at:** 2026-09-08 · **Scope:** cross-project; language-agnostic process, TypeScript + Java/Spring Boot architecture vectors.
> **Litmus test for what belongs here:** _"Would this rule still be true if you swapped the repo, the language, or the ticketing tool?"_ Yes → it belongs in the framework. No (it is about one product, one repo layout, or one documentation tool) → it is an **input** the Orchestrator consumes, never framework content.

# Development Pipeline Framework

A **portable, opinionated development pipeline** for building features, products, and improvements to a production-ready bar — independent of any single codebase. It encodes _how_ to go from an idea to shipped, verified software: how to split and validate requirements, how to design the system, how to structure the architecture (DDD), how to test (TDD), and the full catalogue of rules that gate the work.

The framework knows the **process**. It does **not** know your product, your repository layout, or your documentation tooling — those are **inputs**. This separation is deliberate: the framework's outcomes (a compliant, production-ready feature) must not depend on where you keep your docs or how your repo is named.

## The prime directive

> **A feature is production-ready only when it is covered — requirements traced to tests to code, no unaddressed technical debt, every gate passed. If it is not covered at 95%+, it is not production-ready.** Coverage here means _traceable completeness_ (every requirement has an owning test and an owning implementation), not a raw line-coverage number.

## What is machinery vs. what is input

| | Owned by the framework (machinery) | Supplied by the host project (input) |
|---|---|---|
| **Process** | The milestones, their order, their gates | — |
| **Rules** | The rule catalogue (`06-pipeline-rules`) | Which rule-sets are on/off (`pipeline.profile`) |
| **Architecture** | DDD patterns for TS + Java/Spring | The concrete repo, its module names |
| **Documentation** | The _shape_ of doc fragments (`_templates`) | _Where_ docs live, and the house doc style |
| **Requirements** | The BR/FR split, IDs, gates | The actual requirements of your feature |

The Orchestrator (`milestones/07-orchestrator`) is the only component that touches host-project specifics, and only to **place output** — never to change a framework outcome.

## The milestone ladder

The pipeline is walked **one milestone at a time**, each with a gate that must pass before the next begins. See [`MILESTONES.md`](./MILESTONES.md) for the full contract (what happens · gate to pass · who owns it).

| # | Milestone | Owner | Gate to pass |
|---|-----------|-------|--------------|
| 1 | [Requirements Compliance](./milestones/01-requirements-compliance/) | AI + Human | Every requirement classified (business \| technical), re-validated, traced; human understands the scenarios |
| 2 | [System Design](./milestones/02-system-design/) | Human (AI validates) | System design validated against project patterns & components |
| 3 | [Architecture](./milestones/03-architecture/) | AI + Human | Work maps onto the DDD template for the chosen vector (TS / Java) |
| 4 | [Documentation Maintenance](./milestones/04-documentation-maintenance/) | AI + Human | Cross-cutting — after every gate: the fragments due exist, are well-formed, current, and provenance-marked; as-built reconciled at the end |
| 5 | [Testing](./milestones/05-testing/) | AI + Human | Blue-green-red: failing test wrappers exist for every requirement before implementation |
| 6 | [Pipeline Rules](./milestones/06-pipeline-rules/) | Framework | No enabled rule violated (the ~570-rule catalogue + `REGISTRY.md`) |
| 7 | [Orchestrator](./milestones/07-orchestrator/) | Framework | Drives 1→6, creates milestone state, places documentation per host inputs |

> Milestone 7 is the **driver**, not the last step: it navigates milestones 1→6, creates the per-run milestone state, and is the single component that reads host-project inputs (repo layout, doc style) to place output.

## Conventions

- **Markdown only.** Every document in this repo is `.md`.
- **kebab-case** files & folders; `NN-` numeric prefix for ordered milestones; `UPPER.md` for registers (`README`, `MILESTONES`, `REGISTRY`); leading `_` marks a copy-me template (`_templates/`, `*.template.md`).
- Every doc opens with a `>` **metadata banner** carrying `**Last updated at:**`.
- **Zero-padded, never-reused IDs**, scoped per area (`REQ-001`, `ARC-001`, `TST-001`, `FMT-001`, `ISO-001`; requirements use `{FEATURE}-BR-NN` / `{FEATURE}-FR-NN`). Retire an ID; never recycle it.
- **No rule without the defect it prevents** (the Iron Law). Every rule states what breaks if you ignore it.
- Tables and ASCII diagrams over prose walls. Imperative voice: **bold lead — em-dash — consequence**.

## How it stays enforced (active, not passive)

Every constraint is assigned to one of **four enforcement layers** — harness hooks · git hooks + CI · drift detection · skills / room instructions — and no Blocking rule may rest on an advisory or best-effort layer alone. See [`ENFORCEMENT-LAYERS.md`](./ENFORCEMENT-LAYERS.md) for the contract and [`DECISIONS.md`](./DECISIONS.md) for the framework decisions built on it. Each milestone owns its gate in a `CONSTRAINTS.md` (Milestone 1 first), run as `ValidationRun::<Milestone>`.

The Markdown alone is *knowledge*; three pieces make it *bite*. Every one of the 570 rules is tagged **`mechanical`** (a validator can decide it) or **`judgment`** (only an AI/reviewer can) — see `registry.json`.

| Piece | Where | Makes real |
|-------|-------|-----------|
| **`registry.json`** | `milestones/06-pipeline-rules/registry.json` | Machine-readable rule index. Generated from `rules/*.md` (the source of truth). The skill and CI both read it. |
| **Skills (three)** | `skills/` | [`cl-pipeline-init`](./skills/cl-pipeline-init/SKILL.md) wires a repo: `pipeline setup` + enforcement configs, `CLAUDE.md`, the GitHub workflow, the filled profile, a baseline `pipeline check`. [`cl-pipeline`](./skills/cl-pipeline/SKILL.md) is the **driver** on top of the engine (status → room work → judge → gate → advance). [`cl-pipeline-check`](./skills/cl-pipeline-check/SKILL.md) is the **auditor** — `pipeline check` for the verdict plus an AI review reported only as `NeedsConsideration`. See [`skills/README.md`](./skills/README.md). |
| **Enforcement layer** | `enforcement/` | Deterministic gates for the **mechanical** subset: dependency-cruiser + strict tsconfig (TS), ArchUnit (Java), a traceability checker + secret tripwire. The engine runs them through the profile's §7 check commands, in the git hooks and in the GitHub workflow (`ci/`). **Hooks are feedback; CI is the authority.** |

So: **mechanical** rules can't be violated (CI blocks the merge); **judgment** rules are consulted every time the skill runs. Neither happens automatically until you (a) install the skill and reference this framework in the host `CLAUDE.md`, and (b) adopt the `enforcement/` configs in the host repo. Absent that, the framework is an excellent reference an agent can still ignore.

## How to use

1. **Wire the repo:** run [`cl-pipeline-init`](./skills/cl-pipeline-init/SKILL.md) in the host repo, on an `infra/pipeline-setup` branch. It runs `pipeline setup` (shim, lock, profile, skills, registry, hooks) and everything after it. (Install `cl-pipeline-init` itself into your global `~/.claude/skills/`.)
2. **Drive every task** with [`cl-pipeline`](./skills/cl-pipeline/SKILL.md): start at the **Orchestrator** (`milestones/07-orchestrator/README.md`), which initialises a run and walks the ladder, gating each milestone. **Do not advance past a red gate.**
3. **Audit any time** with [`cl-pipeline-check`](./skills/cl-pipeline-check/SKILL.md) — a full-catalogue compliance report before a release or on demand.
