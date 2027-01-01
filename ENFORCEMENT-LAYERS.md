> **Status:** framework contract — the four enforcement layers every constraint is assigned to.
> **Last updated at:** 2027-01-01 · **Read** [`README.md`](./README.md) and [`MILESTONES.md`](./MILESTONES.md) first. Mechanical validators: [`enforcement/README.md`](./enforcement/README.md).

# Enforcement Layers

A rule written in Markdown is *knowledge*. A rule assigned to a layer that can actually stop the work is a *constraint*. This document defines the **four layers** the framework enforces through, what each one can and cannot guarantee, and how a constraint is placed on them.

Integrating this framework is a **conscious commitment to a strict pipeline**. It targets engineers who already work by a disciplined personal process and want one entry point that holds it together — not a lenient mode that warns and lets the work through. There is no "skip for speed": every way out of a stage is either a passed gate or a recorded, auditable escape.

> **Iron Law**
> ```
> A CONSTRAINT IS ONLY AS STRONG AS THE LAYER THAT HOLDS IT.
> NO BLOCKING RULE MAY REST ON AN ADVISORY OR BEST-EFFORT LAYER ALONE.
> ```

---

## 1. The four layers

```
   strongest ────────────────────────────────────────────────────────────► weakest
 ┌───────────────────┐ ┌───────────────────┐ ┌───────────────────┐ ┌───────────────────┐
 │ 1 · HARNESS HOOKS │ │ 2 · GIT HOOKS + CI│ │ 3 · DRIFT         │ │ 4 · SKILLS /      │
 │                   │ │                   │ │     DETECTION     │ │  ROOM INSTRUCTIONS│
 │ blocks the AGENT  │ │ blocks the CHANGE │ │ flags the         │ │ guides the work   │
 │ at action time    │ │ at commit / merge │ │ CONVERSATION      │ │ inside a stage    │
 │                   │ │                   │ │                   │ │                   │
 │ hard              │ │ hard (CI)         │ │ best-effort       │ │ advisory          │
 │ agent-specific    │ │ agent-agnostic    │ │ probabilistic     │ │ the model may     │
 │                   │ │                   │ │                   │ │ ignore it         │
 └───────────────────┘ └───────────────────┘ └───────────────────┘ └───────────────────┘
   deterministic          deterministic          semantic              instructional
```

| # | Layer | Mechanism | Strength | Acts on | Agent-agnostic |
|---|-------|-----------|----------|---------|:--------------:|
| 1 | **Harness hooks** | Code the agent harness runs on every tool call / prompt / stop (Claude Code `PreToolUse`, `UserPromptSubmit`, `Stop`), outside the model | **Hard** — the model cannot skip it | Agent actions | no |
| 2 | **Git hooks + CI** | Pre-commit / pre-push hooks (feedback) and the CI `pipeline-rules:` gate (authority) | **Hard at CI** — git hooks are bypassable (`--no-verify`), CI is not | The change itself | **yes** |
| 3 | **Drift detection** | A classifier over the conversation: does this message belong to the current stage? | **Best-effort** — semantic judgment is never exact | What is being discussed | no |
| 4 | **Skills / room instructions** | Prompts loaded per stage (`cl-pipeline`, room briefs, judgment rules) | **Advisory** — instructions, not barriers | How work is done inside a stage | no |

---

## 2. Each layer in detail

### Layer 1 — Harness hooks

- **What it holds:** what the agent may *do* right now. A write outside the current stage's allowed paths is refused (no `src/**` while requirements are open); the current stage is injected into every prompt; the pipeline's own state (`.pipeline/`) is unwritable by the agent.
- **Why it is hard:** the harness executes the hook, not the model. No phrasing, persuasion, or "just this once" reaches it.
- **Limit:** it only binds the agent it is installed in. A human editing files directly, or a different agent, is not stopped here — that is Layer 2's job.
- **Never rely on it for:** the final verdict on a change. It prevents; it does not certify.

### Layer 2 — Git hooks + CI

- **What it holds:** what a change may *contain* and *in what order* — no code without an approved spec ID, tests that precede and trace to the code they cover, layering (ArchUnit / dependency-cruiser), formatting, secrets, and every gate re-checked from the recorded pipeline state.
- **Why it is hard:** CI runs on the server against every change, whoever or whatever produced it. **This is the authority.** Git hooks are its fast local echo — useful feedback, bypassable, therefore never the authority (the [`enforcement/`](./enforcement/README.md) Iron Law: *hooks are feedback; CI is the authority*).
- **Limit:** it sees results, not intent — it acts after the fact, at commit / merge time.
- **This is the floor:** with any agent, or none, Layer 2 still holds. Every Blocking constraint must be reachable here or in Layer 1.

### Layer 3 — Drift detection

- **What it holds:** focus. It flags a message that belongs to a different stage than the active one — e.g. architectural reasoning while requirements are still open.
- **Why it is only best-effort:** "is this architecture talk?" is a semantic judgment. It will have false positives and false negatives.
- **Limit:** it can catch, redirect, and record drift; it cannot *prove* compliance.
- **Never rely on it for:** a Blocking rule. If a drift matters enough to block, the blocking is done by Layer 1 (the artifact cannot be written) or Layer 2 (the change cannot merge) — Layer 3 only makes it visible early.

### Layer 4 — Skills / room instructions

- **What it holds:** quality *inside* a stage — how to run sharp questions, how to negotiate a requirement, which judgment rules apply, what a good artifact looks like.
- **Why it is advisory:** it is a prompt. The model follows it by choice and can be argued out of it.
- **Limit:** it never decides whether work may proceed.
- **Never rely on it for:** any constraint at all. It is guidance layered over constraints held elsewhere.

---

## 3. Placing a constraint

Every constraint is assigned to the **strongest layer able to hold it**, plus any weaker layers that give earlier feedback.

```
Can a deterministic check decide it from an agent action?   ── yes ──► Layer 1 (+ Layer 2 as authority)
                     │ no
Can a deterministic check decide it from the change?        ── yes ──► Layer 2
                     │ no
Is it about what is being discussed, not produced?          ── yes ──► Layer 3 (+ a Layer 1/2 backstop if Blocking)
                     │ no
It is guidance on how to do the work well                   ────────► Layer 4
```

| Severity | Must be held by | May also surface in |
|----------|-----------------|---------------------|
| **Blocking** | Layer 1 and/or Layer 2 | 3, 4 |
| **Should-fix** | Layer 2 (fix-or-waive recorded) or Layer 1 | 3, 4 |
| **Hardening** | any layer | — |

**Examples.**

| Constraint | Held by | Earlier signal from |
|------------|---------|---------------------|
| No production code while requirements are open | 1 (write refused) · 2 (merge refused without approved spec IDs) | 3 (code talk flagged) · 4 (room brief) |
| A failing test exists before the code it covers | 2 (test-before-code order + recorded red run) · 1 (only test paths writable in the red step) | 4 |
| Domain imports no infrastructure | 2 (ArchUnit / dependency-cruiser) | 1 (import check on write) · 4 |
| Architecture reasoning during requirements | 3 (flagged) — backstopped by 1/2 on the artifacts it would produce | 4 |
| How to phrase a sharp question | 4 | — |

---

## 4. One engine behind all four

The layers do not each re-implement the pipeline. They are **four entry points into one engine** that owns the pipeline state (current stage, history, gate results, escapes): harness hooks ask it *"may the agent do this now?"*, git hooks and CI ask *"may this change pass?"*, drift detection asks *"does this belong to the current stage?"*, and room instructions are loaded from it. One state, one set of answers, whichever layer asks.

Decisions built on this contract (engine, rooms, escape, parking, verdicts) are recorded in [`DECISIONS.md`](./DECISIONS.md). The room model — write tables, Escape, parking, and the drift-detection contract — is specified in [`milestones/07-orchestrator/ROOMS.md`](./milestones/07-orchestrator/ROOMS.md); room briefs live in [`rooms/`](./milestones/07-orchestrator/rooms/README.md).

---

## 5. Verdicts and the validation run

Each milestone owns its constraints in `milestones/<NN>-<name>/CONSTRAINTS.md`; the engine runs them as **`ValidationRun::<Milestone>`** (e.g. `ValidationRun::RequirementsCompliance`). Every constraint ends in one verdict:

| Verdict | Meaning | Produced by |
|---------|---------|-------------|
| **GatePassed** | The constraint holds | any check kind, or a human resolving a `NeedsConsideration` |
| **GateFailed** | A deterministic check proved a violation | `mechanical`, `evidence`, `attestation` — **never** `judgment` |
| **NeedsConsideration** | The AI suspects a problem it cannot prove — a suggestion, not a finding | `judgment` only |
| **TradeOffApplied** | A human consciously accepted a deviation; the reason is recorded | human only |

**Resolution rules.**

- **NeedsConsideration does not block, but cannot be ignored.** — The stage cannot advance until the human resolves it as `GatePassed` ("the AI is wrong") or `TradeOffApplied` ("accepted, because …"). The AI stays advisory; the human decision is the constraint.
- **TradeOffApplied always carries a reason**, stored in the attestations folder and surfaced in CI and the pull request.
- **A Blocking `GateFailed` cannot be traded off** — it is fixed, or the rule is disabled through `pipeline.profile` with recorded sign-off (ISO-067). A Should-fix `GateFailed` may be fixed or `TradeOffApplied`. Hardening never gates.

**The run report** (one per run, written to `.pipeline/runs/<branch>/`):

```
ValidationRun::RequirementsCompliance   branch=feature/news-feed   stage=Requirements
 RC-01  one source of truth                  mechanical   L2      GatePassed
 RC-05  acceptance is testable               judgment     L3/4    NeedsConsideration  NEWS-FR-04: "fast" has no threshold
 RC-06  no open question left unresolved     evidence     L2      GateFailed          open-questions.md missing
 RC-09  ≥2 re-validation rounds              evidence     L2      GateFailed          NEWS-BR-02: 1 round
VERDICT: GateFailed (2 Blocking) · 1 NeedsConsideration open  →  stage stays at Requirements
```

Rules not yet evaluable at this milestone (their `earliest_milestone` is later) are reported `n/a (later milestone)` — never as passed.
