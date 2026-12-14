> **Status:** register of the framework's skills — the executable surface that makes the Markdown *bite*.
> **Last updated at:** 2026-11-15 · Each skill is a self-sufficient `SKILL.md` (+ `references/`) installable into a host repo's `.claude/skills/`.

# Skills

Three skills, one lifecycle. Wire the repo, then drive and audit for the life of the repo.

| Skill | Trigger | When | What it does |
|-------|---------|------|--------------|
| [`cl-pipeline-init`](./cl-pipeline-init/SKILL.md) | manual · once | Onboarding a repo | Runs `pipeline setup` (shim, lock, profile, skills, registry, hooks), then everything after it: enforcement configs, `CLAUDE.md`, the GitHub workflow, the filled profile, a baseline `pipeline check`. On a repo already set up it does only the missing steps. |
| [`cl-pipeline`](./cl-pipeline/SKILL.md) | continuous | Every feature / fix / improvement | The **driver**, on top of the engine: `pipeline status` → the room's work → `pipeline judge` → `pipeline gate` → `pipeline advance` (slices in Testing). The engine keeps the run and every verdict; the skill does the work and the judgment, hands human-only commands to the human, and stops if the engine can't run. |
| [`cl-pipeline-check`](./cl-pipeline-check/SKILL.md) | manual · on demand | Before a release · "is this compliant?" | The **auditor**. Runs `pipeline check` (every run in the repo — the verdict), then always adds its own review of the vector, framework and registry rules, reported only as `NeedsConsideration`. Read-only. |

## The lifecycle

```
        ┌──────────────────┐
        │ cl-pipeline-init │  once — wires the repo (vector, skills, enforcement, profile, CI)
        └────────┬─────────┘
                 │  from here the repo runs by the milestones on its own
        ┌────────┴──────────────────────────────┐
        ▼                                        ▼
 ┌──────────────┐  every task            ┌────────────────────┐  on demand
 │ cl-pipeline  │  drive to the gates    │ cl-pipeline-check  │  audit the whole repo
 └──────────────┘                        └────────────────────┘
```

## Division of labour

- **init** touches host-specific locations (the input side). **pipeline** and **check** never re-wire — they read `registry.json` + `pipeline.profile` and work.
- **pipeline** is *per-task and gated* (does this slice comply as I build it?). **check** is *whole-repo and manual* (does everything comply right now?).
- Both **pipeline** and **check** split rules into `mechanical` (enforcement layer / CI decides) and `judgment` (the AI decides), and both apply the **vector- and framework-specific** rules for the detected language — TypeScript (`ARC-157/158/159`, `ARC-164`) or Java/Spring (`ARC-160/161/162/163`, `ARC-164`).

> All three are installed by `cl-pipeline-init`. Install `cl-pipeline-init` itself into your global `~/.claude/skills/`; it installs the rest into the host repo.

## Wiring into a Claude Code CLI

A Claude Code CLI discovers skills by scanning these directories for `<skill-name>/SKILL.md` (each skill in its own folder). **For personal/project skills the folder name is the slash command** — so `cl-pipeline-check/` → `/cl-pipeline-check`. The `name:` frontmatter only matters when the skill is shipped inside a plugin.

| Scope | Path | Loaded in | Use for |
|-------|------|-----------|---------|
| **Personal** (global) | `~/.claude/skills/<skill>/` | every session on the machine | `cl-pipeline-init` (install by hand) |
| **Project** | `<repo>/.claude/skills/<skill>/` | that repo only | `cl-pipeline` + `cl-pipeline-check` (placed by init) |
| **Plugin** | `<plugin>/skills/<skill>/` (marketplace) | wherever the plugin is enabled | distributing the whole trio to many machines |

How they get there (FW-DEC-40):

- **`cl-pipeline` + `cl-pipeline-check`** — `pipeline setup` copies them into the repo's `.claude/skills/` and they are committed. `pipeline upgrade` replaces them with the new version's copies. The drift check (CI "Generated files") fails if a host copy differs from the pinned version, so don't edit them in the host, and don't symlink them.
- **`cl-pipeline-init`** — copied by hand into `~/.claude/skills/`; it runs before a repo has anything.

**Trigger behaviour** (set in frontmatter):
- `cl-pipeline` — auto-triggers from its `description` (it's the continuous driver) **and** is invokable as `/cl-pipeline`.
- `cl-pipeline-check` and `cl-pipeline-init` — carry `disable-model-invocation: true`, so they are **manual only** (`/cl-pipeline-check`, `/cl-pipeline-init`). The model never fires them on its own — which is what "manual trigger" and "wire once" require (auto-running `init` could re-wire a repo).

The installed skills find the framework through the shim: `.pipeline/bin/pipeline --framework-root` prints the pinned version's folder.
