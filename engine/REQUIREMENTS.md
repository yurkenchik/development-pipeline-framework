> **Status:** approved by the owner 2026-12-07 · **E1–E5 built 2026-12-07** (90 tests) — awaiting owner validation.
> **Last updated at:** 2026-12-07 · **Gap G1 (engine) + G9 (branch model).** Specs it implements: [`ROOMS.md`](../milestones/07-orchestrator/ROOMS.md) · [`orchestrator-protocol.md`](../milestones/07-orchestrator/orchestrator-protocol.md) · [`ENFORCEMENT-LAYERS.md`](../ENFORCEMENT-LAYERS.md) · Milestone `CONSTRAINTS.md` files. Decisions: FW-DEC-10, 11, 30–34 in [`DECISIONS.md`](../DECISIONS.md).

# Pipeline Engine — Requirements

- **Feature Code:** `ENG`
- **Author / owner:** framework owner
- **Status:** approved
- **Last updated at:** 2026-12-07

---

## 0. Summary

The framework has its rules, gates, rooms and verdicts written down, but nothing makes them hold: a developer or an agent can still leave a stage, skip a gate, or claim a red run that never happened. The engine is the single program that owns a branch's pipeline state and answers every layer's question the same way — *which room are we in, may this be written, may we move, did this gate pass*. Harness hooks (G2), git hooks and CI (G7) and the `cl-pipeline` skill call it; none of them re-implements the pipeline.

**Out of scope for G1:** the Claude Code hooks that call the engine (G2), the missing mechanical validators (G6 — G1 only provides the slot they plug into), GitHub CI (G7), distribution (G10), tamper resistance of `.pipeline/` (open decision).

---

## 1. Business Requirements (`ENG-BR-NN`)

### ENG-BR-01: One authority for pipeline state
Every enforcement layer gets its answer from one engine and one state per branch, so the answer cannot differ by who asks.
- **Acceptance:** the room model, write table, ladder and verdict rules exist once (engine + its data files); hooks, CI and skills only call engine commands.
- **Tests:** `ENG-BR-01-E2E-TST-01`
- **Linked to:** FW-DEC-10

### ENG-BR-02: No way forward but a passed gate, no way back but a confirmed Escape
The run moves forward only when its room's gate and documentation pass are `GatePassed`; it moves back only through an Escape with a recorded reason. There is no skip command.
- **Acceptance:** no engine command changes the current room except `advance` (forward, gated) and `escape` (backward, reasoned).
- **Tests:** `ENG-BR-02-E2E-TST-01`
- **Linked to:** FW-DEC-08, FW-DEC-27

### ENG-BR-03: Runs wherever the host runs Node, with nothing to install
- **Acceptance:** the engine runs on Node ≥ 22.18 with zero npm dependencies and no build step, in a TypeScript or a Java host alike.
- **Tests:** `ENG-BR-03-E2E-TST-01`
- **Linked to:** FW-DEC-30

---

## 2. Technical / Functional Requirements (`ENG-FR-NN`)

### Slice E1 — State and room moves

### ENG-FR-01: Branch type decides the entry room and the ladder
`pipeline init` reads the current git branch. Its prefix sets the branch type, entry room and ladder (FW-DEC-31):

| Prefix | Entry | Ladder |
|--------|-------|--------|
| `feature/` | Requirements | Requirements → Design → Architecture → Testing → Final |
| `improvement/` | Requirements | Requirements → Design → Architecture → Testing → Final |
| `fix/` | Testing · Red | Testing → Final (first record = failing reproduction run, or `repro-impossible.md` — FW-DEC-18) |
| `test/` | Testing · Blue | Testing → Final (test paths only; no production writes in any mode) |
| `analysis/` | Requirements | Requirements → Design → Final (documents only, no code) |
| `infra/` | Architecture | Architecture → Final |

- **Acceptance:** each prefix yields its row; `main`, `development` and any other prefix are refused with the allowed list; a profile may replace a type's ladder only with a recorded reason, shown in `status`.
- **Tests:** `ENG-FR-01-UNIT-TST-01` (each prefix), `ENG-FR-01-UNIT-TST-02` (main/development/unknown refused), `ENG-FR-01-UNIT-TST-03` (profile override needs a reason)
- **Linked to:** FW-DEC-31, FW-DEC-32, ENG-BR-02

### ENG-FR-02: One state file per branch, written by the engine only
State lives in `.pipeline/state/<branch-slug>.json`: schema version, branch, type, ladder, current room, mode, slice, gate history, escapes, parked items, profile hash, history log. Writes are atomic (temp file + rename).
- **Acceptance:** a killed write never leaves a half file; an unknown schema version is refused, not guessed; a run on a branch without state tells the user to `init`.
- **Tests:** `ENG-FR-02-UNIT-TST-01` (round-trip), `ENG-FR-02-UNIT-TST-02` (atomic write), `ENG-FR-02-UNIT-TST-03` (unknown schema refused)
- **Linked to:** ENG-BR-01

### ENG-FR-03: The room model is one data file
`engine/data/rooms.json` holds the rooms and passes, the per-type ladders, the allowed moves (forward / backward), the write table per room and mode, and the always-writable and never-writable sets. It is the source the engine, the G2 hooks and CI read. `ROOMS.md` §2–3 point at it.
- **Acceptance:** the engine has no room names, moves or write rules hard-coded outside this file; a check confirms every room in `ROOMS.md` §1 exists in the file.
- **Tests:** `ENG-FR-03-UNIT-TST-01` (schema valid), `ENG-FR-03-UNIT-TST-02` (matches ROOMS.md §1)
- **Linked to:** ENG-BR-01, FW-DEC-25

### ENG-FR-04: `advance` is the only forward move
`pipeline advance` runs the current room's gate, then the documentation pass scoped to that room. Both `GatePassed` → the run enters the next room of the branch's ladder and shows that room's parked items first. Anything else → the room stays and the report says why.
- **Acceptance:** an open parked item for the room, an unresolved `NeedsConsideration`, or a Blocking `GateFailed` keeps the room; after an Escape, `advance` re-runs every gate from the Escape's target up to the room that was left, stopping at the first that does not pass.
- **Tests:** `ENG-FR-04-UNIT-TST-01` (pass moves), `ENG-FR-04-UNIT-TST-02` (fail stays), `ENG-FR-04-UNIT-TST-03` (open park blocks), `ENG-FR-04-UNIT-TST-04` (return re-runs in-between gates)
- **Linked to:** ENG-BR-02, FW-DEC-06, FW-DEC-27

### ENG-FR-05: `escape` moves backward only, with a reason
`pipeline escape --to <room> --reason "<text>" [--trigger <constraint-id>]` moves to an earlier room of the ladder and records `ESC-NNN · date · from → to · reason · trigger · returned on`. An approval whose document changed lapses (ENG-FR-20).
- **Acceptance:** a forward, same-room or off-ladder target is refused; a missing reason is refused; an Escape from Testing keeps the slice open, returning to Blue if its requirement changed during the Escape, else to its last mode. *That only the human runs it is held by G2 (the hook refuses it from the agent), not by the engine.*
- **Tests:** `ENG-FR-05-UNIT-TST-01` … `-TST-04`
- **Linked to:** ENG-BR-02, FW-DEC-27

### ENG-FR-06: `status` gives the re-entry banner
`pipeline status` prints the branch, room, mode, slice, entry date, a pending Escape return, parked items for this room, open `NeedsConsideration`, and the last gate result — the text the G2 session-start hook will print. `--json` gives the same data.
- **Acceptance:** output matches the banner shape in `ROOMS.md`; `--json` is stable and documented.
- **Tests:** `ENG-FR-06-UNIT-TST-01`, `ENG-FR-06-UNIT-TST-02`
- **Linked to:** ENG-BR-01

### Slice E2 — Parking

### ENG-FR-07: Parking looks forward only
`pipeline park "<item>" --for <room|roadmap>` records `PARK-NNN · raised in · belongs to · item · raised by · date`.
- **Acceptance:** a target that is the current or an earlier room is refused with "that is an Escape candidate"; `roadmap` is always allowed.
- **Tests:** `ENG-FR-07-UNIT-TST-01`, `ENG-FR-07-UNIT-TST-02`
- **Linked to:** FW-DEC-28

### ENG-FR-08: Parked items are resolved before their room's gate
`pipeline park take PARK-NNN` and `pipeline park drop PARK-NNN --reason "<text>"`, only while the item's room is current. At Final, items bound for `roadmap` or for a room not in this ladder are appended to `ROADMAP.md`.
- **Acceptance:** the gate fails while any item for the room is open; a drop without a reason is refused; nothing parked disappears silently.
- **Tests:** `ENG-FR-08-UNIT-TST-01` … `-TST-03`
- **Linked to:** FW-DEC-28

### Slice E3 — Write permission

### ENG-FR-09: `can-write` answers "may this path be written now?"
`pipeline can-write <path> [--json]` decides from the room / mode row of `rooms.json`, the profile's docs home and test / production globs, the frozen earlier-room fragments, the always-writable set and the never-writable set (`.pipeline/state/**`, `.pipeline/attestations/**`, test-run records). Reading is never asked.
- **Acceptance:** exit 0 = allowed, exit 1 = refused with the rule that refused it; each row of `ROOMS.md` §2 has an allowed and a refused case.
- **Tests:** `ENG-FR-09-UNIT-TST-01` … one per room / mode row
- **Linked to:** FW-DEC-03, FW-DEC-26

### ENG-FR-10: A test edit in Green sends the slice back to Blue
In Green, `can-write` refuses test paths. If a test of the slice changed anyway (a human edit, another agent), the next `pipeline test` detects it — a hash of the slice's test files against the red run's — and moves the slice to Blue.
- **Acceptance:** any byte change to a slice test file between the red run and a green capture → Blue, recorded in history.
- **Tests:** `ENG-FR-10-UNIT-TST-01`, `ENG-FR-10-UNIT-TST-02`
- **Linked to:** FW-DEC-15

### Slice E4 — Gate runner

### ENG-FR-11: Constraints become a machine-readable manifest
`engine/tools/build-constraints.ts` parses every milestone's `CONSTRAINTS.md` (heading blocks and the Should-fix / Hardening table) into `constraints.json`: ID, milestone, severity, title, cited rules, check kinds, layer. `--check` fails when the manifest is stale or when a rule of a milestone is not cited exactly once.
- **Acceptance:** all current constraint files parse; the "every rule in exactly one gate" property is re-verified on every build.
- **Tests:** `ENG-FR-11-UNIT-TST-01` … `-TST-03`
- **Linked to:** FW-DEC-04, FW-DEC-05

### ENG-FR-12: Each check kind has one evaluator
- **mechanical:** a registered validator for the constraint; **none registered → `NeedsConsideration · validator not built`** (FW-DEC-33). G6 fills the registry.
- **evidence:** the required record exists under `.pipeline/evidence/<branch>/<stage>/` with the required shape.
- **attestation:** the human-only record exists under `.pipeline/attestations/<branch>/<stage>/` and, for an approval, matches the approved document's content (ENG-FR-20). An older run's hand-written approval file must be newer than the last change that run made to the document.
- **judgment:** reads the agent's recorded judgment (`pipeline judge <ID> --pass` or `--concern "<text>"`); a concern → `NeedsConsideration`; **no judgment recorded → `NeedsConsideration · not judged`** (FW-DEC-34).
- **Acceptance:** each kind yields only the verdicts `ENFORCEMENT-LAYERS.md` §5 allows it — judgment never `GateFailed`.
- **Tests:** `ENG-FR-12-UNIT-TST-01` … one per kind
- **Linked to:** FW-DEC-02, FW-DEC-33, FW-DEC-34

### ENG-FR-13: Verdict and resolution rules
`pipeline resolve <ID> --as passed|tradeoff --reason "<text>"` writes the human's resolution to the attestations folder. The gate passes when no Blocking constraint is `GateFailed`, no `NeedsConsideration` is open, and every Should-fix `GateFailed` is fixed or traded off. Hardening never gates. Disabled rules report `n/a (disabled)`, later ones `n/a (later milestone)`.
- **Acceptance:** a trade-off on a Blocking `GateFailed` is refused; a trade-off without a reason is refused. *That only the human resolves is held by G2.*
- **Tests:** `ENG-FR-13-UNIT-TST-01` … `-TST-05`
- **Linked to:** FW-DEC-06, FW-DEC-07

### ENG-FR-14: Every gate run leaves a report
The `ValidationRun::<Milestone>` report, in the exact format of `ENFORCEMENT-LAYERS.md` §5, is written to `.pipeline/runs/<branch>/<timestamp>-<milestone>.txt` (+ `.json`) and summarised in the state's gate history.
- **Acceptance:** report text matches the §5 example layout for the same inputs.
- **Tests:** `ENG-FR-14-UNIT-TST-01`
- **Linked to:** ENG-BR-01

### Slice E5 — Run start and test runs

### ENG-FR-15: `ValidationRun::RunStart` guards every run
`init` parses `pipeline.profile` (§1 host inputs, §2 milestones, §3 rule-sets, §4 overrides) and runs `RS-*`. Not `GatePassed` → no room opens. A changed profile (hash) re-runs RunStart and every gate already passed on the next `advance`.
- **Acceptance:** an unknown rule ID, a disabled Blocking rule without sign-off, or a missing toggle fails RunStart.
- **Tests:** `ENG-FR-15-UNIT-TST-01` … `-TST-04`
- **Linked to:** FW-DEC-13

### ENG-FR-16: Slices and test-run capture
In Testing: `pipeline slice start <REQ-ID>` opens one slice (one requirement, FW-DEC-17) — only one at a time, and only for an ID defined in the requirements doc. `pipeline test` runs the profile's **slice test command** (new profile field, with a `{slice}` placeholder, e.g. `npx vitest run -t {slice}` / `./gradlew test --tests "*{slice}*"`) and, for Green exit, the **full-suite command**. It records exit status, output tail, `HEAD`, timestamp and test-file hashes in `.pipeline/evidence/<branch>/testing/runs/` (git-ignored, FW-DEC-16) and moves the mode:

| Mode | Captured run | Next |
|------|--------------|------|
| Blue | slice failing | Red recorded → Green |
| Blue | slice passing | stays Blue — "passes before implementation; not a red run" |
| Green | slice passing **and** full suite passing | slice done |
| Green | anything else | stays Green |
| Alignment | full suite passing | alignment done (coverage-set diff = G6 → `NeedsConsideration`) |

- **Acceptance:** production paths stay refused until a red record exists for the slice; `slice done` only after an all-green record.
- **Tests:** `ENG-FR-16-UNIT-TST-01` … one per table row
- **Linked to:** FW-DEC-15, FW-DEC-16, FW-DEC-17

### ENG-FR-17: A `fix/` branch starts from its reproduction
On a `fix/` branch the first run record must be a failing reproduction run, or `.pipeline/attestations/<branch>/testing/repro-impossible.md` must exist. Until then production paths are refused.
- **Acceptance:** neither present → production write refused and Testing gate `GateFailed` (TS-02).
- **Tests:** `ENG-FR-17-UNIT-TST-01`, `ENG-FR-17-UNIT-TST-02`
- **Linked to:** FW-DEC-18

### Cross-cutting

### ENG-FR-18: Command-line contract
Invoked as `node <framework>/engine/src/cli.ts <command>` (a `pipeline` shim is G10). Every command takes `--root <host>` (default: git top-level) and `--json`. Exit codes: `0` done / allowed / passed, `1` refused / not passed, `2` usage or configuration error.
- **Acceptance:** documented in `engine/README.md`; every command honours the three codes.
- **Tests:** `ENG-FR-18-UNIT-TST-01`

### ENG-FR-19: The engine follows the framework's own TypeScript rules
Layered (domain → application → infrastructure → CLI), OOP composition (ARC-166), one type per file (FMT-094), interfaces in their own files (ARC-165), `Array<T>` (FMT-091), braced bodies (FMT-092), only type syntax Node can strip (no `enum`, no parameter properties, no `namespace`). Tests with `node:test`, each test citing its `ENG-…-TST-NN` ID.
- **Acceptance:** the framework's TS enforcement configs pass on `engine/`.
- **Tests:** `ENG-FR-19-INT-TST-01`
- **Linked to:** FW-DEC-30

### ENG-FR-20: `approve` records the human's approval of a room's document
`pipeline approve [--note "<text>"]` approves the room's document — named per room in `rooms.json`: Design `system-design.md` (SD-02), Architecture `ARCHITECTURE.md` (AR-21) — in every workspace the run changed. It shows the document's one-way decisions and, when an earlier approval lapsed, the diff since the approved version, then reads y/n from the terminal. "y" writes `.pipeline/attestations/<branch>/<stage>/approval.json`: constraint, each document's path and git blob hash, the decisions shown, the note, the time.
- **Acceptance:**
  - refused in any other room, with no document, with an uncommitted document, without a terminal, and from the agent; there is no flag that answers for the human;
  - the gate compares content, not time: an edit fails it, and restoring the approved content passes it again;
  - only documents the approval lists or the run itself changed are compared, a finished run's as they were at the end of its range (B9);
  - an unchanged document is not approved twice;
  - a run with only the old hand-written file is checked the old way;
  - CI lists every approval for the reviewer. *That only the human approves is held by G2.*
- **Tests:** `ENG-FR-20-UNIT-TST-01` … `-TST-07`, `ENG-FR-20-E2E-TST-01`, `B9-UNIT-TST-01`, `B9-E2E-TST-01`
- **Linked to:** FW-DEC-20, FW-DEC-39, FW-DEC-45

---

## 3. Points settled with the owner (2026-12-07)

| # | Point | Settled |
|---|-------|---------|
| OP-1 | ROOMS / Milestone 5 say Blue → Red on *any* capture, then Red → Green on a *failing* one. A failing capture already is the red run. | Accepted: one failing capture in Blue records Red and opens Green (ENG-FR-16 table). |
| OP-2 | The engine can't tell a human from the agent. | Accepted: human-only commands (`approve`, `escape`, `resolve`, attestation writes) are held by G2 hooks; until G2, they are trusted. |
| OP-3 | Two new profile fields: slice test command and full-suite command. | Accepted: added to the profile template §1. |

---

## 4. Delivery order

E1 → E2 → E3 → E4 → E5, each slice tests-first, each paused for owner validation before the next. Nothing is committed until the framework repo is reconciled with the GitHub copy.
