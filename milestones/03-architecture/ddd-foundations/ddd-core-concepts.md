> **Status:** foundations — the shared vocabulary every vector inherits.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.** Read [`layering.md`](./layering.md) next.

# DDD Core Concepts

The building blocks, defined **once** for both vectors ([TypeScript](../typescript/STRUCTURE.md), [Java/Spring](../java-spring-boot/STRUCTURE.md)). Each concept is stated as a **rule + the defect it prevents** — the framework does not carry a concept without a failure it exists to stop.

```
NO CONCEPT WITHOUT THE DEFECT IT PREVENTS.
```

## 1. The building blocks at a glance

| Concept | One-line role | Lives in | The defect it prevents |
|---------|---------------|----------|------------------------|
| **Entity** | Identity + behaviour that changes over time | `domain` | The anemic model — logic leaking into services, invariants unenforceable |
| **Value Object (VO)** | Immutable, self-validating concept with no identity | `domain` | Primitive obsession — invalid values (bad IBAN, negative money) flowing through the system |
| **Aggregate Root** | The one entity you reach a cluster through; guards its invariants | `domain` | Broken invariants from mutating inner objects behind the root's back |
| **Repository** | Persistence boundary, expressed as a domain **port** | `domain` (port) / `infrastructure` (adapter) | The domain coupling to a database vendor |
| **Domain Service** | Stateless logic spanning ≥2 aggregates | `domain` | Cross-aggregate rules smeared across use-cases or entities |
| **Application Service / Use Case** | Orchestrates one operation; holds no business rules | `application` | Fat controllers and business logic living in the transport edge |
| **Domain Event** | A fact that happened, named in past tense | `domain` | Hidden side-effects; consumers polling instead of reacting |

## 2. Entity — identity plus behaviour

**An entity is a thing with a lifecycle you track by identity, not by its field values.** Two orders with identical fields are still two orders. An entity is defined by _what it can do to itself_, not by the data it holds.

- **Rule — entities are rich, never anemic.** Every state change goes through a **method that guards the invariant** (`activate()`, `cancel(at)`, `resolveStatusChange(next)`), never through a public setter.
- **Rule — construction is guarded.** Create through a static factory (`create()` / `draft()`) that can refuse an invalid object; hydrate from storage through `restore()` / a mapper — never expose a constructor that lets a caller assemble an illegal entity.
- **Rule — no persistence knowledge on the entity.** An entity must not carry `toDynamoItem()`, `@Table`, or any storage shape. Mapping lives in the adapter.
- **Defect prevented:** without these, business rules migrate into services and controllers, the same invariant is re-checked in five places (and forgotten in the sixth), and refactoring persistence forces edits to the domain.

Transitions should **return a result** (a boolean or a small outcome object) so the caller persists **only on a real change**:

```
canTransitionTo(next: Status): boolean      // pure predicate, no mutation
applyStatus(next: Status, at: Date): boolean // guarded mutation; false = no-op
```

## 3. Value Object — validated, immutable, identity-free

**A VO is a small concept that is fully defined by its value and is illegal to hold in an invalid state.** `Money`, `Iban`, `EmailAddress`, `DateRange`.

- **Rule — validate in the constructor; throw on invalid.** A VO that exists is, by construction, valid. There is no "half-built" `Money`.
- **Rule — immutable.** Operations return a new VO; they never mutate in place.
- **Rule — equality by value.** Two VOs with equal values are equal (`equals()`), regardless of reference.
- **Defect prevented:** primitive obsession — passing raw `string`/`number` everywhere means every consumer re-validates (or doesn't), and an invalid value can travel far from where it entered.

## 4. Aggregate Root — the single door to a cluster

**An aggregate is a cluster of entities and VOs that change together and must stay consistent together; the root is the only member the outside world may hold a reference to.**

- **Rule — reference the root only.** Callers load, mutate, and save the aggregate through its root. Inner entities are reached only via root methods.
- **Rule — the root enforces the whole invariant.** If "a subscription may have at most one active plan" is a rule, the `Subscription` root enforces it — nothing else can add a plan.
- **Rule — one transaction per aggregate.** A single use-case mutates one aggregate per transaction; cross-aggregate consistency is eventual, via domain events.
- **Defect prevented:** mutating an inner object directly (e.g. flipping a line-item's status) bypasses the invariant and corrupts the cluster.

## 5. Repository — a domain port, a foreign adapter

**A repository is how the domain says "give me / keep this aggregate" without knowing where it lives.**

- **Rule — the interface is a domain port; the implementation is infrastructure.** `OrderRepository` (interface) sits in `domain`; `OrderDynamoRepository` / `OrderJpaRepository` sits in `infrastructure`. See [`ports-and-adapters` (TS)](../typescript/ports-and-adapters.md) / [(Java)](../java-spring-boot/ports-and-adapters.md).
- **Rule — method names are domain intent, never query mechanics.** `findActiveByCustomer(id)`, not `queryGsi3(...)`.
- **Rule — repositories return domain objects, not rows.** Mapping row→entity happens in the adapter.
- **Defect prevented:** the domain coupling to a specific database, and query internals leaking into business logic.

## 6. Domain Service — logic that belongs to no single entity

**When a rule spans two or more aggregates and fits inside none of them, it is a stateless domain service.** A `TransferService` moving money between two `Account` aggregates; a `PricingService` combining a `Catalogue` and a `Customer`.

- **Rule — stateless and pure of I/O.** A domain service computes; it does not call a database or an HTTP client (that is the use-case's job, via ports).
- **Rule — reach for it last.** Prefer putting behaviour on an entity/aggregate; use a domain service only when the logic genuinely belongs to none.
- **Defect prevented:** either an entity reaching into another aggregate's internals (feature envy), or the rule being duplicated across use-cases.

## 7. Application Service / Use Case — the conductor

**A use-case executes exactly one operation of the system, orchestrating domain objects and ports — and contains no business rules of its own.**

- **Rule — one operation per class, one `execute(command)`** (`RegisterOrder`, `CancelSubscription`).
- **Rule — orchestrate, don't decide.** Load via a port → call a guarded entity method → persist via a port → publish events. Every _decision_ lives in the domain; the use-case only sequences.
- **Rule — depend on ports and entities only.** A use-case never imports a concrete adapter or an SDK type; the concrete adapter is chosen at the composition root.
- **Rule — time and identity enter as inputs.** `now` and generated IDs arrive through the command/injected clock, never `Date.now()` inside the layer.
- **Defect prevented:** business logic scattered into transport/controllers, and untestable code welded to real infrastructure.

## 8. Domain Event — a named fact

**A domain event records that something meaningful happened, in the past tense (`OrderPlaced`, `SubscriptionCancelled`).**

- **Rule — past tense, immutable, self-describing.** It carries the facts a consumer needs, not a pointer the consumer must re-fetch (event-carried state transfer).
- **Rule — raised by the aggregate, dispatched by the application.** The root records the event as part of a guarded transition; the use-case publishes it after the aggregate is safely persisted.
- **Defect prevented:** hidden side-effects (a save that quietly triggers three unrelated things) and tight temporal coupling between modules.

## 9. How they compose (one request)

```
presentation → application (use-case) → domain (aggregate + VOs + domain service)
                     │                        │
                     └── depends on ──► domain ports ◄── implemented by ── infrastructure (adapters)
```

The rule that makes this safe — the **dependency rule** — and the exact import matrix are in [`layering.md`](./layering.md). How each concept is _spelled_ per language is in [`framework-variance.md`](./framework-variance.md).
