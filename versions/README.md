> **Status:** version ledger — the only file in `versions/` that changes after a release (one row per release).
> **Last updated at:** 2027-01-01 · Rules: [`../distribution/REQUIREMENTS.md`](../distribution/REQUIREMENTS.md) DST-FR-13/14 (OP-D8). How to release: [`../RELEASE-PIPELINE.md`](../RELEASE-PIPELINE.md).

# Versions

Each release has one notes file, `<version>.md`. It is written **before** the tag and **frozen** once tagged; a correction goes in the next version. Projects pin a version in `pipeline.profile` (`Framework ref`) and move only when they run `pipeline upgrade`.

## What a number promises

The bump says what an upgrading project should expect, not how much code changed.

| Bump | For a project that upgrades | Examples |
|------|-----------------------------|----------|
| **major** | A branch that passed may now fail, or the project must edit its own files. | New Blocking rule, tighter gate, new required profile row, shim or lock format change |
| **minor** | Additions only — nothing that passed starts failing. | New commands, advisory rules, optional profile rows |
| **patch** | Fixes — no verdict should change. | Clearer messages, bug fixes, docs |
| **initial** | The first release only. | — |

Pre-releases (`2.0.0-rc.1`) are installed only by name; `pipeline upgrade latest` skips them.

## Notes file sections

Every `<version>.md` has these 7 sections, in this order, none empty: **Summary · What changed · Why · How to apply · Where · Compatibility · Provenance**. Compatibility carries a `**Bump:** major|minor|patch|initial` line; the release check compares it with the numbers.

## Released versions

| Version | Date | Bump | Summary |
|---------|------|------|---------|
| [v0.4.0](0.4.0.md) | 2027-01-01 | minor | The human no longer writes `narration.md` (RC-07 retired): the two re-validation rounds close the Requirements room; `pipeline approve` is unchanged |
| [v0.3.1](0.3.1.md) | 2027-01-01 | patch | Six fixes for correct branches that were refused: testing scope (B11), red test-first commits (B12), composition root (B15), finished runs against later documents (B16), upgrade commits with new skill files (B10), claims with backticks (B17) |
| [v0.3.0](0.3.0.md) | 2026-12-26 | minor | `pipeline approve` replaces the design and architecture attestation files; `shared-understanding.md` (RC-08) retired; another feature's documents no longer fail a finished run (B9) |
| [v0.2.1](0.2.1.md) | 2026-12-21 | patch | `pipeline check` scopes a merged run to its own commits (B8); an upgrade merge no longer records a violation (B7) |
| [v0.2.0](0.2.0.md) | 2026-12-20 | minor | Fixes from online-news-magazine: git-ordered attestation freshness, no violations from a HEAD move, a correct shell guard, DM-04 judgment, retired requirements, documented parser shapes, due fragments on entry, bulk resolve |
| [v0.1.1](0.1.1.md) | 2026-12-20 | patch | Fix: ROADMAP.md written at Final is the engine's own — a run with leftover parked items can finish and merge green |
| [v0.1.0](0.1.0.md) | 2026-12-15 | initial | First release: rule catalogue, rooms engine, harness hooks, validators, git hooks + GitHub CI, version ledger |
