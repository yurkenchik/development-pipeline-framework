> **Status:** milestone — revived 2026-11-15 (FW-DEC-21); was a deferred placeholder.
> **Last updated at:** 2026-11-15 · **Milestone 4 of 7 — cross-cutting.** Rules: [`documentation.md`](../06-pipeline-rules/rules/documentation.md) (`DOC-`). Fragment shapes: [`/_templates/doc-fragments`](../../_templates/doc-fragments/).

# Milestone 4 — Documentation Maintenance

Keeps the project's documentation **structured, true, and current** — so the docs a milestone produced still describe the system after the next milestone changes it. The other milestones **produce** fragments; this one makes sure they are **kept**.

## Why it is cross-cutting

Documentation drifts at every step, not at one point in the ladder. So Milestone 4 does not wait its turn between Architecture and Testing; it runs **after every milestone gate**, scoped to the fragments that milestone was due to leave, and once more **in full after Milestone 5**, where it reconciles the docs against the code as built (FW-DEC-22). The number 4 stays for ladder stability.

```
 RunStart ─► 1 ─► [4] ─► 2 ─► [4] ─► 3 ─► [4] ─► 5 ─► [4 full + as-built reconciliation] ─► 6
```

## Core discipline

- **One workspace per capability**, a fixed fragment set, README the only mandatory file.
- **Lines, not files** — a task adds rows and History lines; new files only for an ADR, a review, or an incident.
- **No iteration folders** — correct in place; history lives in append-only logs.
- **Provenance on every claim** — `VERIFIED` · `VENDOR-CLAIMED` · `OWNER-STATED` · `ASSUMED ⏳`; unmarked claims are not allowed in.
- **Update-first** — docs change in the same change set as the code, or the change declares why not.
- **As-built reconciliation before production-ready.**

Where docs live and the routing map (which fact goes to which fragment) are **host inputs** ([documentation placement](../07-orchestrator/documentation-placement.md)); how they are kept is the framework's.

## Gate to pass

Every fragment due so far exists and is well-formed, the workspace README is complete and current, decision logs are untouched history, every claim is provenance-marked, and — at the full run — as-built docs match the code. Defined constraint-by-constraint in [`CONSTRAINTS.md`](./CONSTRAINTS.md), run as `ValidationRun::DocumentationMaintenance`.

## Files

| File | Purpose |
|------|---------|
| `CONSTRAINTS.md` | The gate: constraints `DM-01…DM-11`, what each milestone must leave, check kinds, layers. |
| [`/_templates/doc-fragments/`](../../_templates/doc-fragments/README.md) | The fragment shapes this milestone checks against. |
