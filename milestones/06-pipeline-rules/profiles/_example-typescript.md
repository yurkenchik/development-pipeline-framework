> **Status:** worked example — a filled profile for a TypeScript service. Illustrative, not a live config.
> **Last updated at:** 2026-09-08 · Template: [`pipeline.profile.template.md`](./pipeline.profile.template.md).

# Pipeline Profile — `orders-service`

A small TypeScript payments-adjacent service, single team, one deployable. Shows a realistic narrowing: everything on, a handful of formatting rules demoted, one architecture rule disabled because the service has no shared-module obligations yet.

> **Iron Law**
> ```
> A DISABLED RULE IS AN EXPLICIT, RECORDED DECISION — NEVER A SILENT OMISSION.
> ```

---

## 1. Host inputs

| Input | Value |
|-------|-------|
| Repository / root | `git@example.com:acme/orders-service.git` |
| Architecture vector | `typescript` |
| Documentation style | Fragment set under `docs/designs/<feature>/` (README-mandatory, kebab fragments) |
| Base package / import alias root | `@domain/* @application/* @infrastructure/* @shared/*` |

---

## 2. Active milestones

| Milestone | Active | Reason if `off` |
|-----------|:------:|-----------------|
| 1 · Requirements Compliance | on | |
| 2 · System Design | on | |
| 3 · Architecture | on | |
| 4 · Documentation Maintenance | on | |
| 5 · Testing | on | |
| 6 · Pipeline Rules | on | |

---

## 3. Active rule-sets

| Rule-set | Prefix | Active | Reason if `off` |
|----------|--------|:------:|-----------------|
| Requirements | `REQ-` | on | |
| Architecture | `ARC-` | on | |
| Testing | `TST-` | on | |
| Project Formatting | `FMT-` | on | |
| Feature Isolation | `ISO-` | on | |

---

## 4. Per-rule overrides

All targeted rules verified `isolatable: true` in the registry.

| Rule ID | Override | Reason |
|---------|----------|--------|
| `ARC-136` | off | Extract-at-second-consumer — no second consumer exists; single service, no shared module yet. Re-enable when a package is extracted. |
| `ARC-159` | off | Curated published index — not a published module; no public entry surface to curate. |
| `FMT-060` | severity → Hardening | Max file size — legacy generated client file exceeds bound; demoted pending a scheduled split. |
| `FMT-004` | off | Zero-padded numeric prefixes — this repo has no ordered-sequence files. |

---

## 5. Severity gate policy

Defaults kept: Blocking fails, Should-fix must fix-or-waive, Hardening advisory.

---

## 6. Resolution record

- **Resolved at:** 2026-09-08T09:00:00Z
- **Active rules:** 508 of 513 _(example predates the `DSN-`/`DOC-` areas and Milestone 4's revival — counts are illustrative; 4 overrides: 3 disabled + 1 demoted)_
- **Disabled (with reasons):** `ARC-136`, `ARC-159`, `FMT-004` — see §4.
- **Registry hash / version:** `REGISTRY.md @ 2026-09-08`
