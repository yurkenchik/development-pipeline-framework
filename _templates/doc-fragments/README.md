> **Status:** the canonical doc-fragment set + the discipline that governs it.
> **Last updated at:** 2026-11-15 · **Repo-wide templates.** These are the artifact _shapes_; where they are placed and in what tool is a host [input](../../milestones/07-orchestrator/documentation-placement.md).

# Doc-Fragment Templates

A capability's documentation is a **workspace of small fragments**, not one growing page. The rules that govern it are the `DOC-` catalogue ([`documentation.md`](../../milestones/06-pipeline-rules/rules/documentation.md)), checked by [Milestone 4](../../milestones/04-documentation-maintenance/). This folder holds the canonical shapes the pipeline emits. The Orchestrator renders them into the host's documentation style at [placement](../../milestones/07-orchestrator/documentation-placement.md) time.

```
Iron Law
A NORMAL TASK LEAVES LINES, NOT FILES.
New fragment files appear only for a real decision, a formal review, or a production incident — never per iteration.
```

## 1. The rule of the set

- **One workspace per capability.** — A long-lived unit of the product gets one folder; tasks and iterations never do (DOC-001).
- **`README.md` is the only mandatory fragment.** — Create the others **when there is content for them**, not up front; an empty `BLOCKERS.md` is noise (DOC-002).
- **UPPER-CASE names are fixed slots** (`README`, `CONTEXT`, `BUSINESS_ANALYSIS`, `REQUIREMENTS`, `ARCHITECTURE`, `DECISIONS`, `BLOCKERS`, `ROADMAP`, `AS-BUILT*`) — reserved, always mean the same thing. **kebab-case for everything else** (`core-design.md`, `implementation-plan.md`, `happy-path.md`) (DOC-004).
- **No iteration folders, ever.** — There is no `v2/`, no `2026-09-08-draft/`; a fragment is corrected **in place**, and history lives in the README `## History` and `DECISIONS.md`.

## 2. The fragment set

| Fragment | Slot | Purpose | Create when |
|----------|------|---------|-------------|
| `README.md` | fixed | Binds the set: status header, the `## Files` map, `## History`, standing warnings | Always |
| `CONTEXT.md` | fixed | Glossary only — the capability's ubiquitous language | A term needs a strict meaning |
| `BUSINESS_ANALYSIS.md` | fixed | Actors · use cases · Given/When/Then · business rules · NFRs · scope | Milestone 1 starts |
| `REQUIREMENTS.md` | fixed | BR/FR requirements ([template](../../milestones/01-requirements-compliance/_templates/)) | Milestone 1 runs |
| `core-design.md` | kebab | TL;DR · Why · Key Concepts · Impact | Milestone 2 has a design to state |
| `happy-path.md` | kebab | The end-to-end success scenarios, numbered | The flow is designed |
| `ARCHITECTURE.md` | fixed | Context map + design inventory ([template](../../milestones/03-architecture/_templates/ARCHITECTURE.template.md)) | Milestone 3 runs |
| `DECISIONS.md` | fixed | Dated, ID'd, append-only decision log | Any non-trivial decision is made |
| `adr/NNNN-*.md` | dir | Hard-to-reverse decisions with a deep design, indexed in `adr/README.md` | A decision is hard to reverse ∧ surprising ∧ a real trade-off |
| `BLOCKERS.md` | fixed | Blockers, risks, open questions — each owned, mitigated or PARKED | A real blocker, risk, or question appears |
| `implementation-plan.md` | kebab | Ordered, testable build plan (blue-green-red) | Build is planned |
| `AS-BUILT.md` | fixed | How the system behaves today — present tense, verified | Code exists (Milestone 5) |
| `reviews/YYYY-MM-DD-*.md` | dir | Frozen review registers (findings F-NN) | A formal review runs |
| `ROADMAP.md` | fixed | Long-run programs only (vision, phases, success criteria) | The capability is a multi-phase program |

Copy the matching `_*.template.md` in this folder to create a fragment.

## 3. The README `## Files` table

Every feature README carries a `## Files` table mapping each present fragment to its purpose — **so conformance is greppable**. Grep for `## Files` and you find every feature index in the project.

## 4. Provenance marks

Every non-obvious claim in any fragment carries one — so a reader knows how much to trust it:

| Mark | Meaning |
|------|---------|
| **VERIFIED** | Observed directly in code / tests |
| **VENDOR-CLAIMED** | Stated by a third party, not independently confirmed |
| **OWNER-STATED** | Asserted by the human owner |
| **ASSUMED ⏳** | Working assumption — must be resolved before it gates |

## 5. What a task leaves behind

```
A normal task:
  + advances rows in existing fragments (REQUIREMENTS, DECISIONS)
  + corrects core-design / implementation-plan in place
  + adds one README `## History` line
A new file only when:
  · a formal decision → a DECISIONS.md row (not a file); an ADR only if hard-to-reverse ∧ surprising ∧ a real trade-off
  · a formal review or a production incident → its own dated fragment
```

## 6. Files

| File | Purpose |
|------|---------|
| `_readme.template.md` | Workspace README: status header, `## Files`, `## History`, standing warnings |
| `_context.template.md` | Glossary fragment shape |
| `_business-analysis.template.md` | Business-analysis fragment shape |
| `_core-design.template.md` | Core design fragment shape |
| `_happy-path.template.md` | Success-scenarios fragment shape |
| `_decisions.template.md` | Decision-log fragment shape |
| `_adr.template.md` | ADR shape |
| `_blockers.template.md` | Blockers / risks / open-questions fragment shape |
| `_implementation-plan.template.md` | Build-plan fragment shape |
| `_as-built.template.md` | As-built fragment shape |
| `_review.template.md` | Frozen review register shape |

> **How to use:** these are shapes, not homes. The Orchestrator places rendered fragments into the host repo per its layout and style; the Markdown here is always the source of record.
