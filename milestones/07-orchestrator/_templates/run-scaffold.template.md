> **Status:** template — the one-page brief that starts a run; copy, do not edit in place.
> **Last updated at:** 2026-09-08 · **Milestone 7 · Orchestrator · templates.**

# Run Scaffold — {{feature-name}}

> The minimal brief the Orchestrator needs to INIT a run. Fill this, then the Orchestrator creates the [run-state](../run-state/_milestone-state.template.md) and walks the ladder.

## 1. The work item

- **Feature code:** {{FEATURE}} — short uppercase prefix owning all IDs this run (`{{FEATURE}}-BR-01`, `{{FEATURE}}-FR-01`, …).
- **One-line intent:** {{what we are building / fixing / improving}}.
- **Kind:** {{feature | product | improvement | fix}}.

## 2. Framework config

- **Profile:** {{pipeline.profile name}} — see [profiles](../../06-pipeline-rules/profiles/).
- **Active milestones:** {{1,2,3,5,6}} + 4 after each gate.
- **Enabled rule-sets:** {{REQ, ARC, TST, FMT, ISO}} — any disabled? {{list + reason}}.

## 3. Host inputs (placement-only)

| Input | Value |
|-------|-------|
| Repository layout | {{monorepo / multi-repo; docs root; code root}} |
| Documentation style | {{fragment-set / single-file / external-tool}} |

> These route and format output only. Per the [placement rules](../documentation-placement.md), they touch no gate and no verdict.

## 4. Architecture vector

- **Vector:** {{typescript | java-spring-boot}} — selects the [Architecture](../../03-architecture/README.md) template the work is held to.
- **Developer DDD level:** {{fluent | onboarding}} — `onboarding` engages [ddd-for-middle-junior](../../03-architecture/onboarding/ddd-for-middle-junior.md).

## 5. Known context (optional)

- **Related patterns/components:** {{point at the project's inventory entries, if any}}.
- **Hot paths this work may touch:** {{revenue / correctness-critical flows}}.

> **How to use:** copy to `run-state/<feature>-scaffold.md`, fill every `{{…}}`, hand to the Orchestrator. Missing a required field → the Orchestrator returns NOT-READY with the gap named; it does not guess.
