> **Status:** template — the branch's debt ledger, written to `.pipeline/evidence/<branch>/testing/debt.md` (TS-11). Human + agent.

# Debt ledger — {{branch}}

Every item is **resolved**, or **owned with a due date** — an untracked item fails TS-11. A `TODO` / `FIXME` the branch adds, and a skipped or disabled test (TS-05), cites its item's ID (`DEBT-NN`) on the same line or in a comment line right above.

| ID | Debt | Owner | Due | Status |
|----|------|-------|-----|--------|
| DEBT-01 | {{what is owed, and why it was deferred}} | {{name}} | {{YYYY-MM-DD}} | {{open / resolved}} |
