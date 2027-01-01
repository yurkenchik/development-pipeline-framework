> **Status:** rule catalogue — `REQ-` (Requirements Compliance).
> **Last updated at:** 2027-01-01 · **Area:** Requirements · **Authority:** [Milestone 6 README](../README.md) · **Gated milestone:** [01 Requirements Compliance](../../01-requirements-compliance/).

# Pipeline Rules — Requirements (`REQ-`)

The `REQ-` catalogue governs how requirements are captured, classified, negotiated, validated, traced, and gated to a production-ready bar. Every rule states the assertion, the defect it prevents, its severity, whether it can be toggled off independently, and where it is enforced. These rules are the gate checked during Milestone 1; a **Blocking** violation stops the pipeline.

| # | Category | Rules |
|---|----------|-------|
| 1 | Classification | REQ-001 … REQ-010 |
| 2 | Identification & ID scheme | REQ-011 … REQ-021 |
| 3 | Mandatory structure & fields | REQ-022 … REQ-032 |
| 4 | Negotiation with AI | REQ-033 … REQ-041 |
| 5 | Re-validation rounds | REQ-042 … REQ-050 |
| 6 | Business-outcome prediction | REQ-051 … REQ-059 |
| 7 | Traceability (requirement → code) | REQ-060 … REQ-070 |
| 8 | Production-ready & coverage gate | REQ-071 … REQ-080 |
| 9 | Scope discipline | REQ-081 … REQ-087 |
| 10 | Lifecycle & change control | REQ-088 … REQ-094 |

---

## 1. Classification

### REQ-001 — Exactly one classification per requirement
- **Rule:** Every requirement is classified as either **business** or **technical** — exactly one, never both, never neither.
- **Defect prevented:** Dual- or un-classified requirements blur ownership and acceptance, so nobody can say whether a business need or an engineering constraint is being satisfied.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-002 — Business requirements express outcomes, not mechanisms
- **Rule:** A business requirement (`{FEATURE}-BR-NN`) states a user- or business-facing outcome and MUST NOT prescribe implementation mechanism.
- **Defect prevented:** Mechanism baked into a business requirement freezes design prematurely and hides the real acceptance criterion.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-003 — Technical requirements express constraints or capabilities
- **Rule:** A technical requirement (`{FEATURE}-FR-NN`) states an engineering constraint, capability, or invariant the system must uphold, traceable to at least one business requirement or a stated cross-cutting policy.
- **Defect prevented:** Free-floating technical requirements accrete as gold-plating with no business justification.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-004 — No requirement without an owner
- **Rule:** Each requirement names a single accountable owner (business owner for BR, technical owner for FR).
- **Defect prevented:** Ownerless requirements are never re-validated and silently rot.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-005 — Classification is decided by the acceptance question
- **Rule:** Classify by asking "who accepts this — a business stakeholder or an engineer?"; the accepting role determines the class.
- **Defect prevented:** Inconsistent classification heuristics across a team produce a catalogue that cannot be reasoned about.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-006 — Split a mixed requirement, never straddle
- **Rule:** A requirement carrying both a business outcome and a technical constraint MUST be split into a BR and one or more FRs linked to it.
- **Defect prevented:** Straddling requirements pass review while half of them stay untested.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-007 — Feature code declared once
- **Rule:** Each feature declares a short uppercase Feature Code (e.g. `PAY`, `AUTH`) used as the prefix for every requirement, decision, and test ID in that feature.
- **Defect prevented:** Ad-hoc prefixes make IDs non-unique across features and break global traceability.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** mechanical

### REQ-008 — No implementation nouns in business requirements
- **Rule:** Business requirements MUST NOT name tables, queues, vendors, endpoints, or frameworks.
- **Defect prevented:** Vendor/tech nouns in a BR couple the business intent to a specific solution and leak into acceptance.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-009 — Cross-cutting constraints are technical requirements
- **Rule:** Security, compliance, performance, and reliability constraints are captured as technical requirements with explicit thresholds.
- **Defect prevented:** Non-functional needs left as prose never get a test and are discovered in production.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-010 — One requirement, one assertion
- **Rule:** A requirement states a single verifiable assertion; compound "and/or" requirements are decomposed.
- **Defect prevented:** Compound requirements pass partially and hide the unmet half behind a green tick.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

## 2. Identification & ID scheme

### REQ-011 — Every requirement has an identification code
- **Rule:** Every requirement carries a zero-padded ID `{FEATURE}-{BR|FR}-NN`.
- **Defect prevented:** Requirements without a stable handle cannot be traced to tests or code.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** mechanical

### REQ-012 — IDs are never reused
- **Rule:** A retired requirement's ID is retired permanently; new requirements take the next free number.
- **Defect prevented:** Recycling an ID silently repoints every historical reference (commits, tests, docs) to a different requirement.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-013 — IDs are zero-padded to a fixed width
- **Rule:** Requirement numbers are zero-padded to at least two digits (`BR-01`, not `BR-1`) consistently within a feature.
- **Defect prevented:** Mixed-width IDs sort wrong and break greppable ordering.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical
- **Earliest milestone:** 1

### REQ-014 — Decisions get their own ID family
- **Rule:** Design decisions use `{FEATURE}-DEC-NN`, distinct from requirement IDs.
- **Defect prevented:** Conflating decisions with requirements makes it impossible to tell "what we must do" from "how we chose to do it."
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-015 — Bottlenecks and risks get their own ID family
- **Rule:** Known bottlenecks/risks use `{FEATURE}-BTL-NN`.
- **Defect prevented:** Risks buried in prose are never tracked to mitigation.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### REQ-016 — ID appears in exactly one authoritative definition
- **Rule:** Each requirement is defined once, in the feature's `REQUIREMENTS.md`; everywhere else references the ID.
- **Defect prevented:** Duplicated definitions drift apart and produce contradictory acceptance criteria.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-017 — No orphan IDs
- **Rule:** Every ID referenced in code, tests, or docs MUST resolve to a defined requirement.
- **Defect prevented:** Dangling references mask deleted requirements and give false traceability.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-018 — No orphan requirements
- **Rule:** Every defined requirement MUST be referenced by at least one test ID and one implementation site before the feature is production-ready.
- **Defect prevented:** Requirements with no test and no code are aspirational, not delivered.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-019 — Feature codes are globally unique
- **Rule:** No two features share a Feature Code within the same repository or program.
- **Defect prevented:** Colliding feature codes make IDs ambiguous across features.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-020 — Test IDs derive from requirement IDs
- **Rule:** Test IDs are derived from the requirement they verify (`{FEATURE}-{BR|FR}-NN-<LEVEL>-TST-NN`).
- **Defect prevented:** Independently-numbered tests can't be mechanically mapped back to requirements.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-021 — Related IDs reuse the feature prefix
- **Rule:** All ID families for a feature (BR/FR/DEC/BTL/TST) share the feature prefix.
- **Defect prevented:** Divergent prefixes fracture a feature's traceability graph.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** mechanical

## 3. Mandatory structure & fields

### REQ-022 — Every requirement carries an Acceptance clause
- **Rule:** Each requirement states an **Acceptance** condition in observable terms.
- **Defect prevented:** Without acceptance, "done" is a matter of opinion and cannot be tested.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-023 — Every requirement lists its Tests
- **Rule:** Each requirement lists the test IDs that verify it under a **Tests** field.
- **Defect prevented:** Requirements without named tests can't be shown to be covered.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-024 — Every requirement lists its Linked-to decisions
- **Rule:** Each requirement lists the `DEC` IDs that shaped it under a **Linked-to** field, when any exist.
- **Defect prevented:** Losing the decision trail makes future changes re-litigate settled trade-offs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-025 — Acceptance is observable and binary
- **Rule:** Acceptance conditions are phrased so an observer can answer met/not-met without judgement calls.
- **Defect prevented:** Fuzzy acceptance ("works well") can never fail, so it never gates.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-026 — Business requirements state the value
- **Rule:** Each BR includes the concrete value/benefit it delivers ("so that …").
- **Defect prevented:** Valueless requirements survive prioritisation and consume budget.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-027 — No file paths or code snippets in requirements
- **Rule:** Requirement text MUST NOT embed concrete file paths or code — these belong in implementation docs.
- **Defect prevented:** Embedded paths/snippets go stale within a sprint and make requirements untrustworthy.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-028 — Thresholds are numeric
- **Rule:** Any performance, retention, or reliability requirement states a numeric threshold with units.
- **Defect prevented:** "Fast" and "soon" cannot be tested; only numbers can.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-029 — Error and edge behaviour is a requirement, not an afterthought
- **Rule:** Failure modes, error responses, and boundary conditions are captured as their own requirements.
- **Defect prevented:** Happy-path-only requirements produce systems that collapse on the first edge case.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-030 — Status is tracked per requirement
- **Rule:** Each requirement carries a status (Pending / In-progress / Done / Deferred / Dropped).
- **Defect prevented:** Without per-requirement status, progress is guessed and gates fire blind.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-031 — Invariants are named
- **Rule:** Requirements that assert an always-true invariant name it explicitly (e.g. "balance never negative").
- **Defect prevented:** Unnamed invariants can't be turned into property tests or guards.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-032 — Requirements are written before design and code
- **Rule:** No design artifact or implementation is produced for a requirement before that requirement exists and is accepted.
- **Defect prevented:** Code-first work invents requirements retroactively to match what was built.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

## 4. Negotiation with AI

### REQ-033 — Requirements are negotiated, not dictated
- **Rule:** Every requirement passes an explicit AI ↔ human negotiation before acceptance.
- **Defect prevented:** Unchallenged requirements ship the first idea, missing better framings and hidden gaps.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-034 — One sharp question at a time
- **Rule:** During negotiation, ask a single focused question at a time, each carrying a recommendation.
- **Defect prevented:** Question barrages bewilder the human and produce shallow answers.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-035 — Explore before asking
- **Rule:** If a question can be answered by inspecting existing artifacts, inspect them instead of asking.
- **Defect prevented:** Asking what could be discovered wastes the human's attention and erodes trust.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-036 — AI surfaces what the human may be wrong about
- **Rule:** The AI must explicitly flag assumptions the human may hold that appear incorrect or risky.
- **Defect prevented:** Silent agreement lets a wrong premise propagate through the whole feature.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-037 — AI focuses on what matters most first
- **Rule:** Negotiation addresses the highest-impact / highest-uncertainty requirements before minor ones.
- **Defect prevented:** Bikeshedding low-risk items while the load-bearing decisions go unexamined.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-038 — Terms are challenged against a glossary
- **Rule:** Ambiguous domain terms are pinned to a shared glossary/definition before use in a requirement.
- **Defect prevented:** The same word meaning two things to two people produces two incompatible implementations.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-039 — Edge-case scenarios are elicited, not assumed
- **Rule:** The AI stress-tests each requirement with concrete edge scenarios the human must resolve.
- **Defect prevented:** Assumed edge behaviour becomes an unplanned production incident.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-040 — No advancing on an unconfirmed shared understanding
- **Rule:** The pipeline does not leave Milestone 1 until the human confirms a shared understanding of the requirements.
- **Defect prevented:** Proceeding on a false consensus builds the wrong thing efficiently.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-041 — The human owns the scenarios
- **Rule:** The human decides the major scenarios and confirms them in the re-validation rounds; the AI assists, it does not substitute.
- **Defect prevented:** A human who leaves the scenarios to the AI can't validate the feature, and defers judgement they alone can make.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

## 5. Re-validation rounds

### REQ-042 — At least two re-validation rounds
- **Rule:** Every requirement passes ≥2 distinct re-validation rounds against real business value before acceptance.
- **Defect prevented:** Single-pass requirements encode the first draft's blind spots.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-043 — Each round has a distinct lens
- **Rule:** Re-validation rounds use different lenses (e.g. value, feasibility, risk, edge-completeness) — not the same review twice.
- **Defect prevented:** Repeating one lens re-confirms the same bias and finds nothing new.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-044 — Re-validation is recorded
- **Rule:** Each round records what changed, what was confirmed, and what remained open, with a date.
- **Defect prevented:** Unrecorded validation can't be audited and is indistinguishable from no validation.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-045 — A changed requirement re-enters re-validation
- **Rule:** Any material edit to an accepted requirement resets its re-validation count.
- **Defect prevented:** Editing an accepted requirement smuggles unvalidated changes past the gate.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-046 — Business value is re-confirmed, not assumed to persist
- **Rule:** Re-validation re-confirms the business value still holds given current context, not just internal consistency.
- **Defect prevented:** Requirements outlive the market condition that justified them.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-047 — Contradictions are resolved, not deferred
- **Rule:** Re-validation that surfaces a contradiction between requirements MUST resolve it before proceeding.
- **Defect prevented:** Contradictory requirements force an arbitrary silent choice at implementation time.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-048 — Assumptions are labelled and tracked
- **Rule:** Any requirement resting on an unverified assumption labels it and tracks it to verification.
- **Defect prevented:** Assumptions treated as facts become the root cause of the next incident.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-049 — Rejected requirements are recorded with a reason
- **Rule:** A requirement dropped in re-validation is retained with its rejection reason, not deleted.
- **Defect prevented:** Silently deleted requirements get re-proposed and re-debated indefinitely.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-050 — Re-validation involves the accountable owner
- **Rule:** The requirement's owner participates in its re-validation.
- **Defect prevented:** Validation without the owner produces changes the owner never agreed to.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

## 6. Business-outcome prediction

### REQ-051 — Every business requirement predicts a concrete outcome
- **Rule:** Each BR states a concrete, measurable outcome it is expected to produce.
- **Defect prevented:** Requirements with no predicted outcome can't be judged a success or failure after shipping.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-052 — Predicted outcomes are measurable
- **Rule:** Each predicted outcome names a metric and a target (direction + magnitude + timeframe).
- **Defect prevented:** Unmeasurable predictions can be declared successful regardless of reality.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-053 — Baseline is captured before the change
- **Rule:** The current baseline of each outcome metric is recorded before implementation.
- **Defect prevented:** Without a baseline, post-launch measurement can't show whether anything improved.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-054 — Outcomes name their measurement source
- **Rule:** Each outcome names where and how it will be measured (dashboard, log, event, report).
- **Defect prevented:** Outcomes with no measurement source are never actually measured.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-055 — A failing outcome has a defined response
- **Rule:** Each predicted outcome states what happens if the target is missed (iterate / roll back / accept).
- **Defect prevented:** Missed targets with no plan turn into indefinite "we'll look into it."
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-056 — Leading and lagging indicators are distinguished
- **Rule:** Outcome metrics label whether they are leading (early signal) or lagging (final result).
- **Defect prevented:** Judging a feature only by lagging metrics delays detection of failure by weeks.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-057 — Counter-metrics guard against local wins
- **Rule:** Each outcome names a counter-metric that must not regress ("improve X without harming Y").
- **Defect prevented:** Optimising one metric while silently degrading another is a hidden net loss.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-058 — Technical requirements trace to a business outcome
- **Rule:** Each FR traces (directly or via a BR) to a business outcome it serves.
- **Defect prevented:** Technical work with no line to business value is effort with no return.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-059 — Outcomes are reviewed after launch
- **Rule:** Predicted outcomes are compared to actuals within their stated timeframe, and the delta recorded.
- **Defect prevented:** Never checking predictions against reality means the team never calibrates.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** post-launch-review
- **Check:** judgment

## 7. Traceability (requirement → code)

### REQ-060 — Code implementing a requirement is annotated with its ID
- **Rule:** Every code block implementing a requirement carries that requirement's identification code in a comment or doc-string.
- **Defect prevented:** Unannotated code can't be shown to satisfy a requirement, and refactors silently drop coverage.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** mechanical

### REQ-061 — Tests are annotated with their requirement ID
- **Rule:** Every test carries the ID of the requirement it verifies as a code comment.
- **Defect prevented:** Tests with no requirement link can't demonstrate coverage of the catalogue.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-062 — Forward trace: requirement → test → code
- **Rule:** For each requirement it is possible to enumerate its tests and its implementation sites.
- **Defect prevented:** A broken forward trace hides whether a requirement is delivered.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-063 — Backward trace: code → requirement
- **Rule:** For each non-trivial implementation site it is possible to name the requirement it serves.
- **Defect prevented:** Code with no owning requirement is unexplained scope no one can safely delete.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-064 — A Definition-of-Done back-links each artifact
- **Rule:** The feature's Definition-of-Done lists each delivered artifact with the requirement IDs it satisfies (a "Value:" line).
- **Defect prevented:** Without a DoD map, "done" can't be audited against the requirement set.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-065 — Annotation uses the canonical ID, verbatim
- **Rule:** Annotations use the exact requirement ID string; no paraphrase, no near-miss.
- **Defect prevented:** Misspelled IDs break mechanical trace tooling and give false negatives.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### REQ-066 — Deleting a requirement flags its annotations
- **Rule:** Retiring a requirement triggers a sweep for its annotations, which are removed or repointed.
- **Defect prevented:** Stale annotations to dead requirements corrupt the trace graph.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-067 — Trace is greppable
- **Rule:** IDs are formatted so a plain text search resolves every occurrence.
- **Defect prevented:** Non-greppable IDs make traceability a manual, error-prone hunt.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### REQ-068 — One requirement may map to many code sites, and that is recorded
- **Rule:** When a requirement spans multiple sites, all sites carry the annotation.
- **Defect prevented:** Annotating only one of several sites understates the blast radius of a change.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-069 — Shared/library code annotates the requirements it fulfils across consumers
- **Rule:** Requirement annotations survive extraction into shared modules and name the consuming requirement(s).
- **Defect prevented:** Extracting code into a library loses the requirement link and orphans coverage.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-070 — Trace completeness is a gate input
- **Rule:** The production-ready gate consumes the forward+backward trace; an incomplete trace blocks it.
- **Defect prevented:** Shipping with an incomplete trace means shipping unverified requirements.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

## 8. Production-ready & coverage gate

### REQ-071 — The 95% coverage bar
- **Rule:** A feature is production-ready only when its requirements are covered (traced requirement → test → code) at 95%+; below that it is not production-ready.
- **Defect prevented:** Shipping below the bar releases requirements that were never verified.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-072 — Coverage means traceable completeness, not line count
- **Rule:** "Coverage" is measured as the fraction of requirements with an owning test and owning implementation, not a raw line-coverage percentage.
- **Defect prevented:** A high line-coverage number can hide entire untested requirements.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-073 — No unaddressed technical debt at the gate
- **Rule:** Any known technical debt is either resolved or explicitly accepted with an owner and a due date before production-ready.
- **Defect prevented:** Silent debt at release becomes the untracked cause of future failures.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-074 — Coverage is expressed as a coverage map
- **Rule:** The feature maintains a coverage map (requirement → tests → status), not merely a percentage.
- **Defect prevented:** A bare percentage can't show *which* requirements are the uncovered 5%.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-075 — The uncovered remainder is named and justified
- **Rule:** Any requirement below the bar is listed explicitly with the reason it is not yet covered.
- **Defect prevented:** An anonymous gap can't be risk-assessed or scheduled.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-076 — Blocking-severity requirements have zero tolerance
- **Rule:** Requirements marked as invariants or safety/compliance-critical must be at 100% coverage regardless of the 95% aggregate.
- **Defect prevented:** Averaging lets a critical requirement slip through inside the allowed 5%.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-077 — Production-ready is a state, reached only after all gates
- **Rule:** "Production-ready" is declared only when every enabled gate across milestones is green.
- **Defect prevented:** Declaring readiness on partial evidence normalises shipping half-done work.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-078 — The gate result is recorded
- **Rule:** The production-ready determination is recorded with its coverage figure, debt status, and date.
- **Defect prevented:** Unrecorded gate results can't be audited or contested later.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-079 — A red gate stops the pipeline
- **Rule:** A failed production-ready gate halts progression; work does not proceed "to fix later."
- **Defect prevented:** Advancing past a red gate accumulates compounding, entangled defects.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-080 — Coverage does not regress
- **Rule:** A change that lowers a feature's requirement coverage below its prior level is blocked unless the dropped requirements are formally retired.
- **Defect prevented:** Silent coverage erosion returns a shipped feature to non-production-ready without notice.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

## 9. Scope discipline

### REQ-081 — Out-of-scope is stated explicitly
- **Rule:** Each feature declares an explicit Out-of-Scope list.
- **Defect prevented:** Undeclared scope boundaries invite scope creep that nobody agreed to.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-082 — Deferred is distinguished from out-of-scope
- **Rule:** Work postponed (deferred) is labelled distinctly from work explicitly excluded (out-of-scope).
- **Defect prevented:** Conflating the two loses track of what will return versus what never will.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-083 — New scope enters as a new requirement, not an edit
- **Rule:** Additional scope discovered mid-flight is added as a new requirement (with its own ID and re-validation), never smuggled into an existing one.
- **Defect prevented:** Growing an accepted requirement bypasses classification and re-validation.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-084 — Scope maps to milestones
- **Rule:** In-scope requirements are assigned to a delivery milestone/phase.
- **Defect prevented:** Unphased scope produces an unschedulable, all-or-nothing release.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-085 — Minimum viable slice is identified
- **Rule:** The requirement set identifies the minimum slice that delivers standalone value.
- **Defect prevented:** Without an MVP slice, nothing ships until everything ships.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-086 — Dependencies between requirements are declared
- **Rule:** Requirements that depend on others declare the dependency.
- **Defect prevented:** Hidden dependencies cause a requirement to be built before its prerequisite exists.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-087 — Scope changes are dated and attributed
- **Rule:** Every scope addition/removal is recorded with a date and the person who authorised it.
- **Defect prevented:** Unattributed scope changes make accountability impossible.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

## 10. Lifecycle & change control

### REQ-088 — Requirements are versioned append-only
- **Rule:** Requirement history is append-only; edits add a dated change entry rather than overwriting silently.
- **Defect prevented:** Overwriting history loses the record of what was agreed and when.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-089 — A superseded requirement points to its successor
- **Rule:** When a requirement is replaced, it is marked superseded and links to the requirement that replaces it.
- **Defect prevented:** Orphaned superseded requirements get re-implemented alongside their successors.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-090 — Provenance is marked
- **Rule:** Each requirement marks the confidence/source of its facts (verified / stated / assumed).
- **Defect prevented:** Treating an assumption with the same weight as a verified fact misplaces trust.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-091 — Requirement changes propagate to tests and code
- **Rule:** A changed requirement triggers review of its linked tests and code annotations in the same change.
- **Defect prevented:** Changing a requirement without touching its tests leaves tests asserting the old behaviour.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-092 — Dropped requirements clean up their trace
- **Rule:** Dropping a requirement removes or retires its tests and annotations in the same change.
- **Defect prevented:** Tests for a dropped requirement fail forever or, worse, pass and mislead.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### REQ-093 — The requirement catalogue has a single source of truth
- **Rule:** There is exactly one authoritative requirement catalogue per feature; copies elsewhere are references.
- **Defect prevented:** Multiple catalogues drift and produce conflicting acceptance.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** requirements-review
- **Check:** judgment

### REQ-094 — The requirement doc is updated before the work is called done
- **Rule:** Requirement status and history are updated as part of the change that satisfies them, not afterwards.
- **Defect prevented:** Deferred doc updates never happen, so the catalogue lies about reality.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment
