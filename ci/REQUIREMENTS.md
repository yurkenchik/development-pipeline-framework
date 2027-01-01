> **Status:** approved by the owner 2026-12-10 (OP-C1..C8) · **C1–C4 validated by the owner 2026-12-10 — G7 done.**
> **Last updated at:** 2026-12-10 · **Gap G7 (git hooks + CI — Layer 2, the authority).** Specs it implements: [`ENFORCEMENT-LAYERS.md`](../ENFORCEMENT-LAYERS.md) Layer 2 · [`ROOMS.md`](../milestones/07-orchestrator/ROOMS.md) §2 · the "Layer 2" lines of every milestone `CONSTRAINTS.md`. Builds on: [`engine/REQUIREMENTS.md`](../engine/REQUIREMENTS.md), [`hooks/REQUIREMENTS.md`](../hooks/REQUIREMENTS.md), [`validators/REQUIREMENTS.md`](../validators/REQUIREMENTS.md). Decisions: FW-DEC-16, 31, 33, 34.

# Git Hooks and CI — Requirements

- **Feature Code:** `CI`
- **Author / owner:** framework owner
- **Status:** approved
- **Last updated at:** 2026-12-10

---

## 0. Summary

Layer 1 (G2) only binds the agent it is installed in. A human, another agent, `--no-verify`, or a hole found by the harness probe all get past it. Layer 2 is the floor: CI checks the **change itself**, whoever made it, and a branch that fails cannot merge.

G7 adds:
- **`pipeline ci`** — one engine command that is the whole CI verdict. Workflows only call it, so GitHub, GitLab and a local run give the same answer (ENG-BR-01, VAL-BR-03).
- **History checks** only CI can make — what earlier gaps handed over:
  - every committed state green (TS-05);
  - test commit before production commit (TS-02);
  - replaying the gate history (TS-09);
  - each commit stays inside the room that was open (ROOMS §2), incl. the Testing exception (status/coverage columns of `REQUIREMENTS.md` only);
  - each change set declares its documentation impact (DM-03);
  - human records: SD/AR approvals match their documents, the RC-07 narration exists.
- **Git hooks** — fast local echo of the same checks. Feedback only, never the authority.
- **A GitHub Actions workflow** that runs `pipeline ci` on every pull request (v1 is GitHub only, OP-C6).

**Out of scope for G7:** distribution and the `pipeline` shim (G10 — CI fetches the framework at a pinned ref until then, OP-C5), the harness probe (G2, owner-run), branch protection settings on GitHub (the owner turns them on; G7 documents which).

---

## 1. Business Requirements (`CI-BR-NN`)

### CI-BR-01: Nothing merges that the pipeline didn't pass
- **Acceptance:** a pull request whose branch run is not at Final, or whose gates fail when CI re-runs them, fails the required check.
- **Tests:** `CI-BR-01-E2E-TST-01`

### CI-BR-02: CI trusts nothing it can re-check
- **Acceptance:** every mechanical and evidence check is re-run by CI on the committed tree. A verdict recorded in `.pipeline/` is never taken as proof of a check CI can run itself (OP-C1).
- **Tests:** `CI-BR-02-UNIT-TST-01`

### CI-BR-03: Same answer everywhere
- **Acceptance:** `pipeline ci` gives the same verdict locally, in the git hooks and in GitHub Actions for the same commit. The workflow holds no pipeline logic.
- **Tests:** `CI-BR-03-INT-TST-01`

### CI-BR-04: Fail closed
- **Acceptance:** missing run state, an unreadable profile, a framework ref that can't be fetched, or an engine crash fails the check with the reason. Never a silent pass.
- **Tests:** `CI-BR-04-UNIT-TST-01`

---

## 2. Technical / Functional Requirements (`CI-FR-NN`)

### Slice C1 — `pipeline ci` (state and gates)

### CI-FR-01: `pipeline ci [--base <ref>]`
Runs on a clean checkout. Base = merge-base with the profile's `Base branch` (default `main`, OP-V4). Prints one `ValidationRun::CI` report; exit 0 passed / 1 failed / 2 config error. `--json` for annotations.
Base ref: `--base`, else the profile's base branch.
- **Tests:** `CI-FR-01-UNIT-TST-01`

### CI-FR-02: Branch and run
- `main` / `development` → nothing to check, exit 0 (they receive only merged, already-checked branches).
- Work branch with no committed run state → fail ("run state not committed").
- Run not at Final → fail, naming the room it stands in (OP-C4).
- **Tests:** `CI-FR-02-UNIT-TST-01`

### CI-FR-03: Re-run every gate on the ladder
RunStart and every gate on the branch's ladder, plus each documentation pass, are run again on the committed tree. Mechanical / evidence parts are re-checked; judgment parts read the recorded judgment; `NeedsConsideration` must carry a recorded human resolution. Anything else open fails.
- **Tests:** `CI-FR-03-UNIT-TST-01` (recorded GatePassed but check now fails → fail), `CI-FR-03-UNIT-TST-02`

### CI-FR-04: Generated files current
`build-constraints --check` and `build-registry --check` against the framework ref; host `.pipeline/registry.json` matches that ref's registry.
- **Tests:** `CI-FR-04-UNIT-TST-01`

### Slice C2 — History checks

### CI-FR-05: Commit → room
Each commit since the base is attributed to the room open when it was made (OP-C2). Every path it touches is asked `can-write` for that room and mode. A path the room refuses → fail, naming commit, path, room. In Testing, a `REQUIREMENTS.md` change outside its status / coverage columns → fail (ROOMS §2 exception).
- **Tests:** `CI-FR-05-UNIT-TST-01`, `CI-FR-05-UNIT-TST-02` (column exception)

### CI-FR-06: Test before production (TS-02)
For each slice, the commit adding its test wrapper precedes the first commit annotating the requirement in production paths. `fix/` branches: the repro test first, or `repro-impossible.md` present.
- **Tests:** `CI-FR-06-UNIT-TST-01`

### CI-FR-07: Every committed state green (TS-05)
The profile's full-suite command runs on each commit since the base (OP-C3). A commit that touches a production path must be green, and so must the last commit; a red one fails, named. A red commit that touches no production path passes once a later commit is green: TS-01 wants the test committed before its code, so that commit is red by design (B12). A test path under the production globs is not production. The report names the red commits it let through.
- **Tests:** `CI-FR-07-UNIT-TST-01`, `CI-FR-07-UNIT-TST-03..04`, `CI-FR-07-INT-TST-01`

### CI-FR-08: Gate history replay (TS-09)
The committed run history is replayed through the room model: every move is legal for the ladder, each forward move follows a passed gate, each escape is backward with a reason, Requirements passed before the first production commit.
- **Tests:** `CI-FR-08-UNIT-TST-01`

### CI-FR-09: Documentation impact (DM-03)
Every commit touching test or production paths declares its doc impact (OP-C8). Missing → fail.
- **Tests:** `CI-FR-09-UNIT-TST-01`

### CI-FR-10: Human records
The approvals and attestation files the constraints name exist, and each approval matches the document's content — held by the gates CI re-runs (SD-02, AR-21, RC-07). The report lists for the reviewer every approval, escape, resolution, trade-off, settled violation, and change to `.pipeline/attestations/`, `pipeline.profile` or the hook settings (OP-C1). Informational: it never fails.
- **Tests:** `CI-FR-10-UNIT-TST-01..02`

### CI-FR-14: Room moves carry their commit (OP-C2)
`init`, `open`, `advance`, `escape` and `complete` record HEAD and the room the run is in after the move. `advance` and `escape` refuse while anything outside `.pipeline/` is uncommitted (an open violation is still reported first).
- **Tests:** `CI-FR-14-UNIT-TST-01..02`

### CI-FR-15: In CI, local run records are not asked for
Run records stay on the developer's machine (FW-DEC-16), so `pipeline ci` re-runs the gates in CI mode: TS-02 → held at Layer 1, CI checks the commit order (CI-FR-06); TS-03 → the committed slice state, CI runs the suite on every commit (CI-FR-07); TS-04 evidence, TS-05's last-run part and TS-21's red/green part → not asked. Everything else in those constraints is still checked.
- **Tests:** `CI-FR-15-UNIT-TST-01..02`

### Slice C3 — Git hooks

### CI-FR-11: `pipeline githooks install [--check]`
Sets `core.hooksPath` to `.git/pipeline-hooks/` with three thin scripts (OP-C7). Each runs the engine first, then the hook the host already had in `.git/hooks/`:
- **pre-commit** — the staged paths asked of the room the run is in now (the same rules as CI-FR-05). On an `infra/` branch without a run, the framework's wiring is accepted, by the same list as CI's upgrade check (DST-FR-10, B10).
- **commit-msg** — the Docs-Impact trailer when test or production paths are staged (CI-FR-09).
- **pre-push** — `pipeline ci --in-progress`: an unfinished run is not a failure; its history is checked, RunStart and Final wait for Final.

Feedback only. `--no-verify` skips them; CI does not. Main / development, a detached HEAD and a merge in progress are not the hooks' to check.
- **Tests:** `CI-FR-11-UNIT-TST-01..04`, `CI-FR-11-INT-TST-01`, `CI-FR-11-E2E-TST-01..03`, `B10-UNIT-TST-01`

### Slice C4 — GitHub Actions

### CI-FR-12: `ci/github/pipeline.yml` workflow template
On `pull_request`: checkout with full history, Node 22.18+, fetch the framework at the profile's ref (OP-C5), run the host tool commands' setup, run `pipeline ci --json`, turn failures into annotations and a job summary (incl. trade-offs and attestation changes, ENFORCEMENT-LAYERS §5).
- **Tests:** `CI-FR-12-UNIT-TST-01..04`, `CI-FR-12-INT-TST-01..02` (fixture repos; no `act` — see §7)

### CI-FR-13: Branch protection guide
`ci/README.md` lists the settings the owner turns on: required check `pipeline`, no direct pushes to `main` / `development`, CODEOWNERS on `.pipeline/attestations/` and `pipeline.profile` (OP-C1).
- **Tests:** none (doc)

---

## 3. Points settled with the owner (2026-12-10)

| # | Point | Settled |
|---|-------|---------|
| OP-C1 | **Tamper resistance** (the open decision in DECISIONS.md). CI can re-run checks, but it can't tell whether a human or the agent typed `approve` / `resolve` / `escape`, or wrote an attestation. | CI re-runs everything it can (CI-BR-02). Human-only records are guarded by **review**: CODEOWNERS on `.pipeline/attestations/` and `pipeline.profile`, and the job summary lists every approval, resolution, trade-off and escape on the branch. No signing in G7. |
| OP-C2 | Run history has timestamps, no commit SHAs, so CI can't tie a commit to a room exactly. | The engine records `HEAD` in every room-move / escape history entry. `advance` and `escape` refuse when the tree has uncommitted changes outside `.pipeline/`, so each room's work is committed inside that room. |
| OP-C3 | What "the full suite" on every commit means. | The full suite is the profile's **Full-suite command** — every test the host keeps under its test globs (unit, integration and end-to-end alike), the same command the engine already requires green before a slice leaves Green. It runs on every commit; commits already checked in an earlier CI run of the same PR are skipped by SHA. |
| OP-C4 | Must a branch be at Final to merge? | **Owner: "present until the merge is finalized."** Read as: the branch's run state (`.pipeline/state/<branch>/` and its gate reports) stays committed and at Final on the branch until the merge completes — CI re-checks it on every push to the open PR, and nothing may delete or rewind it before the merge. Confirmed. After the merge it simply lands on the target branch with the rest of the branch (the audit trail); `pipeline ci` on `main` / `development` ignores it (CI-FR-02). |
| OP-C5 | How CI gets the framework before G10. | New profile row **Framework ref** (repo URL + tag or SHA). CI checks it out; hooks and registry snapshot must match it. |
| OP-C6 | Which git platforms. | **v1 = GitHub only.** The whole git ecosystem stays the goal, but each platform adds its own workflow file, annotation format, protection settings and CODEOWNERS dialect, each to be proven on a real run. `pipeline ci` itself stays platform-free (`git` + Node, base from `--base` or the profile), so a later platform is a new wrapper, not new logic. |
| OP-C7 | Git hooks via plain `core.hooksPath` or the existing `.pre-commit-config.yaml`. | `core.hooksPath` + `.githooks/`, zero dependencies (like the engine, FW-DEC-30). The pre-commit config stays for host linters only. |
| OP-C8 | Where the doc-impact declaration lives (DM-03). PR bodies aren't in git, so they break CI-BR-03. | A commit trailer: `Docs-Impact: <fragment>[, …]` or `Docs-Impact: none — <reason>`. |

---

## 4. C1 as built (2026-12-10)

- **Command:** `pipeline ci [--branch <name>] [--json]`. A detached HEAD (how CI checks out a PR) needs `--branch`; without it → exit 2. `--base` comes with C2, where the history checks need it.
- **Checks, in order:** Run state (committed, at Final) · Violations (none open) · RunStart (re-run) · Final (re-run: every gate on the ladder + the full documentation pass) · Generated files.
- **Verdicts:** GatePassed and TradeOffApplied pass; NeedsConsideration fails (nothing left open in CI). An unfinished run is not re-checked — it can't merge anyway.
- **Generated files:** the framework's `constraints.json` and registry pass their own `--check`; the host's `.pipeline/registry.json` equals the framework registry (missing → fail).
- **Writes nothing into the host:** gate reports go to a scratch directory and failed ones are printed in full, so a pre-push run (C3) leaves the tree as it was.
- **Tests:** `CI-FR-01-UNIT-TST-01`, `CI-FR-02-UNIT-TST-01`, `CI-FR-03-UNIT-TST-01..03`, `CI-FR-04-UNIT-TST-01..03`, `CI-BR-04-UNIT-TST-01`, `CI-FR-01-E2E-TST-01..02`, `CI-FR-02-E2E-TST-01`, `CI-FR-03-E2E-TST-01` (a forged Final state is re-checked and fails). Engine suite 208 green, tsc clean.

---

## 5. C2 as built (2026-12-10)

- **Command:** `pipeline ci [--branch <name>] [--base <ref>] [--cache <file>]`. Base = `--base`, else the profile's base branch, found locally or as `origin/<base>` (a CI clone); none → exit 2.
- **Checks added after Violations:** History replay · Commit rooms · Test before production · Docs-Impact · Every commit green · Human records.
- **Commit rooms:** each commit belongs to the last room move recorded before it. Before RunStart passed only `pipeline.profile` may be committed; after the run completed only `.pipeline/`. `.pipeline/**` and `.claude/settings*.json` are never the room's (engine / human, listed for review). Testing is checked as one room (its modes together); the order inside it is Test before production plus TS-01.
- **Merges, not rebases:** a work branch updated from `main` by merge is fine — a merge is checked only for its own conflict resolutions, and a move recorded below the new base counts as at the base. A rebase after the run started rewrites the recorded commits → Commit rooms fails ("not on this branch").
- **`REQUIREMENTS.md` in Testing:** same line count; only the Status / Last-updated / Tests lines, the §5 State column, and the §6 Score, ≥95%?, Verdict and Named-exceptions entries may change.
- **Docs-Impact:** shape only (OP-V2) — a list of `*.md` / `adr/…` names or `none — <reason>`, in the message's last paragraph. Asked of every non-merge commit touching test or production paths.
- **Every commit green:** HEAD's profile Full-suite command, run in a throwaway worktree of each commit (the host tree is never touched). The worktree has only what is committed, so the command must install what it needs. `--cache` keeps commits already green, keyed by SHA + command.
- **Tests:** `CI-FR-05-UNIT-TST-01..05`, `CI-FR-05-INT-TST-01..02`, `CI-FR-06-UNIT-TST-01`, `CI-FR-07-UNIT-TST-01..02`, `CI-FR-07-INT-TST-01`, `CI-FR-08-UNIT-TST-01..02`, `CI-FR-09-UNIT-TST-01..02`, `CI-FR-10-UNIT-TST-01..02`, `CI-FR-14-UNIT-TST-01..02`, `CI-FR-15-UNIT-TST-01..02`, `CI-FR-05-E2E-TST-01`. The end-to-end hosts now commit their setup before `advance`, as a real host must. Engine suite 230 green, tsc clean.

---

## 6. C3 as built (2026-12-10)

- **Where the hooks live:** `.git/pipeline-hooks/`, not a committed `.githooks/` (the OP-C7 wording). The scripts name this machine's Node and engine, so a committed copy would break on every other machine. The G10 `pipeline` shim can move them into the repo later.
- **An existing hook manager:** if `core.hooksPath` is already set (husky, …), install refuses and says how to chain ours from it. Hooks in `.git/hooks/` (e.g. the pre-commit framework) keep running after ours.
- **pre-push** runs `pipeline ci --in-progress` with its green-commit cache at `.git/pipeline-passed.json`, so a mid-run push isn't blocked and repeat pushes don't re-run old commits.
- **Bug caught by the tests:** `git rev-parse --git-path hooks` follows `core.hooksPath`, so the chained "previous hook" was the script itself and a commit hung forever. The scripts now look in `<git-common-dir>/hooks/`.
- **Tests:** 8 (4 unit, 1 integration, 3 through real `git commit` / `git push`). Engine suite 238 green, tsc clean.

---

## 7. C4 as built (2026-12-10)

- **Files:** `ci/github/pipeline.yml` (copy into `.github/workflows/`), `ci/github/run-ci.mjs` (the wrapper, plain JS, runs from the fetched framework), `ci/README.md` (setup + branch protection).
- **Framework ref (OP-C5):** profile §1 row `` `<repository>` @ `<tag or commit>` ``. `pipeline ci` fails it when missing or not pinned (a branch like `main` would make the verdict drift). The registry-snapshot check from C1 then compares the host against exactly that framework.
- **Wrapper:** branch from `GITHUB_HEAD_REF` (the PR head is checked out detached), base from `GITHUB_BASE_REF`. One `::error` annotation per failed check; job summary = check table + failed gate reports (folded) + "For the reviewer" (escalations, trade-offs, attestations — OP-C1). Exit code is the engine's; a configuration error stays 2, never a pass. `ci --json` now carries failed reports as text, since the scratch folder is gone after the run.
- **Green-commit cache:** `actions/cache` per PR, saved even when the job fails, so a fix-up push only re-tests new commits.
- **Host tool setup:** left as a commented step — the template can't know the host's language.
- **Safety:** `pull_request` only, never `pull_request_target`; `contents: read`.
- **Not proven yet:** no run on real GitHub. Tests run the wrapper and the fetch step's bash against fixture repos, and parse the YAML; `act` isn't installed. The first real PR is the owner's check.
- **Tests:** 6. Engine suite 244 green, tsc clean.

---

## 8. Delivery order

C1 → C2 → C3 → C4 (GitHub), each tests-first, each paused for owner validation. OP-C2 adds a small engine change (SHA in history, clean-tree rule) at the start of C2.
