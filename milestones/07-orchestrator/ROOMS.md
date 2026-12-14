> **Status:** spec — the room model the engine (G1) and harness hooks (G2) implement. Its machine-readable form is [`engine/data/rooms.json`](../../engine/data/rooms.json) (rooms, passes, branch-type ladders); the engine reads only that file. Until G2, `cl-pipeline` follows this spec by hand.
> **Last updated at:** 2026-11-17 · **Milestone 7 · Orchestrator.** Decisions: FW-DEC-03, 08, 09, 15, 25–29 in [`DECISIONS.md`](../../DECISIONS.md). Layers: [`ENFORCEMENT-LAYERS.md`](../../ENFORCEMENT-LAYERS.md).

# Rooms, Escape, and Parking

A pipeline run is always **in exactly one room**. The room decides what may be **written** now; it never limits what may be **read** (FW-DEC-03). You leave a room forward only through its gate, or backward through a confirmed Escape. Ideas that belong to a later room are parked, not lost.

> **Iron Law**
> ```
> ONE ROOM AT A TIME. FORWARD ONLY THROUGH A PASSED GATE. BACKWARD ONLY THROUGH AN ESCAPE THE HUMAN CONFIRMED.
> AN EARLIER ROOM'S ARTIFACTS ARE FROZEN — TO CHANGE THEM, GO BACK TO THAT ROOM.
> ```

---

## 1. Rooms and passes (FW-DEC-25)

**A room is a milestone stage.** It is where work happens. A **pass** is a closing check between rooms: nothing new is designed in it.

| # | Kind | Name | Milestone | Brief | Gate |
|---|------|------|-----------|-------|------|
| 0 | check | Run start | 7 | — | `ValidationRun::RunStart` |
| 1 | room | **Requirements** | 1 | [`rooms/requirements.md`](./rooms/requirements.md) | `ValidationRun::RequirementsCompliance` |
| 2 | room | **Design** | 2 | [`rooms/design.md`](./rooms/design.md) | `ValidationRun::SystemDesign` |
| 3 | room | **Architecture** | 3 | [`rooms/architecture.md`](./rooms/architecture.md) | `ValidationRun::Architecture` |
| 5 | room | **Testing** — modes Blue · Red · Green · Alignment | 5 | [`rooms/testing.md`](./rooms/testing.md) | `ValidationRun::Testing` |
| 4 | pass | **Documentation** — after every room's gate; in full after Testing | 4 | [`rooms/documentation.md`](./rooms/documentation.md) | `ValidationRun::DocumentationMaintenance` |
| 6 | pass | **Final check** — re-runs every gate on the final state | 6 | — | `ValidationRun::PipelineRules` |

```
RunStart ─► Requirements ─► (Docs) ─► Design ─► (Docs) ─► Architecture ─► (Docs) ─► Testing ─► (Docs full) ─► Final
               ▲                        │  ▲                  │  ▲                    │
               └──────── Escape ────────┘  └───── Escape ─────┘  └────── Escape ──────┘     (any earlier room)
```

**The names from the original idea map onto these rooms.** The *Projection room* is the Requirements room's business-analysis work (actors, use cases, scenarios). The *Decision-making room* is not a separate room: decisions are taken in every room and recorded as `DECISIONS.md` rows. The *Architectural room* is the Architecture room.

---

## 2. What each room may write

The engine checks every write against this table (Layer 1, before the write happens) and CI checks the branch diff against the room history (Layer 2). Paths come from `pipeline.profile` §1: **docs home**, **test paths**, **production paths**. **Other paths** means everything else (build files, CI config, tooling).

| Room / mode | May write | Refused |
|-------------|-----------|---------|
| **Requirements** | `BUSINESS_ANALYSIS`, `REQUIREMENTS`, `CONTEXT` | test, production, other paths · `core-design`, `happy-path`, `ARCHITECTURE` |
| **Design** | `core-design`, `happy-path`, design inventory, `adr/` | test, production, other paths · `ARCHITECTURE` · earlier rooms' fragments |
| **Architecture** | `ARCHITECTURE`, `adr/` · production paths for the **skeleton only** (folders, port interfaces, composition root, no behaviour) · other paths (build setup) | test paths · earlier rooms' fragments |
| **Testing · Blue / Red** | test paths | production paths · earlier rooms' fragments |
| **Testing · Green** | production paths · other paths | test paths — **any** write to a test of the slice sends it back to Blue (FW-DEC-15) |
| **Testing · Alignment** | test + production + other paths | earlier rooms' fragments |
| **Documentation pass** | the fragments the closed room was due to leave + the workspace README ([M4 §2](../04-documentation-maintenance/CONSTRAINTS.md#2-what-each-milestone-must-leave)) | everything else |
| **Final check** | nothing (evidence only) | everything |

**Writable in every room:** `DECISIONS.md` rows, `BLOCKERS.md`, the workspace README's `History` line, and the room's own evidence folder `.pipeline/evidence/<branch>/<stage>/`.

**Never writable by the agent, in any room:** `.pipeline/attestations/**` (human only), `.pipeline/state/**` and test-run records (engine only), `.claude/settings.json` and `.claude/settings.local.json` (human or `pipeline hooks install` — the hooks that hold Layer 1 live there, HK-FR-09).

**Earlier rooms' artifacts are frozen (FW-DEC-26).** Design may read `REQUIREMENTS.md` but not change it. If Design shows that a requirement is wrong, that is an Escape to Requirements, not an edit.

**One exception.** The Testing room and its documentation pass update `REQUIREMENTS.md` **status and coverage columns only**. Layer 1 can only see the file, not the column. So CI checks that nothing else in the file changed. This is a validator to build.

**Known weak spot.** In the Architecture room "skeleton, no behaviour" is a judgment (`NeedsConsideration` in `AR-*`), not a write-time check. Layer 1 lets production paths through there.

---

## 3. Moving between rooms

### 3.1 Forward — only through the gate

`pipeline advance` runs the room's gate. If the gate passes, it then runs the documentation pass for that room. If both are `GatePassed`, the run moves to the next room. Nothing else changes the current room. There is no skip, and no forward Escape (FW-DEC-08).

### 3.2 Backward — Escape (FW-DEC-27)

An Escape is used when the current room shows a gap in an **earlier** room. Example: Architecture finds a requirement that was never written.

| Step | Who | What |
|------|-----|------|
| 1. Propose | the agent or the human | Names the target room, the reason, and the finding that triggered it, e.g. "AR-07 finding: no requirement covers editor approval". |
| 2. Confirm | **the human only** | `pipeline escape --to <room> --reason "<text>"`, typed by the human. The harness hook refuses this command from the agent. In manual mode, the human writes `.pipeline/attestations/<branch>/escapes/ESC-NNN.md`. |
| 3. Work | both | The run is now in the target room, with that room's write table. |
| 4. Return | engine | `pipeline advance` re-runs every gate from the target room up to the room that was left, plus each documentation pass on the way. An earlier artifact changed, so every later gate is re-checked against it. Attestations older than the artifact they attest become stale and must be renewed, e.g. the architecture approval (ARC-171). |

**Escape from Testing in the middle of a slice:** the slice stays open. When you come back, it goes back to **Blue** if its requirement changed during the Escape. If not, it resumes in its last mode.

**Escape record**, in run-state §6: `ESC-NNN · date · from → to · reason · trigger · confirmed by · returned on`.

**Changing the profile is not an Escape.** It re-runs `ValidationRun::RunStart`, which re-resolves the active rules, and then every gate already passed is run again.

---

## 4. Parking (FW-DEC-28)

**Parking is for ideas that look forward. Escape is for gaps that look backward.**

- An idea that belongs to a **later** room is parked. Example: a database choice raised during Requirements.
- A gap in an **earlier** room is never parked. Example: a missing requirement noticed during Architecture. That is an Escape candidate.

| Step | What |
|------|------|
| Park | Anyone may park, the agent included: `pipeline park "<item>" --for <room>`. In manual mode, add a row to run-state §5. Record: `PARK-NNN · raised in · belongs to · item · raised by · date`. The current room's work continues; nothing is acted on. |
| Surface | When a room opens, the engine shows its parked items first. |
| Resolve | Each parked item for a room is **taken** (turned into that room's work) or **dropped with a reason**, before that room's gate can pass. An item left open fails the gate. |
| Leftovers | At Final check, an item that belongs to no room in this run (a later version, post-launch) goes to `ROADMAP.md`. Nothing is lost silently. |

---

## 5. Drift detection — the Layer 3 contract (FW-DEC-29)

Drift detection keeps the **conversation** inside the room. The write table (§2) keeps the **files** inside the room.

- **Room awareness.** At every prompt, the harness puts the current room, its mode, and the brief's "Belongs here / Belongs elsewhere" lines into the agent's context. The agent always knows the room, even in a long session. This delivery is deterministic. Following it is not.
- **What counts as drift:** **deciding or producing** something that belongs to another room. Example: choosing aggregates while requirements are open, or writing code while in Design. **Reading and asking to understand is never drift.** Example: checking what the database supports so a technical requirement can be written.
- **The response is one line, never a block:** *"This is Architecture material. Park it as PARK-004?"* Then back to the current room's work.
- **Logged.** Each flag adds a line to run-state History, so a run's drift count is visible.
- **Never the only guard.** If the drift would produce a later room's artifact, §2 refuses the write (Layer 1), and CI refuses the merge (Layer 2).

---

## 6. Room brief format

Every brief in [`rooms/`](./rooms/) has the same sections, so the engine can load it and the harness can inject it:

| Section | Holds |
|---------|-------|
| Purpose | One sentence: what the room exists to settle. |
| Enter with | What must be true or present to enter. |
| Writes / Refused | That room's row from §2, with concrete file names. |
| Human-only steps | What the human must do; the agent may draft but never sign. |
| How to work | Links to the milestone's guides. |
| Belongs here / Belongs elsewhere | Drift signals: typical statements for this room, and typical statements for later rooms. |
| Exit | The gate and the documentation pass. |

---

## 7. Who holds what

| Rule | Layer 1 (harness) | Layer 2 (git + CI) | Layer 3 (drift) | Layer 4 (brief) |
|------|-------------------|--------------------|-----------------|-----------------|
| Write table (§2) | refuse the write | diff vs. room history; `REQUIREMENTS.md` column check | — | states it |
| Forward only through the gate | `advance` is the only forward move | merge needs every gate `GatePassed` | — | states it |
| Escape confirmed by the human | `escape` refused from the agent | escape record present for each backward move | proposes Escapes | states it |
| Parked items resolved before gate | gate refuses | gate result in CI | proposes parks | lists them |
| Conversation stays in the room | room injected at every prompt | — | flags drift | drift signals |
