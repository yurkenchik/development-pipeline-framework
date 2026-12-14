> **Status:** pending — filled from `hooks/probe/run-probe.sh` (HK-FR-11).
> **Last updated at:** 2026-12-07

# Harness facts — what Claude Code actually does

Facts the G2 hooks rely on, checked in a real session rather than taken from the docs. Re-run the probe after a Claude Code upgrade.

| # | Question | Docs say | Observed | Claude Code version |
|---|----------|----------|----------|---------------------|
| F1 | Does a PreToolUse exit 2 block in `bypassPermissions`? | exit 2 blocks; mode behaviour not stated | — | — |
| F2 | Do subagent tool calls reach the hooks? | not stated | — | — |
| F3 | Do the user's `!` commands reach the hooks? | not stated | — (interactive check) | — |
| F4 | Does `MultiEdit` exist? | not listed | — | — |
| F5 | NotebookEdit's path field | not stated | — | — |

A fact that comes out against the pipeline is recorded here as a known hole with its backstop (G7 CI), never papered over.
