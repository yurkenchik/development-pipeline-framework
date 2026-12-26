> **Status:** G1 built — slices E1 (state and room moves), E2 (parking), E3 (write permission), E4 (gate runner), E5 (run start and test runs). Awaiting owner validation; nothing committed. Requirements: [`REQUIREMENTS.md`](./REQUIREMENTS.md).
> **Last updated at:** 2026-12-07 · **Gap G1.** Decisions: FW-DEC-10, 30–34 in [`../DECISIONS.md`](../DECISIONS.md).

# Pipeline Engine

The one program that owns a branch's pipeline state. Hooks (G2), CI (G7) and the `cl-pipeline` skill ask it; none of them re-implements the pipeline (ENG-BR-01).

TypeScript run directly by Node ≥ 22.18 — no build, no dependencies (FW-DEC-30).

## Run it

```bash
node <framework>/engine/src/cli/cli.ts <command> [--root <host>] [--json]
```

`--root` defaults to the git top-level of the working directory. A `pipeline` shim comes with distribution (G10).

| Command | Does | Built in |
|---------|------|----------|
| `init` | Creates the run on the current branch (the prefix, or a profile ladder override, picks the ladder — FW-DEC-31) and runs `ValidationRun::RunStart`. Not passed → exit 1, the run exists but **no room is open**: only `pipeline.profile` and the run-start evidence are writable | E1 · E5 |
| `status` | The re-entry banner: room, mode, slice, pending return, parked, open items, last gate | E1 |
| `advance` | Refused while anything outside `.pipeline/` is uncommitted (CI-FR-14). Not open yet → re-runs RunStart. Profile changed → RunStart + every gate already passed, again. Then: open parked items fail the room; the room's gate, then its documentation pass; both `GatePassed` → next room. After an Escape, re-runs every gate back up to the room that was left | E1 · E4 · E5 |
| `escape --to <room> --reason "<text>" [--trigger <id>]` | Refused while anything outside `.pipeline/` is uncommitted (CI-FR-14). Backward only, inside the ladder, with a reason (human-only: held by G2) | E1 |
| `park "<item>" --for <room\|roadmap> [--by human\|agent]` | Records `PARK-NNN` for a later room or the roadmap; the current or an earlier room is refused (Escape candidate) | E2 |
| `park take PARK-NNN` · `park drop PARK-NNN --reason "<text>"` | Only while the item's room is open. Open items fail that room's gate before it runs. At Final, roadmap items and items for rooms outside the ladder are appended to `ROADMAP.md` (host root until E5 supplies the docs home) | E2 |
| `can-write <path>` | May this path be written now? Exit 0 allowed / 1 refused; `--json` gives `{path, allowed, category, reason}` for the G2 hook. Decided from `rooms.json` (write table, fragment owners, always / never writable) and `pipeline.profile` §1 (docs home, test and production globs) | E3 |
| `hook pre-tool-use [--root <host>]` | The Claude Code PreToolUse hook (G2). Reads the harness JSON on stdin. Write / Edit / MultiEdit / NotebookEdit → the write guard: `can-write`, plus no run yet → `pipeline.profile` only; `main` / `development` / unknown prefix → nothing in the host. Bash → `approve` / `escape` / `resolve` refused however spelled (human only), otherwise the working tree is snapshotted. Exit 0 lets the call through, exit 2 blocks it with the reason; anything it can't answer is blocked | H1, H2 |
| `hook post-tool-use [--root <host>]` | The Claude Code PostToolUse hook for Bash (G2). Compares the tree with the before-snapshot; every changed path the room refuses becomes `VIO-NNN` in the run (nothing is reverted) and is reported to the agent with exit 2. An open violation refuses `advance`; the human settles it with `resolve VIO-NNN --as passed --reason "<text>"` | H2 |
| `hook session-start [--root <host>]` | The Claude Code SessionStart hook (G2). Returns `additionalContext`: the `status` banner, the room brief's purpose, the drift rule and the human-only rule. No work branch / no run → what the human does next. An engine error is shown in the context, never hidden | H3 |
| `hook user-prompt-submit [--root <host>]` | The Claude Code UserPromptSubmit hook (G2). Every prompt gets room · mode · slice, parked items for the room, open items, violations, the drift count and the brief's "Belongs here / Belongs elsewhere" table. Kept under 10,000 characters: the table is trimmed first, the room line never | H3 |
| `drift "<summary>" --belongs <room>` | The agent logs a drift flag it raised (FW-DEC-29): a `drift` history line; `status` shows the count. Never moves the run, never blocks | H3 |
| `hooks install [--check]` | Merges the four hook entries (SessionStart, UserPromptSubmit, PreToolUse on `Write\|Edit\|MultiEdit\|NotebookEdit\|Bash`, PostToolUse on `Bash`) into the host's `.claude/settings.json`, keeping every other setting and hook; idempotent; refuses a file it can't parse. `--check` exits 1 when an entry is missing, points at another engine, or `disableAllHooks` is on. RunStart's RS-06 runs the same check. `.claude/settings*.json` are never-writable by the agent. With the shim (`.pipeline/bin/pipeline`) the entries run the shim instead of this machine's engine, and `--check` names old machine-path entries to migrate (DST-FR-05) | H4 · D2 |
| `ci [--branch <name>] [--base <ref>] [--cache <file>] [--in-progress]` | The CI verdict (G7): the run is committed and at Final, no open violation; the history checks (moves replay, each commit inside its room, tests before production in Testing, `Docs-Impact` trailers, the full suite green on every commit, human records listed); RunStart and the Final check re-run in CI mode (recorded verdicts aren't trusted); generated files current. Writes nothing into the host. Exit 0 passed (or `main` / `development`) / 1 failed / 2 config error `--in-progress` (pre-push): an unfinished run is not a failure — history checked, gates wait for Final | C1 · C2 · C3 |
| `ci … --json` | Same verdict as JSON; failed checks carry `reportText` (what the GitHub wrapper prints) | C4 |
| `check [--json]` | Audits every run in the tree: completed runs in full (a merged feature broken later is caught), unfinished ones up to the rooms they passed, read-only. Pre-push runs it after `ci --in-progress` | SKL S1 |
| `setup <repository> <version\|latest>` | Wires the host to a framework version, copied from that version: shim, `.pipeline/framework.lock`, profile Framework ref row, skills, registry snapshot, then both hook installs through the shim. Once per host | D3a |
| `upgrade <version\|latest>` | Moves the host to another version on a clean `infra/` branch with no run; shows How to apply / Compatibility of every version passed over first | D3a |
| `notices [--refresh]` | Is a newer framework release out? Names it, counts breaking releases, one summary line per newer release. Checked at most once a day per machine; session start, `status` and `ci` show the same notice; never blocks | D3b |
| `githooks install [--check]` | With the shim: writes committed `.githooks/` calling the shim and sets `core.hooksPath=.githooks`, removing an old `.git/pipeline-hooks/` (DST-FR-06). Without it: `.git/pipeline-hooks/` naming this machine's engine. Either way pre-commit, commit-msg, pre-push; the host's own `.git/hooks/` still run after ours; refuses a `core.hooksPath` another manager owns. Feedback only — CI is the authority | C3 · D2 |
| `githook pre-commit` · `githook commit-msg <file>` · `githook pre-push` | What the installed git hooks run: staged paths vs the room, the Docs-Impact trailer, `ci --in-progress` | C3 |
| `gate` | Runs the current room's gate (or RunStart, before the run is open) and prints the `ValidationRun::<Gate>` report; never moves the run. Reports are kept in `.pipeline/runs/<branch>/` | E4 |
| `judge <ID> --pass` · `judge <ID> --concern "<text>"` | The agent's judgment on a constraint's judgment part. None recorded → `NeedsConsideration · not judged` (FW-DEC-34) | E4 |
| `resolve <ID> --as passed\|tradeoff --reason "<text>"` | The human settles a `NeedsConsideration`, or trades off a Should-fix failure. Refused on a Blocking failure, on a proven failure "as passed", and when nothing is open. Human only — held by G2 | E4 |
| `approve [--note "<text>"]` | The human approves the room's document: `system-design.md` in Design (SD-02), `ARCHITECTURE.md` in Architecture (AR-21), in every workspace this run changed. Shows its one-way decisions — and, when an earlier approval lapsed, the diff since then — and asks y/n. Refused in any other room, while the document is uncommitted, and without a real terminal; no flag answers for the human. Unchanged since the last approval → nothing is recorded. Human only — held by G2 | v0.3.0 |
| `slice start <requirement-id>` | Opens one slice (one requirement, FW-DEC-17) in Testing. The ID must be defined in a `REQUIREMENTS.md` under the docs home; a `fix/` branch may name its bug | E5 |
| `test` | Runs the profile's slice command (and the full suite in Green / Alignment), records `RUN-NNN` in `.pipeline/evidence/<branch>/testing/runs/`, and moves the mode: failing in Blue/Red → Green · slice + full suite green → slice done · a slice test changed in Green → Blue · the requirement changed → Blue | E5 |
| `align` | Alignment pass, only from green (no open slice, one finished); ends on a green full suite | E5 |

## What a gate checks today

Every constraint of the milestone's `CONSTRAINTS.md` (`data/constraints.json`, regenerated by `node engine/tools/build-constraints.ts`, `--check` in CI). Real validators exist for **RS-01, RS-02, RS-03, RS-04** (profile), **RS-06** (hooks installed), **RC-01/02/03/04/09/10/11/14/15/16** (the requirements doc in template shape, and its git history — G6 V1), **DM-01/02/03/04/05/06/07/08/10** (the capability workspace after every gate — G6 V2), **SD-01/03/05/06/08/09** (`system-design.md` and the validation-pass records — G6 V3), **AR-01/02/03/04/06/07/08/09/11/12/15** (the architecture doc; AR-01/03/05 also run the host's `pipeline.profile` §7 command — G6 V3), **TS-01/04/05/07/08/09/10/11/19/20/21/22** (the engine's trace scan, run records, alignment records and coverage map) and **TS-06/12/13/14/15/18/26/27/29/31** (the host's §7 commands — G6 V4), **RC-06** (open questions dispositioned), **RC-07** (narration), **SD-02** (the design approval matches the document), **AR-20** (architecture doc in the template's shape), **AR-21** (the architecture approval matches the document), **TS-02** (red before green), **TS-03** (green slice + green full suite). Only the five Hardening sets (RS-05, RC-17, SD-10, DM-11, TS-32) still report `NeedsConsideration · validator not built (G6)` — advisory, never gating (FW-DEC-33). A gate that finds no constraints at all fails (FW-DEC-35).

## Opening a run (what a real host does)

```bash
pipeline hooks install            # the human: RS-06 — Layer 1 must be in before a run opens
pipeline init                     # exit 1: RunStart has RS-03 (judgment) and RS-04 (no validator) open
pipeline judge RS-03 --pass       # the agent's judgment on toggle truthfulness
pipeline resolve RS-04 --as passed --reason "…"   # the human, until G6 builds RS-04's validator
pipeline advance                  # RunStart green → the entry room opens
```

## Paths under `.pipeline/`

`<branch>` in `.pipeline/{state,evidence,attestations,runs}/<branch>/` is the **branch slug**: `/` becomes `--` (`feature/news-feed` → `feature--news-feed`).

## Exit codes

`0` done / allowed / passed · `1` refused / not passed · `2` usage or configuration error. Refusals print `<code>: <message>` on stderr; the codes are listed in `src/domain/RefusalCode.ts`.

## Branch ladders

| Prefix | Entry | Ladder |
|--------|-------|--------|
| `feature/`, `improvement/` | Requirements | Requirements → Design → Architecture → Testing → Final |
| `fix/` | Testing · Red | Testing → Final |
| `test/` | Testing · Blue | Testing → Final |
| `analysis/` | Requirements | Requirements → Design → Final |
| `infra/` | Architecture | Architecture → Final |

No run on `main` or `development`. The table lives in [`data/rooms.json`](./data/rooms.json) — the single room model the engine, hooks and CI read.

## Layout

```
data/rooms.json        room model (ENG-FR-03)
src/domain/            PipelineRun aggregate, RoomModel, records — no I/O
src/application/       use cases + ports (StateStore, GitRepository, GateRunner, Clock)
src/infrastructure/    file state store, git CLI, clock, gate runner placeholder
src/cli/               composition root, argument parsing, printers
test/                  node:test — each test cites its ENG-…-TST-NN ID
```

## Test

```bash
cd engine && npm test        # node --test "test/**/*.test.ts"
```
