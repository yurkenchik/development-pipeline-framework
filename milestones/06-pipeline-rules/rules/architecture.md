> **Status:** rule catalogue — Architecture (DDD). The authority for Milestone 3's gate.
> **Last updated at:** 2026-09-08 · **Prefix:** `ARC-` · **Read** [`../README.md`](../README.md) for the rule-authoring standard.

# Pipeline Rules — Architecture (`ARC-`)

Architecture rules enforce Domain-Driven Design across two vectors — **TypeScript** and **Java/Spring Boot**. The layering (`domain` / `application` / `infrastructure` / `presentation`) is invariant; only its expression varies per framework. Every rule states the defect it prevents — **no boundary without evidence, no rule without the defect it prevents**. Examples use neutral domains (`Order`, `Account`, `Payment`) and belong to no specific product.

| # | Category |
|---|----------|
| 1 | Layering & the dependency rule |
| 2 | Ports & dependency inversion |
| 3 | Domain entities & rich models |
| 4 | Value objects |
| 5 | Aggregates & invariants |
| 6 | Application layer & use-cases |
| 7 | Repositories |
| 8 | Domain services & domain events |
| 9 | Errors |
| 10 | Composition root & wiring |
| 11 | Time, identity & purity |
| 12 | Shared-module ownership |
| 13 | Vendor isolation & extensibility |
| 14 | Presentation layer |
| 15 | Framework-specific expression |
| 16 | Context boundaries & package organization |
| 17 | Architecture ownership & record |

---

## 1. Layering & the dependency rule

### ARC-001 — Four layers, always
- **Rule:** Every bounded context is split into exactly four layers — `domain`, `application`, `infrastructure`, `presentation` — each a top-level folder/package.
- **Defect prevented:** Ad-hoc layouts where business logic, I/O, and transport tangle, making the code untestable and unmovable.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-002 — Dependencies point inward only
- **Rule:** Dependencies flow `presentation → application → domain` and `infrastructure → domain`; the domain depends on nothing outward.
- **Defect prevented:** Cyclic coupling that makes the domain impossible to test or reuse in isolation.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-003 — Domain knows no infrastructure
- **Rule:** No `domain` file imports from `infrastructure`, a database SDK, an HTTP client, or any framework runtime type.
- **Defect prevented:** The core model becoming welded to a vendor/DB, blocking migration and unit testing.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-004 — Application knows no infrastructure implementation
- **Rule:** The `application` layer depends only on `domain` types and ports (interfaces); it never imports a concrete adapter, DB client, or vendor class.
- **Defect prevented:** Use-cases that cannot be tested without real I/O and that pin one implementation.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-005 — Presentation knows no infrastructure implementation
- **Rule:** Transport handlers (`presentation`) depend on `application` use-cases and `domain` types only; they never touch a DB client or vendor SDK directly.
- **Defect prevented:** Business logic leaking into controllers/handlers; untestable transport.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-006 — Infrastructure is the only outward layer
- **Rule:** All external I/O — databases, queues, HTTP calls, filesystem, clocks, randomness sources — lives under `infrastructure`.
- **Defect prevented:** Side effects scattered through pure layers, defeating determinism and mocking.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-007 — No layer-skipping upward
- **Rule:** Presentation never calls a repository or adapter directly; it goes through an application use-case.
- **Defect prevented:** Orchestration and invariants bypassed, producing inconsistent state.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ARC-008 — One context per module boundary
- **Rule:** A module/package encloses exactly one bounded context; do not merge two contexts behind one boundary.
- **Defect prevented:** God-modules whose blast radius spans unrelated domains.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-009 — Context-to-context calls go through published contracts
- **Rule:** One context talks to another only via its published application contract (use-case, port, or shared-module API), never by reaching into its `domain` internals.
- **Defect prevented:** Hidden coupling that breaks silently when the other context refactors internals.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-010 — Framework types stay at the edge
- **Rule:** Web-framework / runtime types (request, response, DI decorators, ORM base classes) appear only in `presentation` and `infrastructure`, never in `domain` or `application`.
- **Defect prevented:** Core logic that cannot be reused outside one framework.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-011 — Configuration is injected, not read inline
- **Rule:** Domain and application never read environment variables or config files directly; configuration enters through the composition root.
- **Defect prevented:** Hidden global dependencies that make behaviour environment-dependent and untestable.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-012 — Logging is a port, not a global
- **Rule:** Domain/application log through an injected logging port; they never call a global logger or `console`/`System.out`.
- **Defect prevented:** Untestable, unmockable side effects and inconsistent log envelopes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-013 — No shared mutable global state
- **Rule:** No module-level mutable singletons carrying request/business state; state lives in entities or is passed explicitly.
- **Defect prevented:** Cross-request bleed and race conditions in concurrent runtimes.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-014 — Each layer is independently testable
- **Rule:** Domain and application must be unit-testable with zero real I/O; if a test needs a container/DB to exercise a use-case, the layering is wrong.
- **Defect prevented:** Slow, flaky test suites and undetected design leaks.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-015 — The import matrix is documented and enforced
- **Rule:** The allowed cross-layer import directions are declared once (lint config / module rules) and enforced by tooling, not left to reviewer memory.
- **Defect prevented:** Slow erosion of the dependency rule as the codebase grows.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

---

## 2. Ports & dependency inversion

### ARC-016 — Ports are declared in the domain
- **Rule:** Every port (interface/abstract contract) for an outward capability is declared in `domain` (e.g. `domain/**/ports`), close to the code that needs it.
- **Defect prevented:** The domain depending on concrete infrastructure instead of an abstraction it owns.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-017 — Adapters are implemented in infrastructure
- **Rule:** Every port has its concrete implementation (adapter) in `infrastructure`; the domain contains no implementation of its own ports.
- **Defect prevented:** Leakage of I/O detail into the pure core.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-018 — Interface at X, used at Y and Z
- **Rule:** An interface is defined in the layer that consumes it (the domain/application), and referenced by both the consumer (application) and the implementer (infrastructure) — the implementer depends on the interface, never the reverse.
- **Defect prevented:** Dependency arrows pointing outward; the classic "concrete class imported by the core" inversion failure.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-019 — Depend on narrow ports
- **Rule:** Consumers depend on the smallest port that covers their need; split a fat capability into role interfaces rather than one broad one.
- **Defect prevented:** Interface-segregation violations forcing mocks to stub unused methods and coupling callers to unrelated changes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-020 — Ports speak the domain language
- **Rule:** Port method names and signatures use domain intent (`findActiveByAccount`, `reserveFunds`), never storage/transport mechanics (`queryGsi3`, `postJson`).
- **Defect prevented:** Infrastructure vocabulary bleeding into the core and pinning one technology.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-021 — Ports accept/return domain types
- **Rule:** Ports exchange domain entities, value objects, or explicit domain DTOs — never raw DB rows, ORM entities, or HTTP payloads.
- **Defect prevented:** Persistence/transport shapes leaking through the abstraction.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-022 — One adapter, one responsibility
- **Rule:** An adapter implements one cohesive port (or a set of tightly related role ports for one backing system), not a grab-bag of unrelated capabilities.
- **Defect prevented:** God-adapters with wide blast radius and unclear ownership.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-023 — No pass-through adapter
- **Rule:** An adapter must actually adapt — translate a shape, hide an impurity, or enforce a boundary; a class that only forwards calls unchanged is deleted and the port used directly.
- **Defect prevented:** Ceremony layers that add indirection without value and obscure real behaviour.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-024 — Mock ports, not concretes, in tests
- **Rule:** Unit tests substitute a port with a fake/stub; they never subclass or partially mock a concrete adapter.
- **Defect prevented:** Tests coupled to implementation detail that break on refactor.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-025 — Port lives with its consumer's context
- **Rule:** A port is owned by the context that consumes it; if two contexts need similar capabilities, each declares its own port rather than sharing one across boundaries.
- **Defect prevented:** A shared port becoming a coupling channel that forces lockstep changes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-026 — No optional half-implemented ports
- **Rule:** An adapter implements the whole port; it does not throw `NotImplemented` for methods it "doesn't need yet."
- **Defect prevented:** Runtime surprises when an unimplemented path is exercised in production.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** judgment

### ARC-027 — Errors cross ports as domain errors
- **Rule:** An adapter catches infrastructure-specific errors and re-raises them as domain/port-level errors defined in the contract.
- **Defect prevented:** Callers pattern-matching on DB/vendor error codes, coupling the core to infrastructure.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-028 — Ports are synchronous about intent, honest about effects
- **Rule:** A port that performs I/O returns a promise/future (or declares checked effects) — it does not hide async I/O behind a blocking-looking signature in the core.
- **Defect prevented:** Hidden blocking calls and deadlocks in async runtimes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-029 — No service-locator inside the core
- **Rule:** Domain/application receive collaborators via constructor/parameter injection; they never resolve dependencies from a global container or locator.
- **Defect prevented:** Hidden dependencies that make behaviour non-obvious and untestable.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-030 — Every outward capability has a port
- **Rule:** Any call to a DB, queue, cache, external API, clock, or ID generator from application logic goes through a declared port — never a direct SDK call.
- **Defect prevented:** Untestable, unmovable use-cases wired directly to vendors.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

---

## 3. Domain entities & rich models

### ARC-031 — No anemic entities
- **Rule:** Entities encapsulate behaviour and invariants; a class that is only public getters/setters over data is not a domain entity.
- **Defect prevented:** The anemic-domain anti-pattern where business rules scatter into services and drift.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-032 — State mutates only through intent methods
- **Rule:** Entity state changes only through named behaviour methods that express intent (`activate()`, `resolveStatusChange()`, `setShiftEndStatsCalculated()`), never via public setters.
- **Defect prevented:** Callers putting the entity into an invalid state that no invariant guarded.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-033 — Guard methods gate transitions
- **Rule:** Before a state transition, a guard predicate (`canActivate()`, `canAcceptCollections()`) decides admissibility; the mutation method refuses inadmissible transitions.
- **Defect prevented:** Illegal transitions (e.g. activating a cancelled order) corrupting the aggregate.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-034 — Transitions are explicit and total
- **Rule:** An entity's status is a state machine with enumerated allowed transitions; every transition method documents its from→to set.
- **Defect prevented:** Undocumented, accidental transitions that leak invalid states.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-035 — Terminal states are sticky
- **Rule:** Once an entity reaches a terminal state (`cancelled`, `settled`), no method moves it out; terminal transitions short-circuit.
- **Defect prevented:** Reopening finalized records and double-processing money/state.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-036 — Private fields, intention-revealing reads
- **Rule:** Entity fields are private; reads are exposed only where needed via getters/queries, not by making internal state writable.
- **Defect prevented:** External mutation of internals bypassing invariants.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-037 — Construct valid or fail
- **Rule:** An entity cannot be constructed into an invalid state; the factory validates all invariants before returning an instance.
- **Defect prevented:** Half-built entities that pass validation later, or never.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-038 — Static factory over public constructor
- **Rule:** Entities expose named factories (`create()` for new, `draft()` for provisional, `restore()`/`rehydrate()` for loading) and keep constructors private/internal.
- **Defect prevented:** Ambiguous construction paths that skip validation or conflate "new" with "loaded".
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-039 — `restore` skips creation side effects
- **Rule:** The hydration factory (`restore`) rebuilds state without firing creation events or re-running "new record" logic.
- **Defect prevented:** Re-emitting domain events every time a record loads from storage.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-040 — Entities carry no persistence methods
- **Rule:** No `toDbRow()`/`toDynamoItem()`/`toEntity()` or ORM annotations on the domain entity; mapping to storage lives in the adapter.
- **Defect prevented:** The domain knowing its storage shape, pinning one database and breaking the dependency rule.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-041 — Entities carry no transport/serialization methods
- **Rule:** No `toJson()`/`toDto()`/`@JsonProperty` on the entity; transport mapping lives in presentation.
- **Defect prevented:** API contract leaking into the core and coupling wire format to the model.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-042 — Expose props via a read snapshot
- **Rule:** To read all fields (for mapping), the entity exposes an immutable snapshot (`toProps()`/`snapshot()`) rather than public setters or field access.
- **Defect prevented:** Adapters mutating entity internals during mapping.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-043 — Behaviour returns a result, caller persists
- **Rule:** A transition method returns whether a real change occurred (boolean/result); the caller persists only on a real change.
- **Defect prevented:** Redundant writes and event emission for no-op transitions.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-044 — Identity is a value object, stable for life
- **Rule:** Entity identity is a typed id value object assigned at creation and never mutated.
- **Defect prevented:** Identity reassignment corrupting references and audit trails.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-045 — Equality by identity, not by value
- **Rule:** Entities are equal iff their identities are equal; do not implement structural equality on entities.
- **Defect prevented:** Two distinct entities with equal fields being treated as one.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-046 — Derived data is computed, not stored twice
- **Rule:** Values derivable from other fields are computed by a method, not stored as an independently mutable field, unless the snapshot is a deliberate, documented cache.
- **Defect prevented:** Divergent duplicate state that silently goes stale.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-047 — Personal-data redaction is a domain method
- **Rule:** Erasing/redacting personal data on an entity is an explicit domain method (`erasePersonalData(at)`), not an ad-hoc field overwrite in a service.
- **Defect prevented:** Incomplete/inconsistent erasure that violates retention/privacy duties.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-048 — No infrastructure types on entity fields
- **Rule:** Entity fields are domain types (value objects, enums, primitives) — never DB clients, HTTP responses, or framework session objects.
- **Defect prevented:** The core dragging infrastructure into memory and tests.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

---

## 4. Value objects

### ARC-049 — Model concepts, not primitives
- **Rule:** Domain concepts with rules (money, IBAN, email, quantity) are value objects, not bare strings/numbers.
- **Defect prevented:** Primitive obsession — validation and units scattered and inconsistent.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-050 — Validate on construction
- **Rule:** A value object validates its invariants in its factory/constructor and cannot exist in an invalid state.
- **Defect prevented:** Invalid values propagating deep before failing.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-051 — Immutable
- **Rule:** Value objects are immutable; "changing" one returns a new instance.
- **Defect prevented:** Shared-reference mutation bugs and broken equality.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-052 — Equality by value
- **Rule:** Two value objects are equal iff all their components are equal; equality/hashing is implemented accordingly.
- **Defect prevented:** Set/map lookups and comparisons failing on logically equal values.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-053 — No identity
- **Rule:** Value objects have no id and are interchangeable when equal.
- **Defect prevented:** Accidental entity semantics on things that are pure values.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-054 — Behaviour lives on the value object
- **Rule:** Operations over a value (add money, mask a card, compare quantities) are methods on the value object, not free functions elsewhere.
- **Defect prevented:** Logic duplicated and drifting away from the data it governs (feature envy).
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-055 — Units and currency are explicit
- **Rule:** Quantities carry their unit/currency; arithmetic across mismatched units/currencies is rejected, not silently coerced.
- **Defect prevented:** Currency/unit mixing producing financially wrong results.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-056 — Self-masking sensitive values
- **Rule:** A value object wrapping sensitive data (PAN, IBAN, secret) masks itself in its string/serialization form by default.
- **Defect prevented:** Sensitive data leaking into logs and error messages.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### ARC-057 — Normalize on construction
- **Rule:** Value objects normalize input (trim, lowercase email, canonical IBAN) so equality and storage are consistent.
- **Defect prevented:** Duplicate-but-unequal values and lookup misses.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-058 — No I/O in value objects
- **Rule:** Value objects are pure; construction/validation performs no I/O (no DB/network checks).
- **Defect prevented:** Hidden side effects and non-deterministic construction.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-059 — Enumerated concepts use enums/sealed types
- **Rule:** Closed sets of values (status, kind, reason) are enums or sealed/union types, not free strings.
- **Defect prevented:** Typos and unhandled cases at runtime.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-060 — Exhaustive handling of enumerated values
- **Rule:** Switches/matches over an enum are exhaustive; adding a case forces every consumer to handle it (compiler-enforced where possible).
- **Defect prevented:** Silent no-ops when a new status is introduced.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

---

## 5. Aggregates & invariants

### ARC-061 — One aggregate, one consistency boundary
- **Rule:** An aggregate is the transactional consistency boundary; invariants that must hold together live inside one aggregate.
- **Defect prevented:** Cross-aggregate invariants that cannot be enforced atomically.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-062 — Reach the aggregate only through its root
- **Rule:** External code references and loads only the aggregate root; internal children are reached through the root.
- **Defect prevented:** Direct child mutation bypassing the root's invariants.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-063 — Root enforces all aggregate invariants
- **Rule:** Every operation touching aggregate children goes through root methods that re-check invariants after the change.
- **Defect prevented:** Children drifting into a state the root would forbid.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-064 — Reference other aggregates by id
- **Rule:** An aggregate holds other aggregates' ids, not their object references.
- **Defect prevented:** Huge object graphs, accidental cross-boundary edits, and load explosions.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-065 — One aggregate per transaction
- **Rule:** A single use-case mutates one aggregate per transaction; cross-aggregate changes are coordinated by events/eventual consistency, not one big transaction.
- **Defect prevented:** Wide locks, deadlocks, and unscalable write paths.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-066 — Invariants are checked in code, not comments
- **Rule:** Every stated invariant has an executable guard; "must always" statements without enforcing code are defects.
- **Defect prevented:** Invariants that hold only by convention until someone forgets.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-067 — Status is a fold where it derives from history
- **Rule:** When an aggregate's status is a function of its child events/attempts, it is computed by folding over them, not set directly.
- **Defect prevented:** Status and underlying facts disagreeing.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-068 — Narrow, documented status escapes
- **Rule:** Any status write outside the fold (e.g. an explicit cancel) is deliberately narrow, single-purpose, and documented in-code.
- **Defect prevented:** Back doors that let arbitrary code overwrite computed state.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-069 — Enforce monotonic counters/versions
- **Rule:** Sequence numbers, versions, and attempt counters only increase; the entity rejects out-of-order updates.
- **Defect prevented:** Lost updates and replayed stale writes.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-070 — Optimistic concurrency on writes
- **Rule:** Aggregate writes carry a version/etag check so concurrent modifications fail loudly rather than silently overwrite.
- **Defect prevented:** Lost updates under concurrency.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-071 — Single-use latches are write-once
- **Rule:** One-shot flags (`markConsumed`, `markSettled`) can be set once; a second attempt is a no-op or a rejected operation, never a silent re-set.
- **Defect prevented:** Double consumption / double settlement of a one-time resource.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-072 — Keep aggregates small
- **Rule:** Prefer small aggregates; if a root accumulates unrelated children, split the context.
- **Defect prevented:** Large aggregates causing contention and load cost.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

---

## 6. Application layer & use-cases

### ARC-073 — One use-case per operation
- **Rule:** Each business operation is a single use-case class with one entry method (`execute`/`handle`); do not bundle multiple operations into one service.
- **Defect prevented:** Fat services with tangled responsibilities and unclear transaction scope.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-074 — Use-cases orchestrate, never hold domain logic
- **Rule:** A use-case loads aggregates, invokes their behaviour, and persists via ports; business rules stay in the domain, not in the use-case.
- **Defect prevented:** Domain logic leaking into the application layer where it can't be reused or unit-tested against the model.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-075 — Use-cases depend on ports only
- **Rule:** A use-case's collaborators are typed as ports/interfaces and injected; it never news up an adapter.
- **Defect prevented:** Pinned implementations and untestable orchestration.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-076 — Explicit command/input objects
- **Rule:** A use-case takes a typed command/input object, not a loose bag of positional args or an inline object literal.
- **Defect prevented:** Argument drift and silent breakage when inputs change.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-077 — Commands carry cross-cutting context explicitly
- **Rule:** Tenant/client id, actor, idempotency key, and the current time are fields on the command, passed in — never read from ambient globals inside the use-case.
- **Defect prevented:** Hidden context that breaks multi-tenant isolation and determinism.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-078 — Use-cases return domain results, not transport shapes
- **Rule:** A use-case returns a domain result/DTO; formatting to HTTP/JSON happens in presentation.
- **Defect prevented:** Transport concerns leaking into the application layer.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-079 — Transaction boundary is the use-case
- **Rule:** The unit-of-work / transaction opens and commits at the use-case boundary, not inside entities or adapters.
- **Defect prevented:** Partial writes and inconsistent aggregates on failure.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-080 — Idempotent write use-cases
- **Rule:** Use-cases that cause external/monetary effects are idempotent on a caller-supplied key; a retry produces no duplicate effect.
- **Defect prevented:** Double charges / duplicate records on retries.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-081 — Read models are separate from write use-cases
- **Rule:** Queries use dedicated read paths/projections; they do not load full write aggregates just to read a field.
- **Defect prevented:** Expensive loads and accidental writes on read paths.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-082 — Read projections are pure and product-owned
- **Rule:** Projection/mapping from domain to read DTO is a pure function owned by the consuming side; it performs no I/O.
- **Defect prevented:** Hidden queries inside "mappers" and untraceable load amplification.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-083 — Ack then work on async edges
- **Rule:** Use-cases triggered by messages acknowledge only after durable progress or design for at-least-once redelivery; they never ack-then-lose.
- **Defect prevented:** Silently dropped events and lost work.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-084 — Fail loud on unexpected states
- **Rule:** A use-case that encounters an impossible/unexpected state raises a typed error rather than continuing on a best-effort guess.
- **Defect prevented:** Silent corruption masked as success.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-085 — No presentation objects in use-cases
- **Rule:** Request/response/framework context objects never appear in use-case signatures; presentation unwraps them first.
- **Defect prevented:** The application layer coupling to one transport.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-086 — Application services coordinate, domain services decide
- **Rule:** Cross-aggregate coordination that is orchestration lives in the application layer; cross-aggregate *rules* live in a domain service.
- **Defect prevented:** Business rules stranded in orchestration code.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-087 — Explicit effect ordering, dispatch before crash-prone steps documented
- **Rule:** When a use-case performs multiple effects (persist, dispatch webhook, enqueue), the ordering and its failure semantics are explicit and documented.
- **Defect prevented:** Ambiguous partial-failure behaviour (e.g. webhook sent but state never written).
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### ARC-088 — No God application service
- **Rule:** An application service does not accumulate unrelated use-cases; split by operation/cohesion.
- **Defect prevented:** Merge bottlenecks and wide blast radius on a single class.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 7. Repositories

### ARC-089 — Repository port in domain, adapter in infrastructure
- **Rule:** A repository is a port declared in `domain` and implemented by an adapter in `infrastructure`.
- **Defect prevented:** The core depending on a database technology.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-090 — One repository per aggregate root
- **Rule:** Repositories are keyed to aggregate roots; there is no repository for a child entity or a random query surface.
- **Defect prevented:** Bypassing the aggregate boundary and scattering persistence logic.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-091 — Repositories return whole aggregates
- **Rule:** A repository loads and saves complete, valid aggregates — not partial rows; reconstruction goes through the entity's `restore` factory.
- **Defect prevented:** Partially-hydrated aggregates violating invariants.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-092 — Domain-intent method names
- **Rule:** Repository methods name intent (`findActiveByAccount`, `save`), never storage mechanics (`scanTable`, `queryIndex2`).
- **Defect prevented:** Storage detail leaking into the contract.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-093 — No query-builder leakage
- **Rule:** Repository interfaces do not expose ORM query builders, SQL strings, or DB filter objects to callers.
- **Defect prevented:** Callers constructing storage-specific queries, defeating the abstraction.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-094 — Mapping lives in the repository adapter
- **Rule:** Domain↔storage mapping (row↔entity) is implemented in the repository adapter, using the entity's snapshot and `restore` factory.
- **Defect prevented:** Mapping logic drifting into the domain or use-cases.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-095 — No generic all-purpose repository
- **Rule:** Avoid a single generic `Repository<T>` exposing arbitrary CRUD across every entity; repositories are specific to their aggregate and its access patterns.
- **Defect prevented:** An unbounded query surface that erodes aggregate boundaries.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-096 — Not-found is explicit
- **Rule:** A load that finds nothing returns an explicit absence (option/null-object/typed not-found), and callers handle it; it never returns a half-built entity.
- **Defect prevented:** Null-pointer surprises and silent empty-state processing.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-097 — Ownership predicate on every read and write
- **Rule:** Multi-tenant repositories scope every query by owner/tenant id on both reads and writes.
- **Defect prevented:** Cross-tenant data leakage and cross-tenant writes.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-098 — Repositories don't emit domain events
- **Rule:** Event emission is a domain/application concern; repositories persist state and do not publish business events as a side effect of saving.
- **Defect prevented:** Events firing on hydration or on non-business saves.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 8. Domain services & domain events

### ARC-099 — Domain service only for cross-aggregate rules
- **Rule:** A domain service exists only when logic spans multiple aggregates or belongs to no single entity; single-aggregate logic stays on the entity.
- **Defect prevented:** Service sprawl re-creating the anemic-domain anti-pattern.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-100 — Domain services are stateless and pure
- **Rule:** Domain services hold no mutable state and perform no I/O; they compute over domain inputs.
- **Defect prevented:** Hidden side effects and non-determinism in the core.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-101 — Events are past-tense facts
- **Rule:** Domain events name something that has already happened (`OrderPlaced`, `PaymentSettled`) and are immutable.
- **Defect prevented:** Command-shaped "events" that couple producer and consumer intent.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-102 — Events carry enough state (self-sufficient)
- **Rule:** An event carries the data a consumer needs to act without calling back for more, unless a callback is a deliberate, documented choice.
- **Defect prevented:** Chatty callbacks and race conditions where the source changed before the consumer read it.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ARC-103 — Events raised by the aggregate, dispatched by the application
- **Rule:** The aggregate records events during a transition; the application layer dispatches them after commit.
- **Defect prevented:** Events dispatched before the state that justifies them is durable.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-104 — Versioned event contracts
- **Rule:** Event payload changes are backward-compatible or explicitly versioned; consumers tolerate unknown fields.
- **Defect prevented:** Breaking downstream consumers on a producer change.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ARC-105 — Idempotent event consumers
- **Rule:** Event handlers are idempotent; re-delivery of the same event causes no duplicate effect.
- **Defect prevented:** Double-processing under at-least-once delivery.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-106 — Handler resolution by registry, not by giant switch
- **Rule:** Event/command handlers self-register their handled kinds into a registry; dispatch looks up the registry, and an unknown kind is a deliberate no-op or typed error.
- **Defect prevented:** A central switch that everyone must edit — the classic extension bottleneck.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 9. Errors

### ARC-107 — Typed domain errors, not generic throws
- **Rule:** The domain raises specific typed errors (`InvalidIbanError`, `OrderAlreadyCancelledError`), not bare `Error`/`RuntimeException` with a string.
- **Defect prevented:** Callers string-matching messages and mishandling failures.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-108 — Split invariant errors from workflow errors
- **Rule:** Domain-invariant errors live in the domain; product/workflow errors (not-authorized, precondition-missing) live in the consuming layer's `errors`.
- **Defect prevented:** The core owning product policy, and vice versa.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-109 — Errors carry a stable code
- **Rule:** Each error type carries a stable, documented code usable by clients and traceable in logs.
- **Defect prevented:** Fragile message-based handling and unsearchable incidents.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-110 — Retryable vs terminal is explicit
- **Rule:** Errors declare whether they are retryable; callers/retry layers read the flag rather than guessing.
- **Defect prevented:** Retrying non-retryable failures (or giving up on transient ones).
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-111 — Presentation maps errors to transport codes
- **Rule:** The mapping from domain/workflow error → HTTP status/response is done in presentation, in one place per transport.
- **Defect prevented:** Status codes scattered and inconsistent across handlers.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-112 — Never swallow errors silently
- **Rule:** No empty catch blocks; a caught error is handled, re-raised, or logged-with-context and rethrown.
- **Defect prevented:** Failures disappearing and corrupting state unnoticed.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-113 — No sensitive data in error messages
- **Rule:** Error messages and codes contain no secrets or personal data; sensitive context is redacted.
- **Defect prevented:** Data leakage through error responses and logs.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** mechanical

### ARC-114 — Existence-safe authorization errors
- **Rule:** For resources the caller may not access, respond not-found rather than forbidden, so existence is not leaked.
- **Defect prevented:** Enumeration attacks via differential auth responses.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

---

## 10. Composition root & wiring

### ARC-115 — Exactly one composition root
- **Rule:** All concrete dependencies are wired in a single composition root per deployable; the rest of the code receives collaborators by injection.
- **Defect prevented:** Wiring scattered everywhere, making the dependency graph unknowable.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-116 — Concrete types named only at the root
- **Rule:** Adapter/vendor concrete classes are referenced only in the composition root (or a factory it owns); the rest of the code names ports.
- **Defect prevented:** Hidden couplings to concretes deep in the codebase.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-117 — Mock-vs-live decided once
- **Rule:** Whether a run uses live or mock adapters is decided once, at the composition root, by explicit configuration — not by scattered `if (isTest)` checks.
- **Defect prevented:** Test/prod behaviour diverging via conditionals sprinkled through logic.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-118 — No `if (env)` branching in domain/application
- **Rule:** Environment-specific behaviour is chosen by injecting a different adapter, never by branching on environment inside pure layers.
- **Defect prevented:** Untestable environment coupling and behaviour that only reproduces in one stage.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-119 — Startup asserts required wiring
- **Rule:** The composition root fails fast at boot if a required dependency/config is missing, rather than failing lazily on first use.
- **Defect prevented:** Latent misconfiguration surfacing as a mid-flight production error.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-120 — Factories map a selector to an implementation
- **Rule:** When multiple implementations exist (vendors, strategies), a factory maps a typed selector → implementation; this factory is the only selector-aware code.
- **Defect prevented:** Selector `switch`es duplicated across the codebase.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-121 — Singletons for stateless adapters only
- **Rule:** Only stateless adapters are shared as singletons; anything holding per-request/per-tenant state is created per scope.
- **Defect prevented:** State bleed across requests/tenants.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-122 — Composition root holds no business logic
- **Rule:** The root only wires and starts; it contains no domain rules or orchestration.
- **Defect prevented:** Logic hiding in bootstrap code where it can't be tested.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

---

## 11. Time, identity & purity

### ARC-123 — Inject the clock
- **Rule:** Current time enters through an injected clock/`now` value; domain/application never call the ambient system clock.
- **Defect prevented:** Non-deterministic, untestable time-dependent logic.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-124 — Inject randomness and id generation
- **Rule:** Random values and ids are produced by injected ports, not by calling a global RNG/UUID function inside pure layers.
- **Defect prevented:** Untestable, non-reproducible behaviour.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-125 — Pure domain functions
- **Rule:** Domain methods are deterministic given their inputs and injected collaborators; no hidden reads of time, env, or I/O.
- **Defect prevented:** Flaky tests and irreproducible production behaviour.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-126 — Timestamps are timezone-explicit
- **Rule:** Times are stored/handled as unambiguous instants (UTC/epoch); local-time assumptions are confined to presentation.
- **Defect prevented:** Off-by-timezone bugs in scheduling and reporting.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-127 — No money in floats
- **Rule:** Monetary amounts use integer minor units or a decimal type, never binary floating point.
- **Defect prevented:** Rounding errors in financial calculations.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** mechanical

### ARC-128 — Deterministic ordering
- **Rule:** Where order matters, sort explicitly by a stable key; never rely on map/set/query iteration order.
- **Defect prevented:** Intermittent bugs from unstable iteration order.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-129 — No hidden network/disk in "pure" helpers
- **Rule:** Utility/helper functions used by the core do not perform I/O; if they must, they become ports.
- **Defect prevented:** Surprise side effects breaking determinism and tests.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-130 — Immutability by default
- **Rule:** Prefer immutable data structures in the core; mutation is local and explicit.
- **Defect prevented:** Aliasing bugs from shared mutable references.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 12. Shared-module ownership

### ARC-131 — Module owns the domain model
- **Rule:** A shared module owns its entities, value objects, canonical types, ports, domain-invariant errors, and vendor adapters; consumers do not redefine them.
- **Defect prevented:** Divergent copies of the same concept drifting between consumers.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-132 — Consumer owns orchestration and policy
- **Rule:** The consuming product owns use-cases, product policy, transport, external wiring, and product-workflow errors — not the module.
- **Defect prevented:** Product concerns leaking into shared code, coupling all consumers to one product's needs.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-133 — Re-export, never re-declare
- **Rule:** A consumer that needs a module-owned enum/type/entity/error re-exports it; it never re-declares a local copy.
- **Defect prevented:** Two definitions of one concept that silently diverge.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-134 — Inject module ports directly
- **Rule:** Module ports and entities are injected straight into the consumer's application layer; wrapping them in a redundant local interface is forbidden.
- **Defect prevented:** Pass-through indirection with no adapting value.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-135 — Consume via the published surface only
- **Rule:** Consumers import from the module's published entry point, never deep-import its internal files.
- **Defect prevented:** Breakage when the module refactors internals it never promised as API.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-136 — Extract a module only at the second real consumer
- **Rule:** Code becomes a shared module only when a genuine second consumer exists; do not pre-extract "for reuse."
- **Defect prevented:** Premature abstraction and speculative generality (YAGNI).
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ARC-137 — Share the mechanism, not the policy
- **Rule:** Shared modules encapsulate reusable mechanism; product-specific policy stays in the product.
- **Defect prevented:** Policy baked into shared code forcing every consumer to inherit one product's decisions.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-138 — Breaking changes must break compilation
- **Rule:** A breaking change to a shared contract is compile-breaking (renamed/removed symbol), never a silent semantic change under the same signature.
- **Defect prevented:** Runtime surprises in consumers that still compiled.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** design-review
- **Check:** judgment

### ARC-139 — A bump and its propagation are one work item
- **Rule:** Publishing a module change includes updating every consumer to the new version in the same unit of work.
- **Defect prevented:** Consumers stranded on incompatible versions.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** merge-gate
- **Check:** judgment

### ARC-140 — Compose, don't inherit, across the module seam
- **Rule:** Consumers compose module behaviour via ports/objects; they do not extend module classes to override behaviour.
- **Defect prevented:** Fragile base-class coupling across the version boundary.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 13. Vendor isolation & extensibility

### ARC-141 — Vendor names confined to their adapter
- **Rule:** A vendor/provider's name and API shapes appear only under `infrastructure/**/vendors/<name>/` (or the composition root); nowhere else.
- **Defect prevented:** Vendor-specific branching spreading through the core (`if (vendor === 'x')`).
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-142 — Canonical core, vendor-free vocabulary
- **Rule:** The domain uses canonical, vendor-neutral names for concepts and statuses; each vendor adapter maps its terms to the canonical ones.
- **Defect prevented:** One vendor's naming leaking in and blocking a second vendor.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-143 — One fold, no per-vendor branches in logic
- **Rule:** Business decisions read canonical state; there is no `switch(vendor)` inside domain/application logic.
- **Defect prevented:** Combinatorial vendor branches that are impossible to test.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-144 — Design for n≥2 even with one vendor
- **Rule:** Even with a single current vendor, the port/adapter seam is real; do not inline the one vendor's calls "because there's only one."
- **Defect prevented:** The n=1 trap — a rewrite when the second vendor arrives.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ARC-145 — Capabilities are declared, not assumed
- **Rule:** Vendor capability differences (supports polling, requires web-form) are expressed as declared capability data the core reads, not hard-coded assumptions.
- **Defect prevented:** Core logic assuming every vendor behaves like the first one.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-146 — Strategy over conditional for variant behaviour
- **Rule:** Variant behaviour is modelled as strategy objects selected by a registry/factory, not as expanding conditionals.
- **Defect prevented:** Conditional sprawl that grows with every new variant.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-147 — Strategies self-declare what they handle
- **Rule:** Each strategy declares the kinds/cases it handles; the registry indexes them, so adding a case is a new class, not an edit to a central switch.
- **Defect prevented:** The open/closed violation of editing shared dispatch for every extension.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-148 — Feature removal test
- **Rule:** An isolatable feature (strategy + flag + optional DTO field) must pass the removal test: delete the strategy and turn the flag off → behaviour is byte-for-byte the prior behaviour.
- **Defect prevented:** Features entangled such that removing one breaks unrelated paths.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-149 — Routing decided at birth, then sticky
- **Rule:** Which variant/vendor handles a record is decided once when the record is created and stored on it; later processing reads the stored choice rather than re-deciding.
- **Defect prevented:** A record being routed to different vendors on different steps.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** design-review
- **Check:** judgment

### ARC-150 — Unknown variant is a deliberate outcome
- **Rule:** When no strategy matches, the result is an explicit, documented no-op or typed error — never an accidental silent pass.
- **Defect prevented:** New cases silently skipped because nothing handled them.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

---

## 14. Presentation layer

### ARC-151 — Presentation is thin
- **Rule:** Handlers parse/validate input, call one use-case, and map the result/error to the transport; they hold no business logic.
- **Defect prevented:** Logic trapped in controllers where it can't be reused or unit-tested.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-152 — Validate and parse at the boundary
- **Rule:** Input is validated and parsed into typed domain inputs at the edge (schema validation), so inner layers trust their inputs.
- **Defect prevented:** Unvalidated/untrusted data reaching the core.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-153 — Explicit request→command mapping
- **Rule:** The handler maps the request into the use-case command explicitly; it does not pass the raw request object inward.
- **Defect prevented:** Transport shape coupling the application layer.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### ARC-154 — One handler per operation
- **Rule:** Each transport entry point maps to one operation/use-case; no mega-handler dispatching many operations by a field.
- **Defect prevented:** Fat handlers with tangled responsibilities and unclear routing.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-155 — Authn/authz at the edge, ownership in the core
- **Rule:** Authentication and coarse authorization happen at the boundary; resource-ownership checks are enforced again in the use-case/repository.
- **Defect prevented:** Confused-deputy and IDOR bugs when the edge check is bypassed.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-156 — Response shape owned by presentation
- **Rule:** The external response DTO is defined and built in presentation; the domain never shapes itself to the API.
- **Defect prevented:** API/domain co-evolution lock-in.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

---

## 15. Framework-specific expression

### ARC-157 — TypeScript: layers are alias-addressed
- **Rule:** In TS repos, layers are imported via path aliases (`@domain/*`, `@application/*`, `@infrastructure/*`, `@presentation/*`) configured once; the alias boundaries encode the dependency rule.
- **Defect prevented:** Deep relative imports that obscure and erode layer boundaries.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-158 — TypeScript: no `any` across a port
- **Rule:** Port signatures are fully typed; `any`/`unknown`-without-narrowing is not allowed at a contract boundary.
- **Defect prevented:** Type holes that let invalid data cross the seam.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-159 — TypeScript: published module has a curated index
- **Rule:** A shared TS module exposes a hand-curated `index` re-export surface; internal files are not part of the contract.
- **Defect prevented:** Consumers depending on internals via deep imports.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-160 — Java/Spring: package-by-layer-within-context
- **Rule:** Spring projects use packages `<context>.domain`, `<context>.application`, `<context>.infrastructure`, `<context>.presentation`; dependency direction is enforced (e.g. ArchUnit / module rules).
- **Defect prevented:** Package tangles that violate the dependency rule.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-161 — Java/Spring: framework annotations stay out of the domain
- **Rule:** `@Component`/`@Service`/`@Repository`/`@Entity`(JPA)/`@Autowired` do not appear on domain classes; the domain is plain Java, wired by configuration in infrastructure.
- **Defect prevented:** The domain coupling to Spring/JPA, defeating portability and pure unit tests.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** mechanical

### ARC-162 — Java/Spring: constructor injection only
- **Rule:** Dependencies are injected via constructors (final fields); no field/setter `@Autowired`.
- **Defect prevented:** Hidden mutable dependencies and objects constructable in an invalid wiring state.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### ARC-163 — Java/Spring: separate JPA entity from domain entity
- **Rule:** JPA/persistence entities live in infrastructure and are mapped to/from the domain entity in the repository adapter; the domain entity carries no ORM annotations.
- **Defect prevented:** The persistence model masquerading as the domain model and dictating its shape.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-164 — Ports are interfaces in both vectors
- **Rule:** A port is a plain interface (TS `interface`, Java `interface`); adapters `implements` it. The interface is owned by the inner layer, the implementation by infrastructure.
- **Defect prevented:** Inverted ownership where the core depends on a concrete class.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-165 — TypeScript: interfaces declared in their own file, never inline in a consumer
- **Rule:** In TS, an interface/port is declared in its own file at its owning layer (per [`ARC-018`](#arc-018--interface-at-x-used-at-y-and-z)); it is never co-declared inside a use-case, service, adapter, entity, value-object, controller, or DTO file. A consumer file imports the contract — it does not define it.
- **Defect prevented:** Contracts scattered across implementation files: the seam becomes impossible to locate, and a port silently couples to its single consumer.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### ARC-166 — TypeScript (Express/Nest): object-oriented composition only
- **Rule:** On Express+TS and Nest+TS, application units are classes with methods — use-cases, services, controllers, adapters, and the composition/bootstrap root are objects, not free functions or module-level lambdas. A callback handed to the framework delegates to a method; no business logic lives in an inline arrow.
- **Defect prevented:** Drift into ad-hoc procedural modules that bypass DI, dodge the layer rules, and cannot be substituted at the seam.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 16. Context boundaries & package organization

The layer rules (§1) say *where* a type lives by responsibility; these say *how* a context's package tree grows, how one context reaches another, and what may be shared across contexts. They sharpen — do not replace — [`ARC-009`](#arc-009--context-to-context-calls-go-through-published-contracts) (context-to-context via published contracts), [`ARC-025`](#arc-025--port-lives-with-its-consumers-context) (port lives with its consumer), and [`ARC-136`](#arc-136--extract-a-module-only-at-the-second-real-consumer) (extract at the second consumer). See the language package trees in [`03-architecture/*/STRUCTURE.md`](../../03-architecture/).

### ARC-167 — Domain sub-packages are created by kind, on demand
- **Rule:** Within a layer, code is grouped into by-kind sub-packages taken from the language `STRUCTURE.md` (Java domain: `entity`, `vo`, `enums`, `port`, `repository`, `service`, `event`, `error`). A sub-package is created only once it holds a real type; no empty or placeholder-only "ceremonial" kind-folder is created in anticipation of a concept the context does not yet have.
- **Defect prevented:** Anemic structure — an elaborate empty folder tree advertising aggregates, events, or repositories a stateless context never grows, misleading readers and inviting premature modelling.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-168 — Cross-context access goes through an anti-corruption adapter in the caller
- **Rule:** When one context depends on another, the caller declares a port in its **own** domain and implements it as an anti-corruption adapter in its **own** infrastructure. That adapter is the single place the other context's published contract is named, and it translates the exchange into the caller's own domain types. No foreign context's types appear above the adapter. This is the concrete shape [`ARC-009`](#arc-009--context-to-context-calls-go-through-published-contracts) and [`ARC-025`](#arc-025--port-lives-with-its-consumers-context) take when the published contract is an in-process call; asynchronous events are a deferred alternative, not a replacement.
- **Defect prevented:** Two contexts fused by a shared type — a model change in one silently breaks the other, and each context's ubiquitous language bleeds into the next.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-169 — The in-repo shared kernel admits only pure, stable types with a second consumer
- **Rule:** An in-repository shared kernel (e.g. Java `shared/`) holds only framework-free, dependency-light, stable types (base domain error, a tenant-id value object) and a type enters it only once a genuine second consuming context exists — [`ARC-136`](#arc-136--extract-a-module-only-at-the-second-real-consumer) applied to types rather than modules. Policy, orchestration, vendor vocabulary, and single-context types never live in the shared kernel; they stay in their context and are duplicated over coupled ([`ARC-137`](#arc-137--share-the-mechanism-not-the-policy)).
- **Defect prevented:** A shared kernel that swells into a god-module coupling every context, so no context can evolve its language independently.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

---

## 17. Architecture ownership & record

The architecture is decided before code exists, so it needs a record to be checked against and an owner to answer for it. These rules make both explicit; the record's shape is [`03-architecture/_templates/ARCHITECTURE.template.md`](../../03-architecture/_templates/ARCHITECTURE.template.md).

### ARC-170 — The architecture is recorded in one architecture doc before code
- **Rule:** Before Milestone 5 writes any code, the architecture is recorded in a single architecture doc shaped by the framework template: context map, per-context design inventory (aggregates and invariants, use-cases, ports → adapters, repositories, events), the composition root, cross-cutting concerns, and architecture decisions.
- **Defect prevented:** Architecture that lives only in code or in conversation cannot be validated before code exists, and every later check has nothing to compare against.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### ARC-171 — The architecture is the human's, approved after its last change
- **Rule:** The human approves the architecture with `pipeline approve` — having been shown the one-way decisions it lists — after the architecture doc's last change; any later change requires a new approval. The framework validates and proposes; it never approves on the human's behalf.
- **Defect prevented:** An architecture the AI produced and the human never consciously owned ships one-way decisions nobody chose.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment
