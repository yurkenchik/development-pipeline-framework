> **Status:** rule catalogue — `DOC-` (Documentation Maintenance).
> **Last updated at:** 2026-11-15 · **Area:** Documentation · **Authority:** [Milestone 6 README](../README.md) · **Gated milestone:** [04 Documentation Maintenance](../../04-documentation-maintenance/).

# Pipeline Rules — Documentation (`DOC-`)

The `DOC-` catalogue governs how a project's documentation is **structured, kept true, and kept current** — the workspace, its fragments, provenance, and the update-first lifecycle. It is distilled from a working capability-workspace documentation system (one workspace per capability, a fixed fragment set, a provenance gate, an event → duty routing map, and layered enforcement), made product-neutral: **where** docs live, the routing map, and the ticket tracker are host inputs; **how** docs are kept is the framework's.

| # | Category | Rules |
|---|----------|-------|
| 1 | Workspace & fragment set | DOC-001 … DOC-008 |
| 2 | Slot discipline | DOC-009 … DOC-018 |
| 3 | Truth (provenance) | DOC-019 … DOC-023 |
| 4 | Lifecycle — keeping docs true | DOC-024 … DOC-034 |
| 5 | Placement | DOC-035 … DOC-036 |

---

## 1. Workspace & fragment set

### DOC-001 — One workspace per capability; tasks never get folders
- **Rule:** Documentation is grouped into one workspace per **capability** (a long-lived unit of the product). Tasks, tickets, iterations, and sessions never get their own folder; they leave entries inside the capability's workspace.
- **Defect prevented:** Task folders rot the moment the task closes, and a capability's truth fragments across dozens of dead folders nobody reads.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-002 — README.md is the only mandatory fragment
- **Rule:** Every workspace has a `README.md`. Every other fragment is created only when there is real content for it — never as an empty placeholder.
- **Defect prevented:** A workspace without an entry point cannot be found or navigated; empty placeholder fragments are noise that look like coverage.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-003 — The README carries a status header, a `## Files` map, and a `## History`
- **Rule:** The workspace README opens with a status header (status + date, owning repos, last updated at), maps **every** file in the workspace under exactly the heading `## Files` (no listed file missing, no present file unlisted), and ends with a dated `## History`.
- **Defect prevented:** Without a complete file map, fragments become orphans no reader finds; without History, nobody can tell what changed or when.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-004 — Fixed slots are UPPER-CASE; everything else is kebab-case
- **Rule:** The fixed slots `README`, `CONTEXT`, `BUSINESS_ANALYSIS`, `REQUIREMENTS`, `ARCHITECTURE`, `DECISIONS`, `BLOCKERS`, `ROADMAP`, `AS-BUILT*` are UPPER-CASE and always mean the same thing; every other file is kebab-case. A new UPPER-CASE name is a change to the framework's slot set, not a local choice.
- **Defect prevented:** Ad-hoc naming hides which file is authoritative for what; a reader cannot tell a slot from a free-form note.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-005 — No iteration folders, no versioned copies
- **Rule:** No `v2/`, dated-draft, or copied-and-edited versions of a document. A document is corrected in place; history lives in dated append-only logs. Dated filenames are allowed only where the date **is** the identity (reviews, incident records).
- **Defect prevented:** Iteration copies fork the truth; two versions of the same document diverge and readers trust the wrong one.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-006 — No loose files outside a workspace
- **Rule:** Every document in the host's documentation root belongs to a workspace (or to a declared shared shelf); no loose files.
- **Defect prevented:** Loose files have no owner, no file map, and no lifecycle; they go stale invisibly.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-007 — Every fragment carries a metadata header
- **Rule:** Every fragment opens with a metadata header: feature code, status, created, last updated at, last updated by.
- **Defect prevented:** A fragment with no status or date cannot be judged current; readers act on stale content.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-008 — Ticket IDs live in entries and commits, never in filenames
- **Rule:** Ticket / task IDs from the host's tracker stamp decision rows, History lines, and commit messages — never file or folder names.
- **Defect prevented:** Ticket-named files are task folders in disguise; the capability's truth scatters by ticket.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

## 2. Slot discipline

### DOC-009 — CONTEXT.md is a glossary only
- **Rule:** `CONTEXT.md` defines the capability's terms (its ubiquitous language) and nothing else — no problem statements, no designs, no implementation details. Terms defined there are used strictly across every other fragment.
- **Defect prevented:** A glossary that drifts into design prose stops being the place a term is defined; terms start meaning different things in different fragments.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-010 — BUSINESS_ANALYSIS.md has a fixed shape
- **Rule:** `BUSINESS_ANALYSIS.md` states the actors, the use cases, acceptance criteria per use case (Given / When / Then), business rules, non-functional requirements, and scope boundaries (in / out).
- **Defect prevented:** Business analysis without actors and use cases cannot feed requirements or a use-case model; without scope boundaries, scope creep has nothing to be measured against.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-011 — Decision entries carry what, why, impact, alternatives, and lineage
- **Rule:** Every `DECISIONS.md` entry has an ID, a date, what was decided, why, its impact, the alternatives rejected, and what it implements or supersedes. Open decisions are listed separately, each with a recommendation.
- **Defect prevented:** A decision recorded without its why and rejected alternatives is re-litigated every time someone new reads it.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-012 — Decision logs are append-only
- **Rule:** A decided entry in `DECISIONS.md` (or an accepted ADR) is never edited silently. A changed decision gets a new entry that cites the one it supersedes; the old entry stays, marked superseded.
- **Defect prevented:** Silently rewritten decisions destroy the audit trail; nobody can tell what was believed when the code was written.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-013 — ADRs are numbered, statused, and indexed
- **Rule:** Hard-to-reverse decisions with a deep design live as `adr/NNNN-<kebab-title>.md` with a status and a date, listed in `adr/README.md`; an ADR changes only through its status (`superseded-by`), never by silent edit.
- **Defect prevented:** Unindexed or silently edited ADRs make the design's lineage unrecoverable.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-014 — Every blocker has an owner and a mitigation, or is parked
- **Rule:** Every entry in `BLOCKERS.md` (blockers, risks, open questions) has an ID, an owner, a status, and either a mitigation / next step or an explicit `PARKED` marker with its trigger.
- **Defect prevented:** An unowned blocker is nobody's job and silently becomes a go-live surprise.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-015 — As-built docs are present-tense and superseding
- **Rule:** `AS-BUILT*.md` describes how the system behaves **today**, corrected in place when behaviour changes — never extended with dated "eras".
- **Defect prevented:** Appended eras force readers to reconstruct current behaviour from history, and they get it wrong.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-016 — Reviews are dated, frozen, and tracked elsewhere
- **Rule:** A formal review is `reviews/YYYY-MM-DD-<topic>.md`, with ID'd findings each carrying severity, consequence, and fix direction; once written it is frozen. Resolution progress lives in a separate living tracker, never by editing the review.
- **Defect prevented:** An edited review no longer shows what was found; resolution claims cannot be audited against the original finding.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-017 — ROADMAP is for long-run programs; build plans are implementation plans
- **Rule:** `ROADMAP.md` holds a long-run program (vision, numbered phases with status, success criteria). A capability's phased build plan is `implementation-plan.md`.
- **Defect prevented:** Build plans dressed as roadmaps outlive their build and mislead readers about what is still planned.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-018 — One concern per fragment; cross-link, don't duplicate
- **Rule:** Each fact has one home fragment; other fragments link to it. Requirements state the what, decisions the why, the implementation plan the how and when.
- **Defect prevented:** Duplicated facts drift apart; the reader cannot tell which copy is true.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

## 3. Truth (provenance)

### DOC-019 — Every non-obvious claim carries exactly one provenance mark
- **Rule:** Every non-obvious claim carries exactly one mark: `VERIFIED`, `VENDOR-CLAIMED`, `OWNER-STATED`, or `ASSUMED ⏳`. Unmarked claims are not allowed in; if a claim cannot be verified, it is marked `ASSUMED ⏳` or left out.
- **Defect prevented:** Unlabelled assumptions and hallucinations become "facts" that later decisions rest on.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-020 — VERIFIED cites its evidence
- **Rule:** A `VERIFIED` claim cites how it was verified: `file:line`, a command and its output, a commit, or a reproduced run.
- **Defect prevented:** "Verified" without evidence is an assumption with a confident label.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-021 — Every other mark carries its source or trigger
- **Rule:** `VENDOR-CLAIMED` names the source and date; `OWNER-STATED` names the date; `ASSUMED ⏳` names the trigger that will verify or refute it.
- **Defect prevented:** An assumption with no verification trigger is never revisited; a vendor claim with no source cannot be challenged.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-022 — A doc found wrong is fixed or flagged on the spot
- **Rule:** Whoever reads a doc and finds it wrong fixes it immediately if they can verify the correction, or marks it `⚠️ DISPUTED` with what is in doubt — never leaves it silently.
- **Defect prevented:** Known-wrong docs stay wrong because each reader assumes someone else will fix them.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-023 — Known gaps between docs and reality are standing warnings
- **Rule:** A known, unresolved gap between what the docs say and how the system behaves is stated at the top of the workspace README as a dated, verified standing warning until it is resolved.
- **Defect prevented:** A gap known only to whoever found it is rediscovered the hard way by everyone else.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

## 4. Lifecycle — keeping docs true

### DOC-024 — Read before write
- **Rule:** Work on a capability starts by reading its workspace README (and the fragments it points to) before touching code.
- **Defect prevented:** Work that ignores the recorded design re-decides settled questions and contradicts recorded decisions.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-025 — Docs change in the same change as the code, or the change declares why not
- **Rule:** Every change set (merge / pull request) declares its documentation impact: the fragments it updated, or `none` with a reason. Fragments impacted by the change are updated in the same change set.
- **Defect prevented:** "Docs later" never happens; the gap between docs and code widens with every merge.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-026 — A task leaves lines, not files
- **Rule:** A normal task adds rows and lines — a decision row, an in-place correction, a History line — not files. A new file appears only for a hard-to-reverse decision (ADR), a formal review, or a production incident.
- **Defect prevented:** Per-task files multiply until the workspace is a pile of stale notes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-027 — Every change to a workspace adds a History line
- **Rule:** Any change set that modifies a workspace's fragments adds one dated line to that README's `## History`.
- **Defect prevented:** Without a History line, nobody can tell when or why a fragment changed without digging through git.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-028 — Last-updated dates are current
- **Rule:** A fragment's `Last updated at` changes whenever the fragment changes, and the README's `Last updated at` is never older than the newest fragment in its workspace.
- **Defect prevented:** Stale dates make current docs look abandoned and abandoned docs look current.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-029 — The README agrees with the fragments it summarises
- **Rule:** Every summary in the README (status, phase list, counts, file purposes) agrees with the fragment it summarises; when a fragment's substance changes, the summary changes with it.
- **Defect prevented:** The README is the most-read file; a stale summary misleads more readers than any other stale doc.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-030 — Code citations in docs resolve
- **Rule:** Every code path a doc cites exists; a rename or move updates every citation in the same change set.
- **Defect prevented:** Dead citations send readers and agents to code that no longer exists, or worse, to the wrong code.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** mechanical

### DOC-031 — Superseded material is archived with a tombstone
- **Rule:** A superseded document moves to the host's archive and leaves a one-line tombstone at its old path pointing to the archive and its successor; it is never silently deleted.
- **Defect prevented:** Silent deletion breaks inbound links and erases why something was replaced.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-032 — As-built reconciliation before production-ready
- **Rule:** Before a feature is called production-ready, its as-built docs and requirement statuses are reconciled against the code as built: every behavioural claim is re-verified, every mismatch is fixed or recorded as a standing warning.
- **Defect prevented:** A feature ships with docs describing the design that was planned, not the system that was built.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-033 — Drift is swept periodically
- **Rule:** On a schedule, merged changes are compared against workspace updates and fragment dates; drift found is filed as work on the owning capability.
- **Defect prevented:** Per-change checks miss drift that accumulates across changes; without a sweep it is found only when it hurts.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-034 — Every task ends with a routing pass
- **Rule:** At the end of a task, every durable fact it produced is filed in its home fragment, provenance-marked; if nothing durable happened, nothing is written — and that is legal.
- **Defect prevented:** Facts learned in a session die with the session; the next session re-learns them.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

## 5. Placement

### DOC-035 — Knowledge and machinery are kept apart
- **Rule:** Documentation holds what is true about the product (it outlives every process). Pipeline machinery and run-state (`.pipeline/`, run reports, process registries) stay out of the documentation workspaces.
- **Defect prevented:** Process exhaust mixed into knowledge buries the facts and goes stale the moment the process ends.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment

### DOC-036 — One declared documentation home and routing map
- **Rule:** The host declares one documentation home and a routing map (which fact goes to which fragment); docs live there and nowhere else.
- **Defect prevented:** Docs scattered across repositories have no single source of truth; two homes means two diverging truths.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** documentation-review
- **Check:** judgment
