> **Status:** approved by the owner 2026-12-14 (OP-S1..S6, with the owner's clarifications in §3) · S1–S4 validated · **S5 built — the gap is complete** (FW-DEC-42..44) — awaiting owner validation.
> **Last updated at:** 2026-12-14 · **Gap: skills → engine.** Builds on: [`engine/REQUIREMENTS.md`](../engine/REQUIREMENTS.md) (the commands), [`distribution/REQUIREMENTS.md`](../distribution/REQUIREMENTS.md) (`pipeline setup`, the shim). Skills: [`README.md`](./README.md).

# Skills → Engine — Requirements

- **Feature Code:** `SKL`
- **Author / owner:** framework owner
- **Status:** approved
- **Last updated at:** 2026-12-14

---

## 0. Summary

The three skills were written before the engine. Today:
- **`cl-pipeline`** says "until the engine exists, this skill IS the runner". It keeps run state, opens rooms, checks gates and parks items by hand — all things `pipeline status / gate / advance / slice / park / drift / judge` now do.
- **`cl-pipeline-check`** has no engine command to call: `pipeline gate` runs only the current room.
- **`cl-pipeline-init`** copies the profile, skills and registry by hand (now `pipeline setup`), wires a GitLab job (v1 is GitHub only, OP-C6) and writes a `.pipeline/wired.json` marker (the lock now plays that role).
- Every skill links the framework as `../../milestones/…`. Copied into a host's `.claude/skills/`, those links point nowhere.

The skills keep what only an AI can do — understanding the work, judgment constraints, writing the room's artifacts, explaining. Everything the engine decides, the skill asks the engine.

---

## 1. Business Requirements (`SKL-BR-NN`)

### SKL-BR-01: One source of truth for the run
- **Acceptance:** the skills never keep or edit run state, verdicts or room moves themselves; they call `pipeline` and report what it says.
- **Tests:** `SKL-BR-01-UNIT-TST-01`

### SKL-BR-02: Skills work inside a host
- **Acceptance:** every framework file a skill reads is reached through the pinned framework (`.pipeline/bin/pipeline --framework-root`), never a path that only works inside the framework repo.
- **Tests:** `SKL-BR-02-UNIT-TST-01`

### SKL-BR-03: What the skills say exists
- **Acceptance:** every `pipeline …` command a skill tells the agent to run exists in the engine, with that syntax.
- **Tests:** `SKL-BR-03-UNIT-TST-01`

---

## 2. Functional Requirements (`SKL-FR-NN`)

### Slice S1 — `pipeline check` (engine)

### SKL-FR-01: `pipeline check [--json]`
Audits **every run** whose state is in the tree (OP-S1), over the tree as it is now:
- a **completed** run (a merged feature) — RunStart, every room's gate and documentation pass (the last one full), then Final: a later change that breaks an earlier feature is caught;
- an **unfinished** run — RunStart and the rooms it has already passed (a room not reached yet has nothing to check);
- a run whose RunStart never passed — RunStart only.
A run from another branch (merged into this tree) is scoped to its **own commits**: whatever "changed on this branch" means to a check is read from its range, from the parent of the commit that added its state file to the last commit that changed it, not from the current branch's diff. Its documents are still read from the tree as it is now (B8). Merge with a merge commit or a rebase: a squash folds `REQUIREMENTS.md`'s history into one commit, and RC-09's re-validation rounds cannot be re-read.
- **Tests:** `B8-E2E-TST-01` (merged by merge commit and by rebase, checked from a later branch; a later change that breaks it still fails)

Read-only: no move, no record; reports go to a scratch folder, and run records are not asked (as in `ci`, FW-DEC-16). One `ValidationRun::Check` report: per run, one line per gate, then each failed gate's report. No runs → passes. Exit 0 all passed / 1 something failed / 2 cannot run.

### SKL-FR-08: pre-push runs the audit
The pre-push git hook runs `pipeline check` after `ci --in-progress` (OP-S1: "on git push"). Feedback only, like every git hook; CI keeps checking the PR's own branch (owner, 2026-12-14).

### Slice S2 — `cl-pipeline` drives the engine

### SKL-FR-02: The loop
Session start already shows the room (G2). The skill's loop becomes: `pipeline status` → do the room's work (its brief, its guides) → `pipeline judge` each judgment constraint → `pipeline gate` → fix → `pipeline advance`. Testing: `pipeline slice start <ID>` → `pipeline test` → `pipeline align`. Off-room ideas: `pipeline park`; drift: `pipeline drift`.

### SKL-FR-03: Human-only, stated plainly
`approve`, `resolve`, `escape`, attestations and `upgrade` are the human's. The skill proposes and prints the exact command for the human to run; it never runs them (the harness hooks refuse them anyway, OP-2).

### SKL-FR-04: Fail closed instead of a manual mode
If `pipeline` can't run, the skill stops and shows the error. The "manual mode" section goes (OP-S6).

### Slice S3 — `cl-pipeline-check` on the engine

### SKL-FR-05: Engine part + judgment part
`pipeline check` gives every mechanical / evidence / attestation verdict — **the verdict**. The skill always adds its own review (vector and framework detection, framework-specific rule packs, judgment constraints): mandatory, reported every time, but only as `NeedsConsideration` — never the pass/fail criterion (OP-S3).

### Slice S4 — `cl-pipeline-init` on `pipeline setup`

### SKL-FR-06: Setup does the files
`cl-pipeline-init` is the one entry point for wiring a project (OP-S4): it runs the bootstrap + `pipeline setup <repository> <version|latest>`, then everything that follows. The skill keeps: detecting the vector, filling the profile's placeholders with the human, adopting enforcement configs, the `CLAUDE.md` block, adding `ci/github/pipeline.yml`, then a baseline `pipeline check`. No `wired.json` (OP-S5); no GitLab job (OP-S4).

### SKL-FR-09: CI accepts the first setup branch
An `infra/` branch whose base has no `.pipeline/framework.lock` is the one that brings the framework in: nothing governed the repo before, so CI asks for no run. It must leave the shim, the lock and a profile with no `{{placeholders}}`; every other changed file is listed in the CI summary for the reviewer.

### Slice S5 — consistency checks

### SKL-FR-07: Commands and links are tested
A test reads the three `SKILL.md` files (+ references): every `pipeline <command>` must be a real engine command with valid syntax (SKL-BR-03), and no link may climb out of the skill folder (SKL-BR-02).

---

## 3. Points settled with the owner (2026-12-14)

All six recommendations accepted. The owner's clarifications: **OP-S1** — audit every run, on `git push` (pre-push; CI stays on the PR's branch). **OP-S3** — the AI's own review is mandatory but never the main criterion. **OP-S4** — `cl-pipeline-init` (with `pipeline setup`) starts the pipeline and does everything after it.

### The points as proposed

| # | Question | Recommendation | Why |
|---|----------|----------------|-----|
| OP-S1 | What may `pipeline check` audit? | **The run on the current branch: every gate of its ladder, any room.** No run → refuse and say so. | Gates need a run (its branch names the capability workspace). A repo-wide audit with no run is the judgment part the skill already does. |
| OP-S2 | How do skills reach framework docs (CONSTRAINTS, guides, templates) in a host? | **Ask the shim:** `.pipeline/bin/pipeline --framework-root` prints the pinned framework folder; skills write paths as `<framework>/milestones/…`. | Always the pinned version; nothing copied into the host. |
| OP-S3 | Where does `cl-pipeline-init` come from, and which repository does it set up from? | **Installed globally by hand (as now); it asks once for the framework repository URL** (until OP-D5 gives a default). | It runs before a host has anything. |
| OP-S4 | The old GitLab CI job in `enforcement/ci/`? | **Leave the file, label it "not supported in v1"; init no longer uses it.** | v1 is GitHub only (OP-C6); a GitLab wrapper can come later. |
| OP-S5 | The `.pipeline/wired.json` marker? | **Drop it.** The lock and shim mark a wired host; `setup` already refuses a second run. | Two markers can disagree. |
| OP-S6 | Keep `cl-pipeline`'s "manual mode" (no engine)? | **Remove it.** If `pipeline` can't run, stop and show why. | The shim always reaches the pinned engine; a manual fallback is the silent path the framework exists to prevent. |

---

## 4. S1 as built (2026-12-14)

- **`pipeline check [--json]`** — reads every `.pipeline/state/*.json`. Per run: RunStart; for an opened run, each room before the one it's in gets its gate and documentation pass (the last one full when the run is complete); a complete run then gets Final. Same pass rule as CI: NeedsConsideration counts as open, so it fails.
- **Read-only:** reports in a scratch folder; gates run in CI mode (run records are local and not asked, FW-DEC-16), so the audit judges what is committed.
- **Pre-push:** `ci --in-progress` first, then `pipeline check`; either failing stops the push (feedback — `--no-verify` skips it, CI does not).
- **Already useful:** in the suite it caught a test host whose git hooks used the shim while its Claude Code hooks still named a machine path (RS-06).
- **Tests:** 4 (unit: which gates per run state, one failure fails all; e2e: report, read-only, `--json`, a push stopped). Suite 281 green, tsc clean.

---

## 5. S2 as built (2026-12-15)

- **`cl-pipeline/SKILL.md` rewritten:** before anything (shim, `--framework-root`, stop if the engine can't run) → start or resume (`status`, `init`) → in a room (brief, parked items, `can-write`, `park` / `drift`) → Testing slices (`slice start`, `test`, `align`) → the gate (`gate`, `judge`, fix, `advance`) → human-only commands table → reporting.
- **`references/gate-check.md`:** who checks what (engine vs you), how to judge, what blocks the move.
- **`resolve-active-rules.md`** moved to `cl-pipeline-check/references/` — the engine applies the profile; only the check skill's rule-pack review still uses it (S3 rewrites it).
- **Engine:** `src/cli/Commands.ts` lists the top-level commands and their fixed sub-words; the usage text now shows `test` / `align` as top-level commands.
- **Tests (S5's guard, started now and growing per skill):** `test/skills/SkillText.test.ts` — every `pipeline …` named is real; the list matches the CLI; no link leaves the skill folder and every `<framework>/…` path exists; human-only commands always name the human; no manual mode. Suite 285 green, tsc clean.

---

## 6. S3 as built (2026-12-15)

- **`cl-pipeline-check/SKILL.md` rewritten:** two parts, always both — the engine audit (`pipeline check`, the only verdict) and the skill's review (vector + framework detection, the registry rules the profile keeps active, §7 commands fitting the vector), reported only as `NeedsConsideration` and counted next to the verdict, never folded in.
- Read-only: not even `pipeline judge` (judgments belong to a run). No engine → stop.
- **`references/resolve-active-rules.md`** is now "which rules to review" — a working list for one audit, nothing recorded; invalid overrides point to the engine's RunStart result.
- **Tests:** the skill joins the SkillText checks; `SKL-FR-05-UNIT-TST-01` — verdict from `pipeline check`, no run-changing command. Suite 286 green, tsc clean.

---

## 7. S4 as built (2026-12-15)

- **`cl-pipeline-init/SKILL.md` rewritten:** where the repo stands (no lock → full run; lock → only the missing steps, never setup twice) → bootstrap (ask for the repository + version once, Node ≥ 22.18, shallow clone of that tag) → lay down the files **before** setup (vector, enforcement configs, `CLAUDE.md`, attestations README, `.gitignore`, workflow + CODEOWNERS) → `node <clone>/engine/src/cli/cli.ts setup …` → fill the profile → baseline `pipeline check` → the human's steps (githooks per clone, branch protection, commit + PR).
- **Why files come before setup:** setup installs the write hook, and with no run it allows only `pipeline.profile`.
- **Engine (SKL-FR-09):** `CheckUpgradeBranch` — base without a lock → first-setup rules (shim + lock present, no `{{` left in the profile; other files listed). Upgrade fixtures now carry the lock a wired base always has.
- **Dropped:** `wired.json`, the GitLab job (the file is labelled "not supported in v1"), the pre-commit-config step. `skills/README.md`'s symlink / plugin options removed — they contradict the drift check (FW-DEC-40).
- **Docs:** root README, skills README, `versions/0.1.0.md` (What changed + How to apply).
- **Tests:** +2 unit (first setup accepted / problems named), +1 skill text (setup, GitHub workflow, `pipeline check`, no `wired.json` / GitLab). Suite 289 green, tsc clean.

---

## 8. S5 as built (2026-12-15)

`test/skills/SkillText.test.ts` now guards every skill folder in `skills/` (a new skill can't skip it):
- commands are real, sub-words too, and the command list matches what the CLI dispatches (SKL-BR-03);
- every `--flag` next to a `pipeline` command is one the engine or the shim reads;
- no link leaves the skill folder, every `<framework>/…` path exists (SKL-BR-02);
- human-only commands name the human; no manual mode (SKL-FR-03/04);
- each `SKILL.md` names its own folder and has a description;
- the skills `pipeline setup` copies, and those CI treats as wiring, are exactly the ones not installed by hand;
- skill-specific: check takes its verdict from `pipeline check`; init uses setup, the GitHub workflow, no `wired.json` / GitLab.

Checked by planting a wrong flag and a wrong command: both reported. 11 tests in the file; suite 292 green, tsc clean, `release-check 0.1.0` passes.

---

## 9. Delivery order

S1 → S2 → S3 → S4 → S5, each tests-first (S2–S4 are mostly text; S5's test guards them), each paused for owner validation.
