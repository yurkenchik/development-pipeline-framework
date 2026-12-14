---
name: cl-pipeline-init
disable-model-invocation: true
description: Wires a repository to the development-pipeline-framework, and finishes the wiring of one already set up. Use when the user says "wire the pipeline", "set up the pipeline here", "init the pipeline", "onboard this repo", or "/cl-pipeline-init". Runs `pipeline setup` (shim, lock, profile, skills, registry, hooks), then everything after it — enforcement configs, CLAUDE.md, the GitHub workflow, the filled profile — and ends with a baseline `pipeline check`. On a repo already set up it does only the missing steps.
---

# cl-pipeline-init — wire a repo to the framework

The one entry point for bringing a repo under the pipeline: `pipeline setup` does the files the engine owns, this skill does everything around it that needs judgment. Afterwards `cl-pipeline` drives the work and `cl-pipeline-check` audits — this skill isn't needed again, except to finish a wiring left half done.

This file writes the pinned framework's folder as `<framework>/…`: the bootstrap clone (§2) until setup has run, then `.pipeline/bin/pipeline --framework-root`. Commands written `pipeline <command>` run as `.pipeline/bin/pipeline <command>` once it exists.

## 1. Where the repo stands

| Repo has | Do |
|----------|----|
| no `.pipeline/framework.lock` | the full run: §2 → §5 |
| `.pipeline/framework.lock` | already set up — never run setup again. Go through §3 and §4 and do only what is missing. A different framework version is the human's `pipeline upgrade` (on an `infra/` branch), not this skill |

Work on a branch named `infra/pipeline-setup`, cut from the base branch. CI accepts it without a pipeline run because the base had no framework (SKL-FR-09) — as long as the shim, the lock and a filled profile are on it.

## 2. Bootstrap

1. **Ask the human once** for the framework repository URL and the version (`latest` unless they name one, e.g. `v0.1.0`).
2. **Check Node:** `node --version` must be 22.18 or newer. Older → stop and say so.
3. **Clone that version** into the scratch folder (not the repo):
   - `latest` → the highest release tag: `git ls-remote --tags --refs --sort=-version:refname <repository> 'v*'`, first line without a `-` (skip pre-releases);
   - `git clone --depth 1 --branch <version> <repository> <scratch>/pipeline-framework`.

   That clone is `<framework>` until §3 step 6.

## 3. Lay down the files (before setup)

Setup installs the write hook, and without a run that hook lets only `pipeline.profile` be written. So write every other file first. Never overwrite an existing file without showing the human the difference.

1. **Detect the vector** — the table in `<framework>/skills/cl-pipeline-check/SKILL.md` §2.1 (TypeScript: `tsconfig.json` + `package.json`; Java: `pom.xml` / `build.gradle` with Spring Boot). Neither → ask the human; never guess. Both → wire both, each over its own subtree.
2. **Adopt the enforcement configs** for the vector:
   - TypeScript: `<framework>/enforcement/typescript/dependency-cruiser.config.cjs` and `<framework>/enforcement/typescript/tsconfig.strict.json`, alias paths set to the host's `tsconfig` `paths`;
   - Java / Spring: `<framework>/enforcement/java-spring-boot/ArchitectureRulesTest.java` into the test source root, its base package set to the host's real package;
   - both: the checkers in `<framework>/enforcement/checkers/`.
3. **`CLAUDE.md` block:** "This repo is governed by the development pipeline. Use `cl-pipeline` for all feature / fix work and `cl-pipeline-check` to audit. Never write under `.pipeline/attestations/`. Engine: `.pipeline/bin/pipeline`."
4. **`.pipeline/attestations/README.md`:** one line — "Human-only. The agent never writes here."
5. **`.gitignore`:** add `.pipeline/evidence/*/testing/runs/` (captured test runs stay local). Never ignore `.pipeline/bin/`, `.pipeline/framework.lock` or `.claude/skills/`.
6. **GitHub CI**, per `<framework>/ci/README.md`:
   - copy `<framework>/ci/github/pipeline.yml` to `.github/workflows/pipeline.yml` and add the host's tool setup step (Java, `npm ci`, …);
   - add the CODEOWNERS lines from its §4 to `.github/CODEOWNERS`, with the owner the human names.

Then run setup from the clone, in the repo root:

```
node <scratch>/pipeline-framework/engine/src/cli/cli.ts setup <repository> <version|latest>
```

It writes the shim, the lock, `pipeline.profile` (from the template if there is none) with its Framework ref row, the two skills, the registry, and installs the Claude Code hooks and the git hooks. If it warns that `.gitignore` hides a file it wrote, fix `.gitignore` now. Delete the scratch clone; from here `<framework>` is `.pipeline/bin/pipeline --framework-root`.

## 4. Fill the profile (after setup)

`pipeline.profile` stays writable without a run. Replace every `{{placeholder}}` — CI refuses the setup branch while one is left. Detect what you can (repo layout, `tsconfig`, build files, existing `docs/`); ask the human only for the rest:

- **§1 host inputs** — base branch, documentation home, **test and production path globs** (Testing's write rules depend on them);
- **§2 milestones** — all on by default;
- **§3 rule sets** — the detected vector's on, the other vector's off;
- **§4 overrides** — each with a reason; switching off a Blocking rule also needs the human's sign-off file in `.pipeline/attestations/` (the human writes it);
- **§7 check commands** — the commands for the configs adopted in §3, one row per listed constraint.

A missing step that needs a file other than the profile on an already set-up repo: show the human the exact content to add, or do it later inside a run where the room allows it.

## 5. Baseline and hand-off

1. Run `pipeline check` — the baseline audit (no runs yet, so it checks nothing but proves the engine runs). Then the human's one-time steps:
   - each clone: `.pipeline/bin/pipeline githooks install`;
   - GitHub branch protection for `main` and `development`, check **`pipeline`** required (`<framework>/ci/README.md` §3);
   - review the changes, commit on `infra/pipeline-setup`, open the PR.
2. Report:

```
PIPELINE WIRED — <repo>
Framework: <repository> @ v0.1.0 (abc1234)
Vector: TypeScript · NestJS
Placed: shim · lock · profile (filled) · 2 skills · registry · hooks · enforcement (3) · CLAUDE.md · workflow · CODEOWNERS
Baseline (pipeline check): GatePassed — no runs yet
Next (human): githooks install per clone · branch protection · commit + PR on infra/pipeline-setup
Then: start work on a feature/ branch with cl-pipeline.
```

---

> **Install this skill by hand** into your global `~/.claude/skills/cl-pipeline-init/` — it runs before a repo has anything. It is the only skill installed by hand; `pipeline setup` places the other two.
