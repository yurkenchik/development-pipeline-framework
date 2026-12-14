> **Status:** as-built · **Feature:** {{FEAT}} · **Fragment:** AS-BUILT.
> **Created:** {{YYYY-MM-DD}} · **Last updated at:** {{YYYY-MM-DD}} · **Last updated by:** {{name}} · **Verified against:** {{repo @ commit}}

# {{Capability Name}} — As Built

> How the system behaves **today** — present tense, corrected **in place** when behaviour changes (DOC-015). No dated "eras": history lives in `DECISIONS.md` and the README History. Every behavioural claim is `VERIFIED` with evidence (DOC-020) or marked otherwise; this file is what the [as-built reconciliation](../../milestones/04-documentation-maintenance/CONSTRAINTS.md) re-checks before production-ready (DOC-032).

## 1. Behaviour

| Behaviour | Where (code citation) | Provenance |
|-----------|-----------------------|------------|
| {{what happens when …}} | `{{path/to/File.java:42}}` | VERIFIED {{YYYY-MM-DD}} |

## 2. Configuration that changes behaviour

| Setting | Default | Effect | Provenance |
|---------|---------|--------|------------|
| `{{NAME}}` | {{value}} | {{…}} | VERIFIED |

## 3. Known gaps vs the design

| Gap | Design says | System does | Tracked in |
|-----|-------------|-------------|------------|
| {{…}} | {{…}} | {{…}} | {{FEAT}}-BTL-NN |
