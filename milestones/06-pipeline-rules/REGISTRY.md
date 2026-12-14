> **Status:** the machine-navigable index of the whole rule catalogue — the Orchestrator reads this (and `registry.json`) to know which rules are active and which are machine-checkable.
> **Last updated at:** 2026-11-15 · **Authority:** the per-area files under [`rules/`](./rules/) are the source of truth; this registry + [`registry.json`](./registry.json) are generated from them by [`tools/build-registry.mjs`](./tools/build-registry.mjs) — never edit by hand.

# Pipeline Rules — Registry

**570 rules** across 7 areas. **Check** = how a rule is verified: `mechanical` (a validator/linter/CI can decide it) or `judgment` (only an AI reviewer or human can). The mechanical subset is what the enforcement layer wires to pre-commit + CI; the judgment subset is what the `cl-pipeline` skill loads for the AI to consult. **Earliest** = the first milestone at which the rule can be evaluated (FW-DEC-05).

## Totals

| Area | Prefix | File | Rules | Blocking | Should-fix | Hardening | Isolatable | Mechanical | Judgment |
|------|--------|------|------:|---------:|-----------:|----------:|-----------:|-----------:|---------:|
| Requirements | `REQ-` | [`rules/requirements.md`](./rules/requirements.md) | 94 | 35 | 40 | 19 | 64 | 7 | 87 |
| System Design | `DSN-` | [`rules/system-design.md`](./rules/system-design.md) | 10 | 8 | 2 | 0 | 2 | 0 | 10 |
| Documentation | `DOC-` | [`rules/documentation.md`](./rules/documentation.md) | 36 | 7 | 23 | 6 | 28 | 16 | 20 |
| Architecture | `ARC-` | [`rules/architecture.md`](./rules/architecture.md) | 171 | 73 | 96 | 2 | 61 | 27 | 144 |
| Testing | `TST-` | [`rules/testing.md`](./rules/testing.md) | 93 | 29 | 44 | 20 | 81 | 4 | 89 |
| Project Formatting | `FMT-` | [`rules/formatting.md`](./rules/formatting.md) | 94 | 10 | 58 | 26 | 66 | 55 | 39 |
| Feature Isolation | `ISO-` | [`rules/feature-isolation.md`](./rules/feature-isolation.md) | 72 | 22 | 42 | 8 | 59 | 3 | 69 |
| **All** | | | **570** | **184** | **305** | **81** | **361** | **112** | **458** |

- **Severity** — `Blocking` fails the gate; `Should-fix` must be fixed or waived; `Hardening` is advisory.
- **Isolatable** — `true` = can be toggled off independently in a `pipeline.profile`; `false` = core, disable the whole area or nothing.
- **Check** — `mechanical` = enforced deterministically (see [`../06-pipeline-rules`](./) enforcement layer); `judgment` = consulted by the AI via the `cl-pipeline` skill.

## By earliest milestone

| Earliest milestone | Rules | Blocking | Should-fix | Hardening | Isolatable | Mechanical | Judgment |
|--------------------|------:|---------:|-----------:|----------:|-----------:|-----------:|---------:|
| 0 · Run start (Orchestrator) | 24 | 6 | 14 | 4 | 20 | 1 | 23 |
| 1 · Requirements Compliance | 66 | 20 | 31 | 15 | 49 | 4 | 62 |
| 2 · System Design | 28 | 9 | 13 | 6 | 18 | 1 | 27 |
| 3 · Architecture | 63 | 32 | 30 | 1 | 27 | 2 | 61 |
| 4 · Documentation Maintenance | 36 | 7 | 23 | 6 | 28 | 16 | 20 |
| 5 · Testing | 351 | 109 | 194 | 48 | 218 | 88 | 263 |
| After launch — not a milestone gate | 1 | 0 | 0 | 1 | 1 | 0 | 1 |
| Framework release — not a host gate | 1 | 1 | 0 | 0 | 0 | 0 | 1 |

## Requirements (`REQ-`) — 94 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `REQ-001` | Exactly one classification per requirement | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-002` | Business requirements express outcomes, not mechanisms | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-003` | Technical requirements express constraints or capabilities | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-004` | No requirement without an owner | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-005` | Classification is decided by the acceptance question | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-006` | Split a mixed requirement, never straddle | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-007` | Feature code declared once | Blocking | true | false | mechanical | requirements-review | 1 |
| `REQ-008` | No implementation nouns in business requirements | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-009` | Cross-cutting constraints are technical requirements | Blocking | true | true | judgment | requirements-review | 1 |
| `REQ-010` | One requirement, one assertion | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-011` | Every requirement has an identification code | Blocking | true | false | mechanical | requirements-review | 1 |
| `REQ-012` | IDs are never reused | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-013` | IDs are zero-padded to a fixed width | Hardening | true | true | mechanical | pre-commit | 1 |
| `REQ-014` | Decisions get their own ID family | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-015` | Bottlenecks and risks get their own ID family | Hardening | true | true | judgment | design-review | 2 |
| `REQ-016` | ID appears in exactly one authoritative definition | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-017` | No orphan IDs | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-018` | No orphan requirements | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-019` | Feature codes are globally unique | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-020` | Test IDs derive from requirement IDs | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-021` | Related IDs reuse the feature prefix | Hardening | true | true | mechanical | requirements-review | 1 |
| `REQ-022` | Every requirement carries an Acceptance clause | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-023` | Every requirement lists its Tests | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-024` | Every requirement lists its Linked-to decisions | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-025` | Acceptance is observable and binary | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-026` | Business requirements state the value | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-027` | No file paths or code snippets in requirements | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-028` | Thresholds are numeric | Blocking | true | true | judgment | requirements-review | 1 |
| `REQ-029` | Error and edge behaviour is a requirement, not an afterthought | Blocking | true | true | judgment | requirements-review | 1 |
| `REQ-030` | Status is tracked per requirement | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-031` | Invariants are named | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-032` | Requirements are written before design and code | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-033` | Requirements are negotiated, not dictated | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-034` | One sharp question at a time | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-035` | Explore before asking | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-036` | AI surfaces what the human may be wrong about | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-037` | AI focuses on what matters most first | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-038` | Terms are challenged against a glossary | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-039` | Edge-case scenarios are elicited, not assumed | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-040` | No advancing on an unconfirmed shared understanding | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-041` | The human owns the scenarios | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-042` | At least two re-validation rounds | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-043` | Each round has a distinct lens | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-044` | Re-validation is recorded | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-045` | A changed requirement re-enters re-validation | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-046` | Business value is re-confirmed, not assumed to persist | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-047` | Contradictions are resolved, not deferred | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-048` | Assumptions are labelled and tracked | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-049` | Rejected requirements are recorded with a reason | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-050` | Re-validation involves the accountable owner | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-051` | Every business requirement predicts a concrete outcome | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-052` | Predicted outcomes are measurable | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-053` | Baseline is captured before the change | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-054` | Outcomes name their measurement source | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-055` | A failing outcome has a defined response | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-056` | Leading and lagging indicators are distinguished | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-057` | Counter-metrics guard against local wins | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-058` | Technical requirements trace to a business outcome | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-059` | Outcomes are reviewed after launch | Hardening | true | true | judgment | post-launch-review | post-launch |
| `REQ-060` | Code implementing a requirement is annotated with its ID | Blocking | true | true | mechanical | merge-gate | 5 |
| `REQ-061` | Tests are annotated with their requirement ID | Blocking | true | true | judgment | merge-gate | 5 |
| `REQ-062` | Forward trace: requirement → test → code | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-063` | Backward trace: code → requirement | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-064` | A Definition-of-Done back-links each artifact | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-065` | Annotation uses the canonical ID, verbatim | Should-fix | true | true | mechanical | pre-commit | 5 |
| `REQ-066` | Deleting a requirement flags its annotations | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-067` | Trace is greppable | Hardening | true | true | mechanical | pre-commit | 5 |
| `REQ-068` | One requirement may map to many code sites, and that is recorded | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-069` | Shared/library code annotates the requirements it fulfils across consumers | Hardening | true | true | judgment | merge-gate | 5 |
| `REQ-070` | Trace completeness is a gate input | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-071` | The 95% coverage bar | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-072` | Coverage means traceable completeness, not line count | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-073` | No unaddressed technical debt at the gate | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-074` | Coverage is expressed as a coverage map | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-075` | The uncovered remainder is named and justified | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-076` | Blocking-severity requirements have zero tolerance | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-077` | Production-ready is a state, reached only after all gates | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-078` | The gate result is recorded | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-079` | A red gate stops the pipeline | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-080` | Coverage does not regress | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-081` | Out-of-scope is stated explicitly | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-082` | Deferred is distinguished from out-of-scope | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-083` | New scope enters as a new requirement, not an edit | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-084` | Scope maps to milestones | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-085` | Minimum viable slice is identified | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-086` | Dependencies between requirements are declared | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-087` | Scope changes are dated and attributed | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-088` | Requirements are versioned append-only | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-089` | A superseded requirement points to its successor | Should-fix | true | true | judgment | requirements-review | 1 |
| `REQ-090` | Provenance is marked | Hardening | true | true | judgment | requirements-review | 1 |
| `REQ-091` | Requirement changes propagate to tests and code | Blocking | true | false | judgment | merge-gate | 5 |
| `REQ-092` | Dropped requirements clean up their trace | Should-fix | true | true | judgment | merge-gate | 5 |
| `REQ-093` | The requirement catalogue has a single source of truth | Blocking | true | false | judgment | requirements-review | 1 |
| `REQ-094` | The requirement doc is updated before the work is called done | Should-fix | true | true | judgment | merge-gate | 5 |

## System Design (`DSN-`) — 10 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `DSN-001` | Every component has a named design approach | Blocking | true | false | judgment | design-review | 2 |
| `DSN-002` | The component map, boundaries, and data & control flow are drawn | Blocking | true | false | judgment | design-review | 2 |
| `DSN-003` | Every invariant has a named guardian | Blocking | true | false | judgment | design-review | 2 |
| `DSN-004` | The design relies on no assumed inventory entry | Blocking | true | false | judgment | design-review | 2 |
| `DSN-005` | Inventory entries carry provenance | Should-fix | true | true | judgment | design-review | 2 |
| `DSN-006` | The design is the human's | Blocking | true | false | judgment | design-review | 2 |
| `DSN-007` | The validation passes are run | Blocking | true | false | judgment | design-review | 2 |
| `DSN-008` | A correction cites a pattern, a component, or a defect | Blocking | true | false | judgment | design-review | 2 |
| `DSN-009` | Every correction is closed | Blocking | true | false | judgment | design-review | 2 |
| `DSN-010` | Corrections that touch architecture are carried forward | Should-fix | true | true | judgment | design-review | 2 |

## Documentation (`DOC-`) — 36 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `DOC-001` | One workspace per capability; tasks never get folders | Should-fix | true | false | judgment | documentation-review | 4 |
| `DOC-002` | README.md is the only mandatory fragment | Blocking | true | false | mechanical | documentation-review | 4 |
| `DOC-003` | The README carries a status header, a `## Files` map, and a `## History` | Blocking | true | false | mechanical | documentation-review | 4 |
| `DOC-004` | Fixed slots are UPPER-CASE; everything else is kebab-case | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-005` | No iteration folders, no versioned copies | Blocking | true | false | mechanical | documentation-review | 4 |
| `DOC-006` | No loose files outside a workspace | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-007` | Every fragment carries a metadata header | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-008` | Ticket IDs live in entries and commits, never in filenames | Hardening | true | true | mechanical | documentation-review | 4 |
| `DOC-009` | CONTEXT.md is a glossary only | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-010` | BUSINESS_ANALYSIS.md has a fixed shape | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-011` | Decision entries carry what, why, impact, alternatives, and lineage | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-012` | Decision logs are append-only | Blocking | true | false | mechanical | documentation-review | 4 |
| `DOC-013` | ADRs are numbered, statused, and indexed | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-014` | Every blocker has an owner and a mitigation, or is parked | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-015` | As-built docs are present-tense and superseding | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-016` | Reviews are dated, frozen, and tracked elsewhere | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-017` | ROADMAP is for long-run programs; build plans are implementation plans | Hardening | true | true | judgment | documentation-review | 4 |
| `DOC-018` | One concern per fragment; cross-link, don't duplicate | Hardening | true | true | judgment | documentation-review | 4 |
| `DOC-019` | Every non-obvious claim carries exactly one provenance mark | Blocking | true | false | judgment | documentation-review | 4 |
| `DOC-020` | VERIFIED cites its evidence | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-021` | Every other mark carries its source or trigger | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-022` | A doc found wrong is fixed or flagged on the spot | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-023` | Known gaps between docs and reality are standing warnings | Hardening | true | true | judgment | documentation-review | 4 |
| `DOC-024` | Read before write | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-025` | Docs change in the same change as the code, or the change declares why not | Blocking | true | false | mechanical | documentation-review | 4 |
| `DOC-026` | A task leaves lines, not files | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-027` | Every change to a workspace adds a History line | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-028` | Last-updated dates are current | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-029` | The README agrees with the fragments it summarises | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-030` | Code citations in docs resolve | Should-fix | true | true | mechanical | documentation-review | 4 |
| `DOC-031` | Superseded material is archived with a tombstone | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-032` | As-built reconciliation before production-ready | Blocking | true | false | judgment | documentation-review | 4 |
| `DOC-033` | Drift is swept periodically | Hardening | true | true | judgment | documentation-review | 4 |
| `DOC-034` | Every task ends with a routing pass | Should-fix | true | true | judgment | documentation-review | 4 |
| `DOC-035` | Knowledge and machinery are kept apart | Hardening | true | true | judgment | documentation-review | 4 |
| `DOC-036` | One declared documentation home and routing map | Should-fix | true | true | judgment | documentation-review | 4 |

## Architecture (`ARC-`) — 171 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `ARC-001` | Four layers, always | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-002` | Dependencies point inward only | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-003` | Domain knows no infrastructure | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-004` | Application knows no infrastructure implementation | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-005` | Presentation knows no infrastructure implementation | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-006` | Infrastructure is the only outward layer | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-007` | No layer-skipping upward | Blocking | true | false | judgment | merge-gate | 5 |
| `ARC-008` | One context per module boundary | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-009` | Context-to-context calls go through published contracts | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-010` | Framework types stay at the edge | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-011` | Configuration is injected, not read inline | Should-fix | true | false | mechanical | pre-commit | 5 |
| `ARC-012` | Logging is a port, not a global | Should-fix | true | true | mechanical | pre-commit | 5 |
| `ARC-013` | No shared mutable global state | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-014` | Each layer is independently testable | Should-fix | true | false | judgment | architecture-review | 3 |
| `ARC-015` | The import matrix is documented and enforced | Should-fix | true | true | mechanical | pre-commit | 5 |
| `ARC-016` | Ports are declared in the domain | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-017` | Adapters are implemented in infrastructure | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-018` | Interface at X, used at Y and Z | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-019` | Depend on narrow ports | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-020` | Ports speak the domain language | Should-fix | true | false | judgment | architecture-review | 3 |
| `ARC-021` | Ports accept/return domain types | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-022` | One adapter, one responsibility | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-023` | No pass-through adapter | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-024` | Mock ports, not concretes, in tests | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-025` | Port lives with its consumer's context | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-026` | No optional half-implemented ports | Blocking | true | false | judgment | merge-gate | 5 |
| `ARC-027` | Errors cross ports as domain errors | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-028` | Ports are synchronous about intent, honest about effects | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-029` | No service-locator inside the core | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-030` | Every outward capability has a port | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-031` | No anemic entities | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-032` | State mutates only through intent methods | Blocking | true | false | judgment | code-review | 5 |
| `ARC-033` | Guard methods gate transitions | Blocking | true | false | judgment | code-review | 5 |
| `ARC-034` | Transitions are explicit and total | Should-fix | true | false | judgment | architecture-review | 3 |
| `ARC-035` | Terminal states are sticky | Blocking | true | false | judgment | code-review | 5 |
| `ARC-036` | Private fields, intention-revealing reads | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-037` | Construct valid or fail | Blocking | true | false | judgment | code-review | 5 |
| `ARC-038` | Static factory over public constructor | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-039` | `restore` skips creation side effects | Blocking | true | false | judgment | code-review | 5 |
| `ARC-040` | Entities carry no persistence methods | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-041` | Entities carry no transport/serialization methods | Should-fix | true | false | judgment | architecture-review | 3 |
| `ARC-042` | Expose props via a read snapshot | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-043` | Behaviour returns a result, caller persists | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-044` | Identity is a value object, stable for life | Blocking | true | false | judgment | code-review | 5 |
| `ARC-045` | Equality by identity, not by value | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-046` | Derived data is computed, not stored twice | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-047` | Personal-data redaction is a domain method | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-048` | No infrastructure types on entity fields | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-049` | Model concepts, not primitives | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-050` | Validate on construction | Blocking | true | false | judgment | code-review | 5 |
| `ARC-051` | Immutable | Blocking | true | false | judgment | code-review | 5 |
| `ARC-052` | Equality by value | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-053` | No identity | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-054` | Behaviour lives on the value object | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-055` | Units and currency are explicit | Blocking | true | false | judgment | code-review | 5 |
| `ARC-056` | Self-masking sensitive values | Blocking | true | true | mechanical | code-review | 5 |
| `ARC-057` | Normalize on construction | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-058` | No I/O in value objects | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-059` | Enumerated concepts use enums/sealed types | Should-fix | true | false | mechanical | pre-commit | 5 |
| `ARC-060` | Exhaustive handling of enumerated values | Should-fix | true | false | mechanical | pre-commit | 5 |
| `ARC-061` | One aggregate, one consistency boundary | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-062` | Reach the aggregate only through its root | Blocking | true | false | judgment | code-review | 5 |
| `ARC-063` | Root enforces all aggregate invariants | Blocking | true | false | judgment | code-review | 5 |
| `ARC-064` | Reference other aggregates by id | Should-fix | true | false | judgment | architecture-review | 3 |
| `ARC-065` | One aggregate per transaction | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-066` | Invariants are checked in code, not comments | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-067` | Status is a fold where it derives from history | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-068` | Narrow, documented status escapes | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-069` | Enforce monotonic counters/versions | Blocking | true | false | judgment | code-review | 5 |
| `ARC-070` | Optimistic concurrency on writes | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-071` | Single-use latches are write-once | Blocking | true | false | judgment | code-review | 5 |
| `ARC-072` | Keep aggregates small | Hardening | true | true | judgment | architecture-review | 3 |
| `ARC-073` | One use-case per operation | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-074` | Use-cases orchestrate, never hold domain logic | Blocking | true | false | judgment | code-review | 5 |
| `ARC-075` | Use-cases depend on ports only | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-076` | Explicit command/input objects | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-077` | Commands carry cross-cutting context explicitly | Blocking | true | false | judgment | code-review | 5 |
| `ARC-078` | Use-cases return domain results, not transport shapes | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-079` | Transaction boundary is the use-case | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-080` | Idempotent write use-cases | Blocking | true | true | judgment | architecture-review | 3 |
| `ARC-081` | Read models are separate from write use-cases | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-082` | Read projections are pure and product-owned | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-083` | Ack then work on async edges | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-084` | Fail loud on unexpected states | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-085` | No presentation objects in use-cases | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-086` | Application services coordinate, domain services decide | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-087` | Explicit effect ordering, dispatch before crash-prone steps documented | Should-fix | true | false | judgment | design-review | 2 |
| `ARC-088` | No God application service | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-089` | Repository port in domain, adapter in infrastructure | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-090` | One repository per aggregate root | Should-fix | true | false | judgment | architecture-review | 3 |
| `ARC-091` | Repositories return whole aggregates | Blocking | true | false | judgment | code-review | 5 |
| `ARC-092` | Domain-intent method names | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-093` | No query-builder leakage | Blocking | true | false | judgment | code-review | 5 |
| `ARC-094` | Mapping lives in the repository adapter | Blocking | true | false | judgment | code-review | 5 |
| `ARC-095` | No generic all-purpose repository | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-096` | Not-found is explicit | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-097` | Ownership predicate on every read and write | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-098` | Repositories don't emit domain events | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-099` | Domain service only for cross-aggregate rules | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-100` | Domain services are stateless and pure | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-101` | Events are past-tense facts | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-102` | Events carry enough state (self-sufficient) | Should-fix | true | true | judgment | design-review | 2 |
| `ARC-103` | Events raised by the aggregate, dispatched by the application | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-104` | Versioned event contracts | Should-fix | true | true | judgment | design-review | 2 |
| `ARC-105` | Idempotent event consumers | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-106` | Handler resolution by registry, not by giant switch | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-107` | Typed domain errors, not generic throws | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-108` | Split invariant errors from workflow errors | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-109` | Errors carry a stable code | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-110` | Retryable vs terminal is explicit | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-111` | Presentation maps errors to transport codes | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-112` | Never swallow errors silently | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-113` | No sensitive data in error messages | Blocking | true | false | mechanical | code-review | 5 |
| `ARC-114` | Existence-safe authorization errors | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-115` | Exactly one composition root | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-116` | Concrete types named only at the root | Blocking | true | false | judgment | code-review | 5 |
| `ARC-117` | Mock-vs-live decided once | Blocking | true | true | judgment | architecture-review | 3 |
| `ARC-118` | No `if (env)` branching in domain/application | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-119` | Startup asserts required wiring | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-120` | Factories map a selector to an implementation | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-121` | Singletons for stateless adapters only | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-122` | Composition root holds no business logic | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-123` | Inject the clock | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-124` | Inject randomness and id generation | Should-fix | true | true | mechanical | pre-commit | 5 |
| `ARC-125` | Pure domain functions | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-126` | Timestamps are timezone-explicit | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-127` | No money in floats | Blocking | true | false | mechanical | code-review | 5 |
| `ARC-128` | Deterministic ordering | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-129` | No hidden network/disk in "pure" helpers | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-130` | Immutability by default | Hardening | true | true | judgment | code-review | 5 |
| `ARC-131` | Module owns the domain model | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-132` | Consumer owns orchestration and policy | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-133` | Re-export, never re-declare | Blocking | true | false | judgment | code-review | 5 |
| `ARC-134` | Inject module ports directly | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-135` | Consume via the published surface only | Blocking | true | false | mechanical | pre-commit | 5 |
| `ARC-136` | Extract a module only at the second real consumer | Should-fix | true | true | judgment | design-review | 2 |
| `ARC-137` | Share the mechanism, not the policy | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-138` | Breaking changes must break compilation | Blocking | true | false | judgment | design-review | 2 |
| `ARC-139` | A bump and its propagation are one work item | Should-fix | true | true | judgment | merge-gate | 5 |
| `ARC-140` | Compose, don't inherit, across the module seam | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-141` | Vendor names confined to their adapter | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-142` | Canonical core, vendor-free vocabulary | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-143` | One fold, no per-vendor branches in logic | Blocking | true | false | judgment | code-review | 5 |
| `ARC-144` | Design for n≥2 even with one vendor | Should-fix | true | true | judgment | design-review | 2 |
| `ARC-145` | Capabilities are declared, not assumed | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-146` | Strategy over conditional for variant behaviour | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-147` | Strategies self-declare what they handle | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-148` | Feature removal test | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-149` | Routing decided at birth, then sticky | Should-fix | true | true | judgment | design-review | 2 |
| `ARC-150` | Unknown variant is a deliberate outcome | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-151` | Presentation is thin | Blocking | true | false | judgment | code-review | 5 |
| `ARC-152` | Validate and parse at the boundary | Blocking | true | false | judgment | code-review | 5 |
| `ARC-153` | Explicit request→command mapping | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-154` | One handler per operation | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-155` | Authn/authz at the edge, ownership in the core | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-156` | Response shape owned by presentation | Should-fix | true | false | judgment | code-review | 5 |
| `ARC-157` | TypeScript: layers are alias-addressed | Should-fix | true | true | mechanical | pre-commit | 5 |
| `ARC-158` | TypeScript: no `any` across a port | Should-fix | true | false | mechanical | pre-commit | 5 |
| `ARC-159` | TypeScript: published module has a curated index | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-160` | Java/Spring: package-by-layer-within-context | Should-fix | true | true | mechanical | pre-commit | 5 |
| `ARC-161` | Java/Spring: framework annotations stay out of the domain | Blocking | true | false | mechanical | architecture-review | 3 |
| `ARC-162` | Java/Spring: constructor injection only | Should-fix | true | false | mechanical | pre-commit | 5 |
| `ARC-163` | Java/Spring: separate JPA entity from domain entity | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-164` | Ports are interfaces in both vectors | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-165` | TypeScript: interfaces declared in their own file, never inline in a consumer | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-166` | TypeScript (Express/Nest): object-oriented composition only | Should-fix | true | true | judgment | code-review | 5 |
| `ARC-167` | Domain sub-packages are created by kind, on demand | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-168` | Cross-context access goes through an anti-corruption adapter in the caller | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-169` | The in-repo shared kernel admits only pure, stable types with a second consumer | Should-fix | true | true | judgment | architecture-review | 3 |
| `ARC-170` | The architecture is recorded in one architecture doc before code | Blocking | true | false | judgment | architecture-review | 3 |
| `ARC-171` | The architecture is the human's, approved after its last change | Blocking | true | false | judgment | architecture-review | 3 |

## Testing (`TST-`) — 93 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `TST-001` | No implementation before its failing test wrapper exists | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-002` | The wrapper quotes its requirement | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-003` | Red is observed before green | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-004` | Minimum code to green | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-005` | One slice per cycle | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-006` | Green means all tests, not just the new one | Blocking | true | false | judgment | pre-push | 5 |
| `TST-007` | No commit on red | Blocking | true | true | judgment | pre-push | 5 |
| `TST-008` | Each test is a tracer bullet | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-009` | Wrappers exist for every requirement before implementation begins | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-010` | Bug fixes start with a failing reproduction test | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-011` | The loop is test → code → repeat, never code → test | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-012` | Every test carries its requirement ID | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-013` | Test IDs follow the derived scheme | Should-fix | true | true | judgment | requirements-review | 1 |
| `TST-014` | Test names describe behaviour, not implementation | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-015` | Every requirement has at least one test | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-016` | Tests are the executable specification | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-017` | Given/When/Then structure for behavioural tests | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-018` | A test verifies one requirement's behaviour | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-019` | Deleting a requirement deletes or retires its tests | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-020` | The test level matches what is being verified | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-021` | Traceability is greppable both ways | Hardening | true | true | mechanical | pre-commit | 5 |
| `TST-022` | Test only at pre-agreed seams | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-023` | Write down the seams before the test | Should-fix | true | true | judgment | design-review | 2 |
| `TST-024` | Prefer the fewest seams | Hardening | true | true | judgment | design-review | 2 |
| `TST-025` | A seam is a public boundary | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-026` | Behaviour is verified through the seam, not around it | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-027` | A new seam requires justification | Hardening | true | true | judgment | design-review | 2 |
| `TST-028` | Seams are stable across the feature's tests | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-029` | The seam matches the requirement's altitude | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-030` | Contract at a seam is versioned with the seam | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-031` | Cross-boundary flows are verified end to end at least once | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-032` | Mock only at system boundaries | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-033` | Never mock your own collaborators | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-034` | Time is injected, never read ambiently | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-035` | Randomness is injected | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-036` | Boundaries are behind an interface to be mockable | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-037` | Fakes are preferred over mocks for stateful boundaries | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-038` | Do not assert on mock call internals unless the interaction is the requirement | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-039` | No live external calls in unit or integration tests | Blocking | true | true | judgment | pre-push | 5 |
| `TST-040` | External contracts are verified by a dedicated contract/e2e test | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-041` | Mocks reflect the real contract | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-042` | No implementation-coupled tests | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-043` | No tautological tests | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-044` | No horizontal slicing | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-045` | No assertion-free tests | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-046` | No conditional logic in tests | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-047` | No test interdependence | Blocking | true | true | judgment | pre-push | 5 |
| `TST-048` | No shared mutable state between tests | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-049` | No over-mocking | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-050` | No snapshot tests as a substitute for behaviour | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-051` | No sleeping to synchronise | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-052` | Expected values come from an independent source of truth | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-053` | One logical assertion focus per test | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-054` | Assert on observable outputs, not internal state | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-055` | Assertion messages name the expectation | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-056` | Test the boundary values | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-057` | Test the error and failure paths | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-058` | Invariants are covered by property or exhaustive tests where feasible | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-059` | Assertions are deterministic | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-060` | No magic literals without meaning | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-061` | Work in vertical slices | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-062` | A slice is shippable-shaped | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-063` | Slice order follows learning, not layers | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-064` | The riskiest slice goes first | Hardening | true | true | judgment | design-review | 2 |
| `TST-065` | A slice maps to a requirement | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-066` | Do not batch-write tests across requirements | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-067` | Each slice ends green | Blocking | true | true | judgment | pre-push | 5 |
| `TST-068` | Spike code is thrown away, not promoted | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-069` | Refactor is not part of the red-green loop | Should-fix | true | false | judgment | merge-gate | 5 |
| `TST-070` | Refactor only on green | Blocking | true | true | judgment | merge-gate | 5 |
| `TST-071` | Tests are corrected to match architecture without losing coverage | Should-fix | true | false | judgment | merge-gate | 5 |
| `TST-072` | Realigning tests must not weaken assertions | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-073` | Behaviour-preserving refactors keep tests green throughout | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-074` | Architecture concerns raised in review feed back to the rules | Hardening | true | true | judgment | design-review | 2 |
| `TST-075` | Coverage is a map, not a percentage | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-076` | Line coverage is a diagnostic, not the gate | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-077` | The testing pyramid shape is respected | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-078` | Redundant tests are pruned | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-079` | Coverage of critical requirements is complete | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-080` | The coverage map is kept current | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-081` | Coverage informs, but requirement trace decides | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-082` | Coverage does not regress silently | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-083` | Tests are fast by default | Should-fix | true | true | mechanical | pre-commit | 5 |
| `TST-084` | Tests are isolated and repeatable | Blocking | true | true | judgment | pre-push | 5 |
| `TST-085` | Setup is explicit and minimal | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-086` | Test data builders over inline fixtures | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-087` | No skipped or commented-out tests on the main branch | Blocking | true | true | mechanical | merge-gate | 5 |
| `TST-088` | Flaky tests are quarantined and fixed, never ignored | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-089` | Tests live beside or in a defined place relative to their subject | Hardening | true | true | mechanical | pre-commit | 5 |
| `TST-090` | The suite runs in CI as the authority | Should-fix | true | true | judgment | merge-gate | 5 |
| `TST-091` | A failing suite blocks merge | Blocking | true | false | judgment | merge-gate | 5 |
| `TST-092` | Tests are reviewed like production code | Hardening | true | true | judgment | merge-gate | 5 |
| `TST-093` | "Clean" is a valid verdict, but silence is not | Hardening | true | true | judgment | merge-gate | 5 |

## Project Formatting (`FMT-`) — 94 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `FMT-001` | kebab-case files | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-002` | kebab-case folders | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-003` | file name matches its primary export | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-004` | ordered sequences use zero-padded numeric prefixes | Hardening | true | true | mechanical | code-review | 5 |
| `FMT-005` | copy-me templates prefixed `_` | Hardening | true | true | mechanical | code-review | 5 |
| `FMT-006` | registers in UPPERCASE | Hardening | true | true | judgment | code-review | 5 |
| `FMT-007` | no abbreviations that aren't domain terms | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-008` | no numbered "version" copies of files | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-009` | consistent test file naming | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-010` | no personal/temporary names committed | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-011` | type/class names are PascalCase | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-012` | functions/variables are camelCase | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-013` | value objects carry a consistent suffix | Hardening | true | true | mechanical | code-review | 5 |
| `FMT-014` | repositories named `*Repository` | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-015` | use-cases named by intent + `UseCase` | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-016` | ports named for capability, adapters for implementation | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-017` | commands/DTOs suffixed clearly | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-018` | no Hungarian/type-encoding prefixes | Hardening | true | true | mechanical | code-review | 5 |
| `FMT-019` | booleans read as predicates | Hardening | true | true | judgment | code-review | 5 |
| `FMT-020` | enum members are self-descriptive | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-021` | no deep relative imports | Blocking | true | false | mechanical | pre-commit | 5 |
| `FMT-022` | relative imports only within a leaf module | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-023` | no circular imports | Blocking | true | false | mechanical | pre-commit | 5 |
| `FMT-024` | import from published entry points, not internals | Blocking | true | false | mechanical | pre-commit | 5 |
| `FMT-025` | ordered, grouped imports | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-026` | no unused imports | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-027` | no wildcard/star imports | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-028` | type-only imports marked where supported | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-029` | no re-export barrels that hide layer jumps | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-030` | one public entry point per module | Should-fix | true | true | mechanical | architecture-review | 3 |
| `FMT-031` | every requirement has an identification code | Blocking | true | false | mechanical | code-review | 5 |
| `FMT-032` | implementing code is annotated with its requirement id | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-033` | every test names its requirement/test id | Blocking | true | false | mechanical | code-review | 5 |
| `FMT-034` | comments explain why, not what | Hardening | true | true | judgment | code-review | 5 |
| `FMT-035` | public contracts carry doc-strings | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-036` | invariants are documented at the guard | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-037` | no commented-out code | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-038` | TODO/FIXME carry an owner and a ticket | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-039` | no misleading comments | Should-fix | true | false | judgment | code-review | 5 |
| `FMT-040` | decision references are stable ids, not prose | Hardening | true | true | judgment | code-review | 5 |
| `FMT-041` | doc-strings are language-idiomatic | Hardening | true | true | judgment | code-review | 5 |
| `FMT-042` | no requirement id reuse | Should-fix | true | false | judgment | code-review | 5 |
| `FMT-043` | no magic numbers | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-044` | no magic strings for keys/statuses | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-045` | no "blind objects" | Should-fix | true | false | judgment | code-review | 5 |
| `FMT-046` | no inline object-literal arguments across boundaries | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-047` | configuration values are named and centralized | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-048` | units in the name or the type | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-049` | no hard-coded secrets or credentials | Blocking | true | false | mechanical | pre-commit | 5 |
| `FMT-050` | no hard-coded environment URLs/ids | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-051` | boolean parameters avoided or named | Hardening | true | true | judgment | code-review | 5 |
| `FMT-052` | no duplicated literal lists | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-053` | folder reflects the layer | Blocking | true | false | judgment | architecture-review | 3 |
| `FMT-054` | one primary export per file | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-055` | tests live per the project's fixed convention | Hardening | true | true | judgment | code-review | 5 |
| `FMT-056` | feature/context folders are self-contained | Should-fix | true | true | judgment | architecture-review | 3 |
| `FMT-057` | index/barrel only where it adds value | Hardening | true | true | judgment | code-review | 5 |
| `FMT-058` | no orphan files | Should-fix | true | false | judgment | code-review | 5 |
| `FMT-059` | generated files are marked and git-ignored | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-060` | max file size is bounded | Hardening | true | true | mechanical | code-review | 5 |
| `FMT-061` | docs are Markdown only | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-062` | every folder that needs orientation has a README | Hardening | true | true | judgment | code-review | 5 |
| `FMT-063` | one formatter, checked in CI | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-064` | one linter, zero warnings policy | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-065` | consistent indentation and width | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-066` | deterministic formatting config committed | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-067` | strict compiler/type settings on | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-068` | no linter disables without a reason | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-069` | consistent line endings and encoding | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-070` | trailing whitespace and final newline normalized | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-071` | formatting change is a standalone commit | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-072` | lockfiles committed and consistent | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-073` | no unused variables, parameters, or fields | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-074` | no unreachable code | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-075` | no debug/print statements committed | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-076` | no skipped/focused tests committed | Blocking | true | false | mechanical | pre-commit | 5 |
| `FMT-077` | no unused dependencies | Should-fix | true | true | mechanical | code-review | 5 |
| `FMT-078` | no duplicated code blocks | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-079` | no dead feature flags | Hardening | true | true | judgment | code-review | 5 |
| `FMT-080` | consistent null/absence representation | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-081` | no swallowed promises / ignored futures | Blocking | true | false | mechanical | pre-commit | 5 |
| `FMT-082` | consistent error-throwing style | Should-fix | true | false | mechanical | pre-commit | 5 |
| `FMT-083` | public API surface is intentional | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-084` | consistent async style | Hardening | true | true | judgment | code-review | 5 |
| `FMT-085` | no shadowing of outer names | Hardening | true | true | mechanical | pre-commit | 5 |
| `FMT-086` | early return over deep nesting | Hardening | true | true | judgment | code-review | 5 |
| `FMT-087` | function length and parameter count bounded | Hardening | true | true | judgment | code-review | 5 |
| `FMT-088` | consistent export style | Hardening | true | true | mechanical | code-review | 5 |
| `FMT-089` | no environment branching in committed code paths | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-090` | committed files pass the full check suite | Blocking | true | false | mechanical | merge-gate | 5 |
| `FMT-091` | TypeScript: generic array types | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-092` | always brace a control-flow body | Should-fix | true | true | mechanical | pre-commit | 5 |
| `FMT-093` | names carry their role, not a bare type-noun | Should-fix | true | true | judgment | code-review | 5 |
| `FMT-094` | TypeScript: one type declaration per file | Should-fix | true | true | mechanical | pre-commit | 5 |

## Feature Isolation (`ISO-`) — 72 rules

| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |
|----|------|----------|---------|------------|-------|-------------|:--------:|
| `ISO-001` | Every togglable unit declares `enabled` and `isolatable` | Blocking | true | false | judgment | run-start | 0 |
| `ISO-002` | `isolatable: false` units disable only with their set | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-003` | A disabled unit is inert, not deleted | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-004` | Default state is enabled | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-005` | The toggle is read in exactly one place per unit | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-006` | Toggling requires no code edit at call sites | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-007` | Dependencies between togglable units are declared | Blocking | true | true | judgment | run-start | 0 |
| `ISO-008` | Disabling a unit disables nothing else implicitly | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-009` | The active toggle set is resolvable at run start | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-010` | A disabled rule is not evaluated and not counted against the gate | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-011` | Enabling a previously-disabled unit is a reviewed change | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-012` | Toggle flags are data, not logic | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-013` | No `if (feature)` scattered through the code | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-014` | Wiring happens at one composition root | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-015` | The composition root is the only feature-aware code | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-016` | Consumers depend on a stable contract, not on the feature | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-017` | Absent feature resolves to a defined default | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-018` | Composition is declarative | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-019` | Configuration flows down, decisions do not flow up | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-020` | One flag maps to one feature | Should-fix | true | true | mechanical | design-review | 2 |
| `ISO-021` | The composition root is covered by a test | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-022` | Adding a feature is a one-line composition change | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-023` | Disabling a feature restores byte-for-byte prior behaviour | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-024` | The removal test is an explicit, runnable check | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-025` | A feature leaves no orphaned schema or data when off | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-026` | Disabling produces no errors or warnings | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-027` | Deleting a feature is a superset of disabling it | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-028` | Shared code stays free of the disabled feature's names | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-029` | The removal test runs in the enabled profile too | Hardening | true | true | judgment | merge-gate | 5 |
| `ISO-030` | Data written while enabled is documented for the disabled path | Should-fix | true | true | judgment | design-review | 2 |
| `ISO-031` | Features self-declare into a registry | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-032` | The registry is populated from one array/collection | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-033` | An unhandled kind resolves to a defined no-op | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-034` | Handlers declare the kinds they own | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-035` | No two enabled handlers claim the same kind | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-036` | Registration is order-independent | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-037` | Disabled features do not register | Should-fix | true | true | mechanical | merge-gate | 5 |
| `ISO-038` | The registry is discoverable and inspectable | Hardening | true | true | judgment | run-start | 0 |
| `ISO-039` | Strategy selection is data-driven, not type-checked | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-040` | Registry contents are covered by a test | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-041` | A feature owns its full vertical slice | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-042` | Feature boundaries are explicit | Should-fix | true | true | judgment | design-review | 2 |
| `ISO-043` | Cross-feature calls go through published contracts | Blocking | true | true | judgment | merge-gate | 5 |
| `ISO-044` | Duplication across features is acceptable over coupling | Hardening | true | true | judgment | design-review | 2 |
| `ISO-045` | A feature's data is owned by that feature | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-046` | A feature's tests live within its boundary | Hardening | true | true | judgment | merge-gate | 5 |
| `ISO-047` | A feature's documentation lives within its boundary | Hardening | true | true | judgment | merge-gate | 5 |
| `ISO-048` | Optional fields, not required ones, carry a feature onto a shared type | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-049` | A feature declares its external dependencies | Should-fix | true | true | judgment | design-review | 2 |
| `ISO-050` | Any rule-set can run as its own pipeline | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-051` | A milestone can be disabled without breaking the ladder | Should-fix | true | true | mechanical | run-start | 0 |
| `ISO-052` | Disabling a milestone disables its gate, nothing else | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-053` | Cross-milestone dependencies are declared | Blocking | true | true | judgment | run-start | 0 |
| `ISO-054` | A standalone rule-set carries its own gate definition | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-055` | A sub-pipeline's result composes into the full pipeline | Hardening | true | true | judgment | run-start | 0 |
| `ISO-056` | Standalone runs are reproducible | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-057` | The framework core has no dependency on any single rule-set being enabled | Blocking | true | false | judgment | framework-release | framework |
| `ISO-058` | A disabled set is reported, not hidden | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-059` | The active configuration is a `pipeline.profile` | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-060` | The profile is a host-project input, not framework content | Blocking | true | false | judgment | run-start | 0 |
| `ISO-061` | The profile only selects; it cannot redefine a rule | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-062` | The profile is validated before the run | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-063` | Unknown IDs in a profile are an error | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-064` | The profile records a reason for each disablement | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-065` | Profiles are versioned | Hardening | true | true | judgment | run-start | 0 |
| `ISO-066` | Thresholds a profile may set are declared by the rule | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-067` | Disabling a Blocking rule requires explicit sign-off | Blocking | true | false | judgment | run-start | 0 |
| `ISO-068` | Non-isolatable units cannot be individually disabled by a profile | Blocking | true | false | judgment | merge-gate | 5 |
| `ISO-069` | Disablement is time-boxed or reviewed periodically | Hardening | true | true | judgment | run-start | 0 |
| `ISO-070` | The effective ruleset is auditable per run | Should-fix | true | true | judgment | merge-gate | 5 |
| `ISO-071` | Toggling is not a substitute for fixing | Should-fix | true | true | judgment | run-start | 0 |
| `ISO-072` | The registry marks each unit's isolatability truthfully | Blocking | true | false | judgment | run-start | 0 |
