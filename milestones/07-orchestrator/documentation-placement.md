> **Status:** protocol — how host inputs are consumed to place output.
> **Last updated at:** 2026-09-08 · **Milestone 7 · Orchestrator.**

# Documentation Placement

The Orchestrator writes each milestone's artifacts into the **host project**, in the **host's documentation style**. Both are **inputs** — supplied per project, never framework content. This file defines how they are consumed and, critically, how they are prevented from affecting any outcome.

```
Iron Law
THE FRAMEWORK KNOWS HOW WE KEEP DOCUMENTATION — NOT WHERE, AND NOT IN WHAT TOOL.
Location and house style are inputs; they route and format output, and touch nothing else.
```

## 1. The two host inputs

| Input | Examples | What it decides |
|-------|----------|-----------------|
| **Repository layout** | monorepo vs. many repos; `docs/` vs. `documentation/`; where code lives | **Where** artifacts are written |
| **Documentation style** | fragment set vs. single-file; heading conventions; Notion/Confluence/Markdown; naming | **How** artifacts are formatted |

## 2. The separation that protects outcomes

```
        WORK  ─────────────►  MILESTONE LOGIC  ─────────────►  VERDICT
                              (pure; sees no host input)          │
                                                                  ▼
                                                            ARTIFACT (canonical)
                                                                  │
   host inputs ───────────────────────────────────────────►  PLACEMENT
   (repo layout, doc style)                              (route + format only)
                                                                  │
                                                                  ▼
                                                          written into host project
```

- **Milestone logic never receives a host input.** — Gates, verdicts, and corrections are computed on the work alone; placement happens strictly downstream of the verdict.
- **Placement is a rendering step.** — It takes an already-final canonical artifact and (a) chooses its location from the repo layout and (b) re-formats it into the house style. It can change neither the artifact's content-of-record nor its verdict.
- **Proof by swap.** — Run the same work against two different hosts (different repo layout, different doc tool); the verdicts, coverage map, and rule findings are identical — only the file paths and formatting differ.

## 3. The placement procedure

```
1. RESOLVE LOCATION
   read repo layout → map each artifact type to a target path
     (e.g. requirements → <docsRoot>/<feature>/REQUIREMENTS.md)
2. RESOLVE FORMAT
   read doc style → pick the renderer:
     fragment-set | single-file | external-tool export
3. RENDER
   canonical artifact → house style (headings, naming, fragment split)
4. WRITE
   place at the resolved path; record path in run-state
5. RECORD
   run-state notes: artifact → placed-at → style-applied
```

## 4. Style adapters

The framework ships the **canonical fragment shapes** in [`_templates/doc-fragments`](../../_templates/doc-fragments/README.md). A host may want them rendered differently; the Orchestrator selects a **style adapter**:

| Host style | Adapter behaviour |
|------------|-------------------|
| Fragment set (default) | Emit the canonical fragments as-is (README + core-design + decisions + …) |
| Single-file | Concatenate fragments under one document with the host's heading levels |
| External tool | Export the canonical Markdown to the tool's format; keep Markdown as the source of record |

- **The canonical artifact is always the source of record.** — Whatever a style adapter emits is a rendering; if the tool export and the canonical Markdown ever disagree, the Markdown wins.

## 5. What placement must never do

```
[ ] must NOT read a host input during any gate or verdict
[ ] must NOT change an artifact's content-of-record to fit a tool
[ ] must NOT let a missing/odd host layout block a verdict (verdict stands; placement is retried/queued)
[ ] must NOT invent structure the milestone did not produce
```

## Related

- [Orchestrator protocol](./orchestrator-protocol.md) · [Doc-fragment templates](../../_templates/doc-fragments/README.md) · [Milestone-state template](./run-state/_milestone-state.template.md)
