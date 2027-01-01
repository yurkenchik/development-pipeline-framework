> **Status:** milestone — contract, guides, and `CONSTRAINTS.md` (the gate). Evolving with the framework.
> **Last updated at:** 2027-01-01 · **Milestone 1 of 7.** Runs alongside [Testing](../05-testing/).

# Milestone 1 — Requirements Compliance

Split, sharpen, and validate every requirement to a production-ready bar **before** any design or code.

## Core discipline

- Every requirement carries **exactly one** classification: **business** (`{FEATURE}-BR-NN`) or **technical/functional** (`{FEATURE}-FR-NN`). No requirement is both; none is unclassified.
- Requirements are **negotiated with AI**, but the **human decides the major scenarios and confirms them in the re-validation rounds** — the AI's job is to surface what's important, what the human may not understand, and where they may be wrong.
- Every requirement passes **≥2 re-validation rounds** against real business value before it is accepted.
- **The 95% gate:** if the feature has unaddressed technical debt or is not covered at 95%+, it is **not production-ready**.

## Gate to pass

Every requirement classified + ID'd + re-validated; open questions resolved; the human confirmed the scenarios and the shared understanding in the re-validation rounds. The gate is defined constraint-by-constraint in [`CONSTRAINTS.md`](./CONSTRAINTS.md) and run as `ValidationRun::RequirementsCompliance`. Trace to tests and code and the 95% coverage bar need code, so they gate at Milestone 5 (`earliest_milestone`), not here.

## Planned files

| File | Purpose |
|------|---------|
| `CONSTRAINTS.md` | The milestone's gate: constraints `RC-01…RC-17`, their check kind, evidence, and layer. |
| `guides/business-vs-technical.md` | The one-classification rule; how to decide business vs technical; the litmus questions. |
| `guides/sharp-questions.md` | The self-interrogation catalogue — the sharp questions to ask yourself per requirement. |
| `guides/negotiation-with-ai.md` | How AI and human negotiate a requirement; where AI focuses (risk / misunderstanding / blind spots). |
| `guides/revalidation-rounds.md` | The ≥2-round re-validation loop against business value. |
| `guides/outcome-prediction.md` | How to predict concrete, measurable business outcomes per requirement. |
| `guides/production-ready-gate.md` | The 95% / no-tech-debt gate, defined operationally. |
| `_templates/REQUIREMENTS.template.md` | The BR/FR requirement doc (ID · Acceptance · Tests · Linked-to). |
