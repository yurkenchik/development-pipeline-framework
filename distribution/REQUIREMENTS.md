> **Status:** approved by the owner 2026-12-14 (OP-D1..D4, D6..D10 as recommended; OP-D5 open — build and tests use local repos) · **D0–D2 validated · D3a built** (11 tests) — awaiting owner validation · D3b (notices) next.
> **Last updated at:** 2026-12-10 · **Gap G10 (distribution).** Builds on: [`engine/REQUIREMENTS.md`](../engine/REQUIREMENTS.md) (the CLI), [`hooks/REQUIREMENTS.md`](../hooks/REQUIREMENTS.md) (HK-FR-09), [`ci/REQUIREMENTS.md`](../ci/REQUIREMENTS.md) (OP-C5 Framework ref, CI-FR-11 git hooks). Decisions: FW-DEC-30 (zero dependencies, no build). Closes the "Distribution" row in [`DECISIONS.md`](../DECISIONS.md) Open.

# Distribution — Requirements

- **Feature Code:** `DST`
- **Author / owner:** framework owner
- **Status:** approved
- **Last updated at:** 2026-12-10

---

## 0. Summary

Today a host is wired to **one machine's copy** of the framework:
- `.claude/settings.json` hooks run `node "/Users/…/engine/src/cli/cli.ts" hook …`;
- git hooks live in `.git/pipeline-hooks/` because they hold the same absolute path (CI-FR-11);
- skills are hand-copied by `cl-pipeline-init`, with nothing checking they match;
- only CI uses the `Framework ref` row; local runs use whatever copy the path points at.

So a teammate's clone doesn't work, and local and CI can run different framework versions.

G10 adds:
- **A committed `pipeline` shim** in the host. It reads `Framework ref`, fetches that exact version once per machine, and runs it. Every caller uses it: harness hooks, git hooks, CI, people.
- **Portable wiring** — everything the host commits uses repo-relative paths, so a fresh clone works after one command.
- **`pipeline init` / `pipeline upgrade <ref>`** — the mechanical part of wiring and upgrading done by the engine, not by hand.
- **Drift checks** — CI fails if the host's skills or registry snapshot differ from the pinned framework.
- **Versioning** (a release ledger) — one frozen notes file per release; hosts stay on their version or upgrade to a concrete one or the latest, and are told when a new one is out.

**Out of scope:** publishing to a marketplace or npm, native Windows shells (Git Bash works), the skills calling the engine (separate item).

---

## 1. Business Requirements (`DST-BR-NN`)

### DST-BR-01: A fresh clone works
- **Acceptance:** on a machine that has never seen the framework, `git clone` + `.pipeline/bin/pipeline githooks install` gives working harness hooks, git hooks and CLI. No path is edited by hand.
- **Tests:** `DST-BR-01-E2E-TST-01`

### DST-BR-02: One version everywhere
- **Acceptance:** the hooks, the CLI and CI all run the framework at the profile's `Framework ref`. Changing the row changes it everywhere; nothing else does.
- **Tests:** `DST-BR-02-INT-TST-01`

### DST-BR-03: Upgrading is one reviewed change
- **Acceptance:** `pipeline upgrade <ref>` changes the ref, the skills and the registry snapshot in one commit, and CI judges that commit with the new version.
- **Tests:** `DST-BR-03-E2E-TST-01`

### DST-BR-05: Hosts choose when to move
- **Acceptance:** a host stays on its pinned version until someone runs `pipeline upgrade`. It can upgrade to a concrete version or to the latest release. Nothing changes the version silently.
- **Tests:** `DST-BR-05-E2E-TST-01`

### DST-BR-06: Hosts hear about new versions
- **Acceptance:** when a newer release exists, the user is told at session start, in `pipeline status` and in the CI summary, with the summary of each newer version's notes. A notice never blocks and never slows a hook.
- **Tests:** `DST-BR-06-INT-TST-01`

### DST-BR-04: Still zero dependencies
- **Acceptance:** the host needs only `git`, `sh` and Node ≥ 22.18. Nothing is installed from a package registry (FW-DEC-30).
- **Tests:** `DST-BR-04-UNIT-TST-01`

---

## 2. Functional Requirements (`DST-FR-NN`)

### Slice D0 — versions and releases (OP-D8)

### DST-FR-13: Version ledger
- `versions/README.md` — bump rules + index of released versions (the only file that changes).
- `versions/<version>.md` — one per release, frozen once tagged. Sections: Summary / What changed / Why / How to apply / Where / Compatibility / Provenance.

Bump rules — by effect on hosts, not code size:

| Bump | Meaning for an upgrading host |
|------|-------------------------------|
| Major | A branch that passed may now fail, or the host must edit its own files (new Blocking rule, tighter gate, new required profile row, shim or lock format). |
| Minor | Additions only; nothing that passed starts failing (new commands, advisory rules, optional rows). |
| Patch | Fixes; no verdict should change. |

### DST-FR-14: `RELEASE-PIPELINE.md` and the release check
Releasing = write `versions/<v>.md`, add the index row, tag `v<v>`, publish a GitHub Release whose notes are that file. A `release-check` script refuses the tag unless: tests green, tsc clean, `constraints.json` and `registry.json` current, the notes file exists with all 7 sections, the index row is there, and the version is higher than the last one.

### Slice D1 — the shim

### DST-FR-01: `.pipeline/bin/pipeline` (POSIX sh, committed)
Reads `Framework ref` from `pipeline.profile` and the resolved commit from `.pipeline/framework.lock` (OP-D2). Ensures the framework is in the machine cache, checks Node ≥ 22.18, then runs `node <cache>/engine/src/cli/cli.ts "$@"`. It holds no pipeline logic.

### DST-FR-02: Machine cache
`${PIPELINE_CACHE:-${XDG_CACHE_HOME:-~/.cache}/pipeline-framework}/<commit>/`, fetched once, read-only afterwards. Fetching is atomic (temp dir + rename), so two hooks starting at once can't see half a checkout. If the fetched commit differs from the lock, the shim refuses (a moved tag).

### DST-FR-03: Working-copy override (OP-D7)
`PIPELINE_FRAMEWORK_DIR=<path>` runs that copy instead. This is for developing the framework itself. Every command prints a one-line warning, and `pipeline ci` refuses it.

### DST-FR-04: Fail closed
No ref, no network on the first fetch, an old Node version or a lock mismatch → exit 2 with the reason. A hook that gets exit 2 blocks, the same as today.

### Slice D2 — portable wiring

### DST-FR-05: Harness hooks via the shim
`hooks install` writes `"$CLAUDE_PROJECT_DIR"/.pipeline/bin/pipeline hook <event>`. `--check` also flags the old absolute-path entries so they can be migrated.

### DST-FR-06: Committed git hooks
`githooks install` writes `.githooks/` (committed, the original OP-C7 wording) calling `.pipeline/bin/pipeline githook <name>`, and sets `core.hooksPath=.githooks`. It still chains `.git/hooks/` and still refuses a foreign hooksPath. Old `.git/pipeline-hooks/` installs are migrated.

### DST-FR-07: CI via the shim
The workflow's fetch step becomes `.pipeline/bin/pipeline ci` (CI caches the machine cache). `run-ci.mjs` stays the reporter.

### DST-FR-08: Agent can't touch the wiring
`.pipeline/bin/**`, `.pipeline/framework.lock` and `.githooks/**` become never-writable (rooms.json), like `.claude/settings*.json`.

### Slice D3 — setup, upgrade, drift (D3a) · notices (D3b)

### DST-FR-09: `pipeline setup <repository> <version|latest>`
(Named `setup`: `pipeline init` already starts a run.) Run once, from any copy of the framework (OP-D5). It writes the shim, the lock, `.pipeline/` folders, the profile from the template (placeholders left for the human), the skills into `.claude/skills/`, the registry snapshot, and both hook sets. If anything already exists, it refuses. The judgment part of `cl-pipeline-init` (vector, enforcement configs, CLAUDE.md block) stays in the skill.

### DST-FR-10: `pipeline upgrade <tag|commit>`
Fetches the new version, rewrites the ref row, the lock, the skills, the registry snapshot and the shim, and re-runs both installs. It is refused while a run is open on the branch, and expects its own branch (OP-D4).

### DST-FR-11: Drift checks in CI
`Generated files` (C1) also compares `.claude/skills/cl-pipeline*`, the shim and `.githooks/` with the pinned framework. Any difference fails, with "run `pipeline upgrade` or revert".

### DST-FR-15: `pipeline upgrade latest` (OP-D9)
Resolves the newest release tag at that moment (pre-releases like `-rc.1` are skipped; they install only by name) and writes **that concrete tag** into the profile and lock. "latest" is never stored.

### DST-FR-16: Upgrade shows what changes
Before writing anything, `upgrade` prints the "How to apply" and "Compatibility" sections of every version between the pinned one and the target. Crossing a major version requires the upgrade commit to say how each breaking change was handled.

### DST-FR-17: New-version notices (OP-D10)
- **Session start** (harness hook) and **`pipeline status`** — one line: "Framework v1.4.0 is available (you're on v1.2.0; 1 breaking release) — run `pipeline upgrade`", plus the Summary of each newer notes file.
- **CI** — the same notice as a warning annotation and in the job summary; never a failure.
- **GitHub** — the Release itself; people watching the repo get GitHub's email.
- Remote tags are checked at most once a day per machine (stamp in the cache). No network → no notice, no delay. A notice never blocks — unlike resolving the pinned version, which fails closed.

### Slice D4 — first real host (optional)

### DST-FR-12: Rewire online-news-magazine
Migrate it to the shim and fill the missing profile rows. This proves G10 on a real repo.

---

## 3. Open points for the owner

| # | Question | Recommendation | Why |
|---|----------|----------------|-----|
| OP-D1 | Channel: git tag + committed shim, npm, git submodule, or Claude Code plugin? | **Git tag + committed shim.** | npm doesn't work as-is, because Node refuses to run `.ts` inside `node_modules` (checked), so it would need a build step (against FW-DEC-30). A submodule adds a second pin next to `Framework ref`, and every clone and CI must init it. A plugin is enabled per person, not per repo, so CI can't use it and the version isn't pinned by the repo. The shim reuses the `Framework ref` row CI already has. |
| OP-D2 | Tags can be moved. Pin by tag only, or tag + a committed lock with the commit SHA? | **Tag + `.pipeline/framework.lock`.** | People read tags; the lock makes a moved tag a loud failure instead of a silent version change. |
| OP-D3 | Skills: committed copies checked for drift, or loaded from the cache? | **Committed copies + drift check.** | Claude Code only finds project skills in `.claude/skills/`. Committed copies work offline and show up in review; the drift check stops them going stale. |
| OP-D4 | Where does an upgrade happen? | **Its own `infra/` branch, no other changes, no open run.** | An upgrade can change gate results. Alone in a PR, CI judges it cleanly and a failure is easy to read. |
| OP-D5 | Where does the framework repo live? It has no commits or remote yet. | **Open — owner's call.** G10 is built and tested against local `file://` repos meanwhile. | Real use needs a pushed repo and a first tag (e.g. `v0.1.0`). Pushing or tagging only happens when you say so. |
| OP-D6 | Which shells? | **macOS / Linux `sh`, plus Git Bash on Windows.** | Git hooks already run in `sh` on every platform. A `.cmd` shim can come later if needed. |
| OP-D8 | Versioning model? | **Agreed:** semver by effect on hosts, one frozen notes file per release, release check before tagging. | Hosts can trust what a version number promises. |
| OP-D9 | Stay, concrete or latest? | **Agreed:** all three; `latest` is resolved at upgrade time and the concrete tag is written, never "latest". | A stored "latest" would change verdicts with no commit (CI-FR-12 already refuses moving refs). |
| OP-D10 | How are hosts notified? | **Agreed:** session start, `pipeline status`, CI warning, GitHub Release notes = the version file. Once a day, silent offline, never blocking. | Informed without being slowed down. |
| OP-D7 | Allow pointing at a local working copy? | **Yes, by env var, with a warning; CI refuses it.** | You develop the framework and a host side by side; without this every change needs a tag. |

---

## 4. D0 as built (2026-12-14)

- **Ledger:** `versions/README.md` (bump rules, sections, index) and `versions/0.1.0.md` — a draft until the first tag, which waits on OP-D5.
- **`RELEASE-PIPELINE.md`** — number → notes → row → check → commit, tag, push → `gh release create --notes-file` (the notification channel of OP-D10).
- **`node engine/tools/release-check.ts <X.Y.Z>`** — refuses unless the notes file has the 7 sections in order (none empty, title = tag), the index row exists, the version is new and higher than every tag, and the declared `**Bump:**` matches the numbers (`initial` only for the first). Then runs every command in `release.json` (engine tests, type check, `constraints.json`, `registry.json`) and reports all failures at once.
- **`FrameworkVersion`** (domain) — parse, semver order (pre-releases before their release), bump. D3 reuses it for `upgrade latest`.
- **Ran for real:** `release-check 0.1.0` on the framework passes.
- **Decisions:** FW-DEC-40 (distribution), FW-DEC-41 (versioning); the "Distribution" row left DECISIONS.md Open.

---

## 5. D1 as built (2026-12-14)

- **The shim:** `distribution/shim/pipeline` (POSIX sh). `pipeline init` / `upgrade` (D3) will copy it to a host's `.pipeline/bin/pipeline`; until then it can be copied by hand.
- **Lock format** (`.pipeline/framework.lock`, written by D3):
  ```
  # Written by pipeline init / upgrade — do not edit.
  ref v1.2.0
  commit <40-character SHA>
  ```
  The profile's ref must equal the lock's `ref`. A commit SHA as the ref is its own lock.
- **Cache:** `$PIPELINE_CACHE`, else `$XDG_CACHE_HOME/pipeline-framework`, else `~/.cache/pipeline-framework`; one folder per commit. It is fetched into a temp folder and renamed into place, so a folder is either complete or absent; parallel first runs all succeed. After the first fetch it works offline.
- **Moved tag:** on a fresh fetch the tag must still resolve to the locked commit, otherwise exit 2. A machine that already has the commit cached is not re-checked (it runs the locked code either way).
- **Override:** `PIPELINE_FRAMEWORK_DIR` runs a working copy with a warning; refused for `ci` and whenever `CI` is set. It needs no lock or profile.
- **Node:** `PIPELINE_NODE` picks the binary (for git GUIs whose PATH has no Node). Below 22.18 → exit 2.
- **Tests:** 6, including the real engine run through the shim. Suite 256 green, tsc clean.

---

## 6. D2 as built (2026-12-14)

- **The switch is the shim itself:** a host with `.pipeline/bin/pipeline` gets the portable wiring; one without keeps the machine-local wiring from G2 / C3. `pipeline init` (D3) always writes the shim, so new hosts are portable.
- **Harness hooks:** `"$CLAUDE_PROJECT_DIR"/.pipeline/bin/pipeline hook <event> --root "$CLAUDE_PROJECT_DIR"`. `--check` names an old `node "…/cli.ts"` entry ("uses a machine path … run 'pipeline hooks install'"); install replaces it and keeps everyone else's hooks. RS-06 uses the same check.
- **Git hooks:** `.githooks/` (committed, nothing machine-specific) calling `"$(git rev-parse --show-toplevel)/.pipeline/bin/pipeline" githook <name>`; `core.hooksPath=.githooks` (relative, right on every clone). Installing over `.git/pipeline-hooks/` removes it. A fresh clone needs one `.pipeline/bin/pipeline githooks install` — `core.hooksPath` is per-clone git config and can't be committed.
- **Pre-push cache:** now from `git rev-parse --git-path pipeline-passed.json`, so it stays inside `.git` in both modes (with `.githooks/` the old `<hooks dir>/..` would have landed in the working tree).
- **CI:** the fetch step is `.pipeline/bin/pipeline --framework-root` (new shim option: fetch, print the folder). `actions/cache` keeps `~/.cache/pipeline-framework` keyed by the lock file. The C4 fetch-step test now runs through the shim.
- **Never-writable:** `.pipeline/bin/**`, `.pipeline/framework.lock`, `.githooks/**`. Commit rooms skip `.githooks/` (wiring, reviewed by CODEOWNERS, drift-checked in D3) the same way they skip `.claude/settings*.json`; CODEOWNERS lines added to `ci/README.md`.
- **Tests:** 5 new (incl. a fresh clone and a real push through the committed hooks), 2 updated. Suite 261 green, tsc clean.

---

## 7. D3a as built (2026-12-14)

- **`pipeline setup <repository> <version|latest>`** — resolves the version (`latest` = newest full release; the tag is written, never "latest"), fetches it into the machine cache, and copies **from that version**: shim, lock, the profile's Framework ref row (profile from the template if absent; an existing profile keeps everything else), `cl-pipeline` + `cl-pipeline-check` skills, registry snapshot. Then runs `hooks install` and `githooks install` through the new shim. Refuses a host that already has a shim or lock. Bootstrap, before a host has a shim:
  ```
  git clone -q <repository> /tmp/pipeline-framework
  node /tmp/pipeline-framework/engine/src/cli/cli.ts setup <repository> latest
  ```
- **`pipeline upgrade <version|latest>`** — same copy, after: the version differs ("Already on …" otherwise), the branch is `infra/…`, no run exists on it, nothing uncommitted outside `.pipeline/`. It prints How to apply + Compatibility of every version passed over (from the target's `versions/`, pre-releases on the way skipped) before writing, and names the `Breaking-Changes:` trailer when a major is crossed.
- **CI on the upgrade PR** — an `infra/` branch with no run passes Run state when: every changed path is wiring (shim, lock, registry, profile, `.claude/settings.json`, `.githooks/`, the two skills), the profile changed only in its Framework ref row, and a crossed major has a `Breaking-Changes:` trailer. Generated files and the Framework ref are still checked. Anything else fails with the reason.
- **Drift (DST-FR-11)** — in a host with the shim, `Generated files` also fails when the shim or a skill file differs from the pinned framework, is missing, or is extra, and when a committed `.githooks/` script isn't what this framework installs.
- **Hidden by `.gitignore`:** setup and upgrade warn (exit 0 — the files are written) when git would ignore the shim, the lock, the registry snapshot, the profile or a skill, naming the rule (`.gitignore line 2: '.pipeline/'`). For a whole-folder rule the fix is spelled out: `.pipeline/*` plus `!.pipeline/bin/`, `!.pipeline/framework.lock`, `!.pipeline/registry.json` — run records stay ignored.
- **Tests:** 12 (text helpers, upgrade-branch rule, drift, setup and upgrade end to end against a framework repo with annotated and plain tags). Suite 273 green, tsc clean.

---

## 8. D3b as built (2026-12-14)

- **The notice:** "Framework v2.0.0 is available (you're on v1.0.0; 2 newer releases, 1 breaking) — run 'pipeline upgrade latest' on an infra/ branch." then one line per newer full release: `v1.1.0 · minor — <its Summary>`. Nothing when on the newest, when pinned by a commit SHA, or with no pin.
- **Where the facts come from:** the newest release's own `versions/` folder (fetched into the cache), so summaries and bumps are the framework's words. Remembered per machine in `<cache>/.notices/<repository hash>.json` for a day. A failed check (offline) is remembered too, so it's retried once a day, and the last known releases keep showing.
- **Where it shows:**
  - **session start** — as `systemMessage` (for the person) and in the agent's context; from memory, never waiting; a day-old memory is refreshed by a detached background process;
  - **`pipeline status`** — same, from memory;
  - **`pipeline notices [--refresh]`** — checks now if the memory is a day old (or `--refresh`);
  - **`pipeline ci`** — checks now; `Notice:` in the text, `notice` in JSON; the GitHub reporter turns it into a `::warning` and a quoted block in the job summary. Pre-push uses memory only, so a push never waits on the network.
- **Never blocks:** any error while composing a notice → no notice.
- **Not proven yet:** `systemMessage` in a real Claude Code session (part of the harness facts the G2 probe settles).
- **Tests:** 5 new (incl. offline, the day boundary, and the background refresh), 1 updated. Suite 277 green, tsc clean.

---

## 9. Delivery order

D0 → D1 → D2 → D3a → D3b → (D4), each tests-first, each paused for owner validation.
