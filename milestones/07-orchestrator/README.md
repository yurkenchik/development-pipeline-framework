> **Status:** milestone — contract, guides, and `CONSTRAINTS.md` (the gate). Evolving with the framework.
> **Last updated at:** 2026-09-08 · **Milestone 7 of 7 — the driver.**

# Milestone 7 — Orchestrator

The **navigator**. It walks the ladder (milestones 1→6) one at a time, creates and maintains per-run **milestone state**, gates each step, and — using host-project **inputs** — places documentation. It is the **only** component that touches host specifics, and only to place output.

## What it owns

- **Navigation & milestone creation.** For a given piece of work it instantiates the milestones, in order, and drives each to its gate.
- **State.** A live per-run tracker (phase status, decisions, blockers, gate results) under `run-state/`.
- **Documentation placement.** It reads two **inputs** — the host **repository layout** and the host **documentation style** — and writes the milestone outputs into the right place, in the right style. Crucially: **documentation style & location are inputs, so the framework only knows _how we keep documentation_; they must not affect framework performance/outcomes.**

## The invariant

> The Orchestrator changes **where** and **how** output is written, **never what a milestone concludes.** Swap the repo or the doc tool and the pipeline's verdicts are identical.

## Inputs (host-supplied, never framework content)

| Input | What it is | Used for |
|-------|-----------|----------|
| Repository layout | The host repo(s) and their structure | Where to place code & docs |
| Documentation style | The house doc conventions (folders, fragments, tooling) | How to format placed docs |
| `pipeline.profile` | Which milestones & rule-sets are active | Narrowing the ladder (feature isolation) |

## Gate to pass

A run reaches milestone 6 with all **enabled** gates green, state recorded, and documentation placed per the host inputs.

## Planned files

| File | Purpose |
|------|---------|
| `orchestrator-protocol.md` | The step-by-step drive loop: init → per-milestone gate → advance/stop. |
| `ROOMS.md` | The room model: one room per stage, what each room may write, Escape (backward, human-confirmed), parking (forward), drift detection. |
| `rooms/` | One brief per room, loaded when the room opens. |
| `documentation-placement.md` | How host doc-style + repo-layout inputs are consumed to place output. |
| `run-state/_milestone-state.template.md` | The per-run state tracker template. |
| `CONSTRAINTS.md` | `ValidationRun::RunStart` — the pipeline-configuration checks (`pipeline.profile`, toggles, sign-offs) run before every run (`RS-01…RS-05`). |
| `_templates/` | Copy-me run scaffolding. |
