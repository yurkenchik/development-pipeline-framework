> **Status:** the pipeline contract — the ordered ladder the Orchestrator walks.
> **Last updated at:** 2026-09-08 · **Read** [`README.md`](./README.md) first.

# The Milestone Ladder

The pipeline is a **sequence of gated milestones**. The Orchestrator processes them **one at a time**; a milestone's gate must pass before the next begins. A red gate stops the pipeline — no advancing "to fix later."

```
        ┌─────────────────────────────────────────────────────────────┐
        │  7 · ORCHESTRATOR  (driver: navigates, tracks state, places   │
        │      documentation from host inputs — never alters outcomes)  │
        └───────────────┬─────────────────────────────────────────────┘
                        │ walks, one at a time, gating each
   1 ─────────► 2 ─────────► 3 ─────────────────────────────────► 5 ─────────► 6
 Requirements   System      Architecture                          Testing    Pipeline
 Compliance     Design      (DDD)                                 (TDD)       Rules
     └─[4]────────┴─[4]────────┴─[4]─────────────────────────────────┴─[4 full]   4 = Documentation Maintenance,
                                                                                     after every gate (cross-cutting)
     │            │            │                                    │           │
     └── BR/FR ───┘            └── TS / Java vector ────────────────┘           │
         traced                                                    the gate every
                                                                   milestone is checked against
```

## The stages

| # | Milestone | What happens | Owner | Gate to pass |
|---|-----------|--------------|-------|--------------|
| 1 | **Requirements Compliance** | Split every requirement into **business** or **technical** (exactly one), grill it with sharp questions, validate & re-validate against real business value, predict concrete outcomes. AI focuses the human on what's important / what they may be wrong about. | AI + Human | Each requirement has one classification + an ID, passed ≥2 re-validation rounds, and is traced. The human has confirmed the major scenarios in those rounds. Nothing left at <95% coverage. |
| 2 | **System Design** | Mostly **human**. Validate the whole system design; the framework — already aware of the project's patterns & components — can correct. Descriptive guides explain how to read & focus on the system. | Human (AI validates) | System design validated & internally consistent with project patterns and components. |
| 3 | **Architecture** | Map the work onto the **DDD** template. Two vectors: **TypeScript** (Express/Nest-style) and **Java/Spring Boot** (authored fresh). Default assumption: the developer knows DDD; an onboarding track exists for middle/junior devs. | AI + Human | Work fits the chosen vector's layering (domain/application/infrastructure/presentation), rich models, ports-in-domain. |
| 4 | **Documentation Maintenance** | **Cross-cutting.** Runs after every milestone gate, scoped to the fragments that milestone must leave, and in full after Milestone 5 with an as-built reconciliation. One workspace per capability, a fixed fragment set, provenance on every claim, docs change with the code. | AI + Human | The fragments due exist and are well-formed, the README is complete and current, decision logs are untouched history, claims are provenance-marked; at the full run, as-built docs match the code ([constraints](./milestones/04-documentation-maintenance/CONSTRAINTS.md)). |
| 5 | **Testing** | Runs **alongside Requirements**. TDD by **blue-green-red**: write failing test wrappers that satisfy the requirements first, then the real implementation — then correct the tests to match architecture **without destroying the concept** (the known TDD-vs-architecture tension). | AI + Human | Failing test wrappers exist for every requirement before implementation; tests carry their requirement IDs. |
| 6 | **Pipeline Rules** | The **catalogue** (~570 rules) across Requirements / System Design / Documentation / Architecture / Testing / Project Formatting / Feature Isolation, plus `REGISTRY.md`. This is the gate every other milestone is checked against. Feature-isolation rules make a rule-set switchable on/off so it can run as a separate pipeline. | Framework | No **enabled** rule violated. |
| 7 | **Orchestrator** | The **driver**. Navigates 1→6, creates per-run milestone state, and — using host-project **inputs** (repo, doc style, `pipeline.profile`) — places documentation. It never changes a milestone's outcome. | Framework | A run reaches milestone 6 with all enabled gates green, state recorded, docs placed. |

## Gate discipline

- **One milestone at a time.** The Orchestrator does not open milestone N+1 until milestone N's gate is green.
- **Every gate is a rule check.** Milestone 6's catalogue is the authority; other milestones' gates are the subset of rules scoped to that milestone.
- **A profile can narrow the ladder.** `pipeline.profile` may disable a rule-set or a milestone (feature isolation) so a subset runs as its own pipeline — but disabling is explicit and recorded.
