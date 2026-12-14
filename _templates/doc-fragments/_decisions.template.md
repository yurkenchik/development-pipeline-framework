> **Status:** living log — append only, never rewrite history.
> **Created:** {{YYYY-MM-DD}} · **Last updated at:** {{YYYY-MM-DD}} · **Last updated by:** {{name}} · **Feature:** {{FEATURE}} · **Fragment:** DECISIONS.

# {{Feature Name}} — Decisions

> One row per decision. IDs are zero-padded and **never reused**. A decision reversed later gets a **new** row that cites the one it supersedes — the old row stays.

## 1. Decision log

| ID | Date | Decision (what) | Why | Impact | Alternatives rejected | Implements / supersedes | Provenance | Ticket |
|----|------|-----------------|-----|--------|-----------------------|-------------------------|------------|--------|
| {{FEATURE}}-DEC-01 | {{YYYY-MM-DD}} | {{what was decided}} | {{the defect avoided or value gained}} | {{what changes because of it}} | {{options and why not}} | {{BR/FR/ADR it implements}} | OWNER-STATED | {{ID}} |
| {{FEATURE}}-DEC-02 | {{YYYY-MM-DD}} | {{…}} | {{…}} | {{…}} | {{…}} | supersedes {{FEATURE}}-DEC-01 | VERIFIED | {{ID}} |

## 2. Open questions

| ID | Question | Recommendation | Owner | Status |
|----|----------|----------------|-------|--------|
| {{FEATURE}}-Q-01 | {{question}} | {{the framework's proposed answer — never a bare question}} | {{who}} | open |

> **How to use:** add a row the moment a decision is made (DOC-011); the log is append-only (DOC-012) — if a decision changes, add a superseding row and link it — do not edit the original. Promote an open question to a `-DEC-` row once answered.
