> **Status:** milestone — contract, guides, and `CONSTRAINTS.md` (the gate). Evolving with the framework.
> **Last updated at:** 2026-09-08 · **Milestone 2 of 7.**

# Milestone 2 — System Design

Validate the whole system design. This milestone is **mostly the human's**; the framework — already aware of the project's patterns and components — **validates and can correct**.

## Core discipline

- The human designs; the framework **challenges and validates** against known project patterns and system components.
- By this milestone the framework **already understands the project's patterns and components** (learned from inputs + Architecture milestone) so it can be fully applicable for corrections.
- Descriptive guides teach **how to read and focus on the system** — the mental model, the component map, where to look.

## Gate to pass

System design validated and internally consistent with the project's patterns and components; corrections applied. The gate is defined constraint-by-constraint in [`CONSTRAINTS.md`](./CONSTRAINTS.md) and run as `ValidationRun::SystemDesign`.

## Planned files

| File | Purpose |
|------|---------|
| `CONSTRAINTS.md` | The milestone's gate: constraints `SD-01…SD-10`, their check kind, evidence, and layer. |
| `_templates/system-design.template.md` | The design doc's shape — what the Design gate reads (SD-01, SD-05, SD-06, SD-08, SD-09). |
| `_templates/validation-pass.template.md` | One record per validation pass (SD-03). |
| `guides/system-design-approaches.md` | The approaches the framework recognises, and when each applies. |
| `guides/how-to-understand-the-system.md` | How to read a system: component map, boundaries, data & control flow. |
| `guides/focus-guide.md` | Where to focus attention during design; what to validate first. |
| `guides/validation-and-correction.md` | The validation protocol + how the framework corrects a design. |
| `guides/patterns-and-components-inventory.md` | How the framework learns and records project patterns & components. |
