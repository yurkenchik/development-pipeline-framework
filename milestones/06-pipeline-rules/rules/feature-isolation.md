> **Status:** rule catalogue — `ISO-` (Feature Isolation) + the toggle mechanics.
> **Last updated at:** 2026-09-08 · **Area:** Feature Isolation · **Authority:** [Milestone 6 README](../README.md).

# Pipeline Rules — Feature Isolation (`ISO-`)

The `ISO-` catalogue makes features — and the framework's own rule-sets and milestones — **switchable on and off** so any subset can run as a self-contained pipeline. It defines the toggle contract (`enabled` / `isolatable`), the single-composition-point discipline, the removal test, self-declaring registries, and how a `pipeline.profile` selects what is active. This is what lets the framework "know only the process" while a host project turns individual pieces on or off without side effects.

| # | Category | Rules |
|---|----------|-------|
| 0 | Toggle mechanics (how on/off works) | ISO-001 … ISO-012 |
| 1 | Single composition point | ISO-013 … ISO-022 |
| 2 | The removal test | ISO-023 … ISO-030 |
| 3 | Self-declaring registries | ISO-031 … ISO-040 |
| 4 | Feature owns its full vertical slice | ISO-041 … ISO-049 |
| 5 | Rule-set / milestone as a separate pipeline | ISO-050 … ISO-058 |
| 6 | Profile-driven selection | ISO-059 … ISO-066 |
| 7 | Governance of toggles | ISO-067 … ISO-072 |

---

## 0. Toggle mechanics (how on/off works)

> **The contract in one paragraph.** Every togglable unit — a rule, a rule-set, a milestone, or a product feature — carries two flags: **`enabled`** (is it active in this run? default `true`) and **`isolatable`** (may it be turned off independently without breaking a dependency? `true`/`false`). A `pipeline.profile` names the units that are `enabled: false` for a given host project. The Orchestrator reads the profile at run start, deactivates those units, and records the deactivation. A unit that is `isolatable: false` may only be disabled together with the set it belongs to. **Disabling never edits scattered call sites** — it flips one flag that a single composition point already consults.

### ISO-001 — Every togglable unit declares `enabled` and `isolatable`
- **Rule:** Every rule, rule-set, milestone, and feature carries an `enabled` (default true) and an `isolatable` flag.
- **Defect prevented:** Units without a declared toggle contract can't be safely switched off, so isolation degrades into risky ad-hoc edits.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** run-start
- **Check:** judgment

### ISO-002 — `isolatable: false` units disable only with their set
- **Rule:** A unit marked `isolatable: false` may not be turned off on its own; it toggles only with the set it depends on.
- **Defect prevented:** Independently disabling a load-bearing unit leaves dependents referencing something that is gone.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-003 — A disabled unit is inert, not deleted
- **Rule:** Disabling a unit makes it take no effect; its definition remains in place.
- **Defect prevented:** Deleting to disable loses the unit and makes re-enabling a rebuild.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-004 — Default state is enabled
- **Rule:** Absent an explicit profile entry, a unit is enabled.
- **Defect prevented:** Ambiguous defaults cause a rule to silently not run because someone assumed it was off.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-005 — The toggle is read in exactly one place per unit
- **Rule:** Whether a unit is active is decided at one composition point, not re-checked scattered across the code.
- **Defect prevented:** Scattered toggle checks drift out of sync and leave a "disabled" feature half-running.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-006 — Toggling requires no code edit at call sites
- **Rule:** Turning a unit on or off is a profile/flag change; it does not require editing the units that use it.
- **Defect prevented:** If toggling means editing call sites, isolation isn't real and every toggle risks a regression.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-007 — Dependencies between togglable units are declared
- **Rule:** A unit that requires another to be enabled declares that dependency.
- **Defect prevented:** Undeclared dependencies let a profile disable a prerequisite and break the dependent silently.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-008 — Disabling a unit disables nothing else implicitly
- **Rule:** Turning off a unit has no effect on other enabled units beyond its declared dependents.
- **Defect prevented:** Hidden coupling makes a single toggle change unrelated behaviour.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-009 — The active toggle set is resolvable at run start
- **Rule:** The full set of enabled/disabled units for a run is computed and frozen at run start.
- **Defect prevented:** Toggles that change mid-run make the run's result irreproducible.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-010 — A disabled rule is not evaluated and not counted against the gate
- **Rule:** A rule with `enabled: false` is neither checked nor counted in gate arithmetic.
- **Defect prevented:** Counting disabled rules distorts coverage and gate results.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-011 — Enabling a previously-disabled unit is a reviewed change
- **Rule:** Re-enabling a unit passes the same review as any other pipeline change.
- **Defect prevented:** Silent re-enablement can surprise a host project with a rule it had deliberately turned off.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-012 — Toggle flags are data, not logic
- **Rule:** `enabled`/`isolatable` are declarative metadata read by the composition point, never encoded as branching logic inside a unit.
- **Defect prevented:** Logic-encoded toggles reintroduce the scattered `if (feature)` checks isolation exists to remove.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

## 1. Single composition point

### ISO-013 — No `if (feature)` scattered through the code
- **Rule:** Feature presence is not decided by conditional checks spread across the codebase.
- **Defect prevented:** Scattered feature conditionals are impossible to fully remove and leave a "disabled" feature partly live.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-014 — Wiring happens at one composition root
- **Rule:** A feature is wired into the system at a single composition root.
- **Defect prevented:** Multiple wiring points make adding or removing a feature a scavenger hunt.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-015 — The composition root is the only feature-aware code
- **Rule:** Knowledge of which concrete features exist lives only at the composition root.
- **Defect prevented:** Feature awareness leaking into business logic couples that logic to the feature set.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-016 — Consumers depend on a stable contract, not on the feature
- **Rule:** Code that uses a feature depends on an abstract contract (port/interface), not on the concrete feature.
- **Defect prevented:** Direct dependence on the concrete feature makes removal a compile break in unrelated code.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-017 — Absent feature resolves to a defined default
- **Rule:** When a feature is disabled, resolution yields a defined default (no-op or documented fallback), never an error.
- **Defect prevented:** An undefined "feature missing" state crashes instead of degrading gracefully.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-018 — Composition is declarative
- **Rule:** The composition root assembles features from a declarative list/registry, not imperative branching.
- **Defect prevented:** Imperative composition grows into an unmaintainable switch that everyone fears to touch.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-019 — Configuration flows down, decisions do not flow up
- **Rule:** The toggle decision is made once at the top and passed down; lower layers do not re-decide.
- **Defect prevented:** Re-deciding downstream duplicates and desynchronises the toggle.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-020 — One flag maps to one feature
- **Rule:** Each toggle governs exactly one feature; no flag secretly controls several.
- **Defect prevented:** Overloaded flags turn one intended change into several unintended ones.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** mechanical

### ISO-021 — The composition root is covered by a test
- **Rule:** The composition root has tests proving it wires enabled features and omits disabled ones.
- **Defect prevented:** An untested composition root silently mis-wires the whole toggle system.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-022 — Adding a feature is a one-line composition change
- **Rule:** Registering a new feature adds one entry at the composition root, not edits across many files.
- **Defect prevented:** Multi-file registration reintroduces the coupling isolation is meant to remove.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 2. The removal test

### ISO-023 — Disabling a feature restores byte-for-byte prior behaviour
- **Rule:** Turning a feature off leaves the system behaving exactly as if the feature had never been added.
- **Defect prevented:** Residual behaviour from a "disabled" feature is a silent, hard-to-diagnose change.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-024 — The removal test is an explicit, runnable check
- **Rule:** Each isolatable feature has a test that asserts disabled-state equivalence to pre-feature behaviour.
- **Defect prevented:** Without a removal test, "it can be turned off" is an unverified claim.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-025 — A feature leaves no orphaned schema or data when off
- **Rule:** A disabled feature does not require its tables/columns/queues to exist, or they are documented as inert.
- **Defect prevented:** Disabling code but leaving mandatory schema turns "off" into a broken half-state.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-026 — Disabling produces no errors or warnings
- **Rule:** A disabled feature emits no errors, warnings, or log noise attributable to its absence.
- **Defect prevented:** Absence-noise pollutes logs and hides real problems.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-027 — Deleting a feature is a superset of disabling it
- **Rule:** Fully removing a feature's code, after disabling it, requires touching only the feature's own files plus its one composition entry.
- **Defect prevented:** If deletion touches unrelated files, the feature was never isolated.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-028 — Shared code stays free of the disabled feature's names
- **Rule:** Shared/canonical code contains no identifiers, enums, or branches naming a specific feature.
- **Defect prevented:** Feature names in shared code make the feature undeletable without editing the shared core.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-029 — The removal test runs in the enabled profile too
- **Rule:** The removal/equivalence test is exercised as part of normal CI so it can't rot.
- **Defect prevented:** A removal test that only runs manually stops reflecting reality.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-030 — Data written while enabled is documented for the disabled path
- **Rule:** If a feature writes durable data, its disabled-state handling of that data (ignore/migrate/retain) is documented.
- **Defect prevented:** Undefined handling of a feature's data after disabling causes silent inconsistency.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

## 3. Self-declaring registries

### ISO-031 — Features self-declare into a registry
- **Rule:** Each feature declares the capabilities/handlers it provides; the registry indexes them automatically.
- **Defect prevented:** Central hand-maintained lists fall out of sync with the features they claim to track.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-032 — The registry is populated from one array/collection
- **Rule:** Adding a handler means adding it to one registration collection — never editing a switch statement.
- **Defect prevented:** Switch-edit registration is error-prone and forgets cases.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-033 — An unhandled kind resolves to a defined no-op
- **Rule:** A registry lookup with no matching handler returns a documented no-op/absence, not a crash.
- **Defect prevented:** Crashing on an unregistered kind couples stability to registration completeness.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-034 — Handlers declare the kinds they own
- **Rule:** Each handler declares which kinds/events it handles; the registry indexes by that declaration.
- **Defect prevented:** External kind-to-handler mapping duplicates knowledge and drifts.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-035 — No two enabled handlers claim the same kind
- **Rule:** The registry rejects (or deterministically resolves with a declared priority) duplicate claims on one kind.
- **Defect prevented:** Ambiguous double-registration makes behaviour depend on load order.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-036 — Registration is order-independent
- **Rule:** The system's behaviour does not depend on the order features register.
- **Defect prevented:** Order-dependent registration produces environment-specific bugs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-037 — Disabled features do not register
- **Rule:** A disabled feature's handlers are absent from the registry, not present-and-skipped.
- **Defect prevented:** Present-but-skipped handlers can be triggered accidentally and blur the disabled state.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** mechanical

### ISO-038 — The registry is discoverable and inspectable
- **Rule:** The set of active handlers can be listed at runtime/build for verification.
- **Defect prevented:** An opaque registry makes it impossible to confirm what is actually active.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-039 — Strategy selection is data-driven, not type-checked
- **Rule:** Choosing a strategy uses declared metadata (kind/capability), not `instanceof`/type inspection.
- **Defect prevented:** Type-sniffing couples selection to concrete classes and defeats extension.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-040 — Registry contents are covered by a test
- **Rule:** A test asserts the expected handlers are registered for a given profile.
- **Defect prevented:** A silently empty or wrong registry ships a feature that does nothing.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 4. Feature owns its full vertical slice

### ISO-041 — A feature owns its full vertical slice
- **Rule:** A feature contains its own domain, application, infrastructure, and presentation pieces within its boundary.
- **Defect prevented:** A feature spread across shared layers can't be reasoned about or removed as a unit.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-042 — Feature boundaries are explicit
- **Rule:** Each feature has a declared boundary (folder/module) that names what is inside it.
- **Defect prevented:** Fuzzy boundaries let unrelated code accrete inside a feature and vice versa.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ISO-043 — Cross-feature calls go through published contracts
- **Rule:** One feature uses another only via its published contract, never by reaching into its internals.
- **Defect prevented:** Reaching into another feature's internals couples them so neither can move independently.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-044 — Duplication across features is acceptable over coupling
- **Rule:** Prefer bounded duplication between features to a shared abstraction that couples them, until a real third consumer justifies extraction.
- **Defect prevented:** Premature sharing binds features together and destroys their independence.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ISO-045 — A feature's data is owned by that feature
- **Rule:** A feature owns its persistence; other features read it only through the owning feature's contract.
- **Defect prevented:** Shared direct data access makes a schema change break unrelated features.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-046 — A feature's tests live within its boundary
- **Rule:** A feature's tests are inside its boundary and move/delete with it.
- **Defect prevented:** Tests outside the boundary get orphaned when the feature is removed.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-047 — A feature's documentation lives within its boundary
- **Rule:** A feature's docs live with the feature and are subject to its lifecycle.
- **Defect prevented:** Detached docs describe a feature that may no longer exist.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-048 — Optional fields, not required ones, carry a feature onto a shared type
- **Rule:** When a feature must annotate a shared/canonical type, it adds an optional field the core ignores, never a required one.
- **Defect prevented:** A required feature field on a shared type makes the core depend on the feature.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-049 — A feature declares its external dependencies
- **Rule:** A feature lists the external services/ports it needs so a profile can validate availability before enabling it.
- **Defect prevented:** Enabling a feature whose dependency is absent fails at runtime instead of at profile validation.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

## 5. Rule-set / milestone as a separate pipeline

### ISO-050 — Any rule-set can run as its own pipeline
- **Rule:** Each rule-set (REQ / ARC / TST / FMT / ISO) can be selected to run standalone.
- **Defect prevented:** A monolithic all-or-nothing pipeline can't be applied incrementally to a host project.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-051 — A milestone can be disabled without breaking the ladder
- **Rule:** A milestone marked disabled is skipped; the Orchestrator proceeds to the next enabled milestone.
- **Defect prevented:** A hard-wired ladder can't accommodate projects that don't need every milestone.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** mechanical

### ISO-052 — Disabling a milestone disables its gate, nothing else
- **Rule:** Turning off a milestone removes only its gate and rules from the run.
- **Defect prevented:** A milestone toggle with side effects on other milestones makes the ladder unpredictable.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-053 — Cross-milestone dependencies are declared
- **Rule:** A milestone that requires another's output declares the dependency so a profile can't disable the prerequisite alone.
- **Defect prevented:** Disabling a prerequisite milestone leaves a dependent milestone with no input.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-054 — A standalone rule-set carries its own gate definition
- **Rule:** When a rule-set runs alone, its pass/fail gate is self-contained and does not assume other sets ran.
- **Defect prevented:** A gate that assumes sibling sets can't evaluate in a standalone run.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-055 — A sub-pipeline's result composes into the full pipeline
- **Rule:** Running a subset produces a result that aggregates cleanly when the full pipeline later runs.
- **Defect prevented:** Non-composable subset results force a full re-run and waste prior work.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-056 — Standalone runs are reproducible
- **Rule:** A standalone rule-set/milestone run is fully determined by its profile and inputs.
- **Defect prevented:** Irreproducible subset runs can't be trusted or re-verified.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-057 — The framework core has no dependency on any single rule-set being enabled
- **Rule:** The Orchestrator and framework contract function with any combination of rule-sets enabled or disabled.
- **Defect prevented:** A framework that assumes a specific set is on can't be used as a partial pipeline.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** framework-release
- **Check:** judgment

### ISO-058 — A disabled set is reported, not hidden
- **Rule:** A run reports which rule-sets/milestones were disabled and why.
- **Defect prevented:** Hidden disablement makes a green run look more complete than it is.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

## 6. Profile-driven selection

### ISO-059 — The active configuration is a `pipeline.profile`
- **Rule:** Which milestones, rule-sets, and features are active is expressed in a single `pipeline.profile`.
- **Defect prevented:** Configuration scattered across places can't be reviewed or reproduced as a unit.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-060 — The profile is a host-project input, not framework content
- **Rule:** The `pipeline.profile` lives with the host project and is consumed by the framework; it never changes a framework rule's meaning.
- **Defect prevented:** Folding profile choices into the framework couples the framework to one project's preferences.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** run-start
- **Check:** judgment

### ISO-061 — The profile only selects; it cannot redefine a rule
- **Rule:** A profile may enable/disable units and set thresholds a rule exposes, but cannot rewrite a rule's assertion.
- **Defect prevented:** Letting a profile redefine rules lets a project quietly weaken the standard.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-062 — The profile is validated before the run
- **Rule:** The profile is validated at run start against the registry (known IDs, satisfied dependencies) and rejected if inconsistent.
- **Defect prevented:** An invalid profile silently disables the wrong things or references dead IDs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-063 — Unknown IDs in a profile are an error
- **Rule:** A profile referencing an ID not in the registry fails validation.
- **Defect prevented:** A typo'd ID means an intended toggle silently has no effect.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-064 — The profile records a reason for each disablement
- **Rule:** Each disabled unit in a profile carries a short justification.
- **Defect prevented:** Unjustified disablement can't be reviewed and becomes a permanent unexplained gap.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-065 — Profiles are versioned
- **Rule:** Changes to a profile are versioned/tracked like any other reviewed artifact.
- **Defect prevented:** Untracked profile changes make a run's configuration irrecoverable after the fact.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-066 — Thresholds a profile may set are declared by the rule
- **Rule:** A rule that exposes a tunable threshold (e.g. the coverage bar) declares it explicitly as profile-settable.
- **Defect prevented:** Tuning undeclared internals lets a profile change behaviour the rule never intended to expose.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

## 7. Governance of toggles

### ISO-067 — Disabling a Blocking rule requires explicit sign-off
- **Rule:** A profile that disables a Blocking-severity rule requires recorded owner approval.
- **Defect prevented:** Casually disabling a Blocking rule removes a safety gate without accountability.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** run-start
- **Check:** judgment

### ISO-068 — Non-isolatable units cannot be individually disabled by a profile
- **Rule:** A profile attempting to disable an `isolatable: false` unit on its own is rejected.
- **Defect prevented:** Bypassing the isolatable flag reintroduces the dependency break the flag prevents.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-069 — Disablement is time-boxed or reviewed periodically
- **Rule:** A disabled Blocking/Should-fix unit is either time-boxed or re-reviewed on a stated cadence.
- **Defect prevented:** "Temporary" disablement becomes permanent and the gap is forgotten.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-070 — The effective ruleset is auditable per run
- **Rule:** Every run records the exact set of enabled units it evaluated against.
- **Defect prevented:** Without a per-run record, a past result can't be reconciled with the rules in force at the time.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ISO-071 — Toggling is not a substitute for fixing
- **Rule:** Disabling a rule to get past a violation is flagged as a deferral, not a resolution, and tracked to a fix.
- **Defect prevented:** Silencing rules to go green converts real defects into invisible debt.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** run-start
- **Check:** judgment

### ISO-072 — The registry marks each unit's isolatability truthfully
- **Rule:** A unit's `isolatable` flag reflects its real dependency situation; it is not set `true` for convenience.
- **Defect prevented:** A falsely-isolatable unit lets a profile break the pipeline while believing it is safe.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** run-start
- **Check:** judgment
