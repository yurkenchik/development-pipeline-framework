---
name: cl-pipeline
description: Drives the development-pipeline-framework engine. Use whenever implementing a feature, fix, or improvement in a repo wired to the framework (it has .pipeline/bin/pipeline or a pipeline.profile), or when the user says "follow the pipeline", "next stage", "run the gate", "does this violate the rules". The engine keeps the run, the rooms and every verdict; this skill does the room's work and the judgment, and explains the result.
---

# cl-pipeline — working with the pipeline engine

The engine (`.pipeline/bin/pipeline`, pinned by `.pipeline/framework.lock`) owns the run: which room is open, what may be written, every gate verdict. You do what only an AI can: the room's work, the judgment part of constraints, and explaining the result to the human.

Three rules:
- **The engine decides.** Never keep, edit or guess run state yourself — ask the engine and report what it says.
- **The human's commands stay the human's.** Propose them with the exact command; never run them (§6).
- **Never write an attestation** (`.pipeline/attestations/`). Draft the text if asked; the human saves it.

## 1. Before anything

- Every command below runs as `.pipeline/bin/pipeline <command>`; this file writes it `pipeline <command>`.
- Framework docs (room briefs, guides, gates) are in the pinned framework: `.pipeline/bin/pipeline --framework-root` prints its folder. This file writes it `<framework>/…`.
- **If `pipeline` can't run** (missing shim, exit 2, Node too old): stop and show the human the error. There is no fallback.
- No `.pipeline/bin/pipeline` in the repo → it isn't wired yet; suggest `cl-pipeline-init`.
- Once per session, read `<framework>/ENFORCEMENT-LAYERS.md` (verdicts, report format) and skim `<framework>/DECISIONS.md`.

## 2. Start or resume

- Session start already shows the room. Check any time with `pipeline status`.
- No run on this branch → `pipeline init`. It runs `ValidationRun::RunStart`. If it doesn't pass: fix the profile, judge the judgment parts (§5), hand the rest to the human, then `pipeline advance` opens the first room.
- On `main`, `development` or a branch without a known prefix nothing may be written — ask the human for a work branch (`feature/`, `fix/`, `improvement/`, …).

## 3. In a room

| Room | Gate and guides | Produces | Human-only steps |
|------|-----------------|----------|------------------|
| Requirements | `<framework>/milestones/01-requirements-compliance/` | business analysis, `REQUIREMENTS.md`, context, blockers, decision rows | answers the sharp questions · decides the scenarios · passes the re-validation rounds |
| Design | `<framework>/milestones/02-system-design/` | design doc, inventory, core design, happy path | the design itself · approves it: `pipeline approve` (human) |
| Architecture | `<framework>/milestones/03-architecture/` | `ARCHITECTURE.md`, decisions / ADRs, optional skeleton | approves it: `pipeline approve` (human) |
| Testing | `<framework>/milestones/05-testing/` | tests, then code — one requirement at a time (§4) | `repro-impossible.md` on a `fix/` branch, if needed |
| Final check | the whole active rule set | — | — |

After every gate the engine also runs the documentation pass (`<framework>/milestones/04-documentation-maintenance/CONSTRAINTS.md`) — leave the fragments the room is due to leave.

1. **Read the room's brief** — `<framework>/milestones/07-orchestrator/rooms/` (one file per room) — and its gate, `CONSTRAINTS.md` in the room's folder. Its `guides/` say how to do the work well.
2. **Parked items for this room first:** `pipeline park take PARK-NNN`, or `pipeline park drop PARK-NNN --reason "<why>"`.
3. **Do the work.** Read anything; write only what the room allows. Unsure → `pipeline can-write <path>`. The write hook refuses the rest.
4. **Ideas that belong elsewhere:**
   - a later room or the roadmap → say so in one line, then `pipeline park "<item>" --for <room|roadmap> --by agent`;
   - a gap in an earlier room → propose an Escape to the human (§6); never work around a frozen artifact;
   - you notice you drifted → `pipeline drift "<summary>" --belongs <room>`.

## 4. Testing: one slice at a time

1. `pipeline slice start <requirement-id>` — one slice is one requirement.
2. Blue / Red: write tests only, then `pipeline test`. A failing run moves the slice to Green.
3. Green: write production code only, then `pipeline test` until the slice and the full suite are green. Touching one of the slice's tests sends it back to Blue — the engine does this.
4. After a finished slice, `pipeline align` opens an alignment pass; it ends on a green `pipeline test`.

Never write production code for a requirement before its failing run is recorded.

## 5. The gate

1. `pipeline gate` — runs the room's gate and prints the `ValidationRun::<Gate>` report. It never moves the run.
2. **Judge every judgment part** marked `not judged`, per [`references/gate-check.md`](./references/gate-check.md): `pipeline judge <ID> --pass`, or `pipeline judge <ID> --concern "<file / section: the defect>"`. A concern is not a failure, and a clean result is a valid result.
3. **GateFailed** → fix it and run `pipeline gate` again. A Blocking failure can't be traded off.
4. **Approval missing or lapsed** (SD-02, AR-21) → commit the document, then ask the human to run `pipeline approve`. **Attestation file missing** (e.g. `repro-impossible.md` on a `fix/` branch) → tell the human which file to write and where.
5. **Something only the human can settle** → give them the command (§6).
6. **Commit, then `pipeline advance`.** It re-runs the gate and the documentation pass, and opens the next room when both pass. Read the new room's brief.

`pipeline check` audits every run in the repo (pre-push runs it too) — use it when asked whether the repo as a whole still holds.

## 6. Human-only commands

Propose these with the reason and the exact command; the human runs them in their own terminal. The hooks refuse `approve`, `escape` and `resolve` from you anyway.

| Command (the human runs it) | When to propose it |
|-----------------------------|--------------------|
| `pipeline approve [--note "<text>"]` (human) | in Design or Architecture, once the room's document is committed and ready: SD-02 / AR-21 wait for it, and any later edit needs it again |
| `pipeline escape --to <room> --reason "<text>" [--trigger <id>]` (human) | an earlier room's artifact is wrong or missing — backward only |
| `pipeline resolve <ID> --as passed\|tradeoff --reason "<text>"` (human) | a `NeedsConsideration` to settle, a Should-fix to trade off, a `VIO-NNN` to settle |
| `pipeline upgrade <version\|latest>` (human, on an `infra/` branch) | a newer framework release is announced |
| an attestation file in `.pipeline/attestations/` (human) | a gate says it is missing or stale |

## 7. Reporting

After each gate: show the engine's `ValidationRun` report as it is (never restate a verdict differently), then your judgments, then what the human must do next.

## 8. What this skill will not do

- Edit `.pipeline/state/`, `.pipeline/runs/` or `.pipeline/evidence/` by hand — they are the engine's.
- Advance past a failed gate, trade off a Blocking failure, or accept "faster" as a reason.
- Change a rule to fit the code, or enforce a rule the profile turned off.

---

> **Install:** `pipeline setup` copies this skill into the host's `.claude/skills/`; the human's `pipeline upgrade` replaces it with the new version's copy. Don't edit the host copy — the drift check flags it.
