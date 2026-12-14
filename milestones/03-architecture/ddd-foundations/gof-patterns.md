> **Status:** foundations — the GoF vocabulary as it actually shows up in DDD code.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# GoF Patterns in DDD

DDD and the Gang-of-Four catalogue are the same toolbox seen from two angles: DDD names the _boundaries_, GoF names the _mechanisms_ that hold those boundaries. This file maps the handful of GoF patterns that carry their weight in a layered domain — and, for each, the DDD role it plays and the defect it prevents.

```
NO PATTERN WITHOUT A FORCE THAT DEMANDS IT. A PATTERN ADDED "TO BE CLEAN" IS ACCIDENTAL COMPLEXITY.
```

## 1. Symptom → pattern map

Reach for a pattern because a **force** in the code demands it, not for decoration.

| Symptom in the code | Pattern | DDD role |
|---------------------|---------|----------|
| A `switch`/`if-else` on a type/vendor/kind that grows every time a variant is added | **Strategy + Registry** | Interchangeable domain policies; the seam of feature isolation |
| Choosing which concrete implementation to build from an enum/config | **Factory** | The composition point mapping a variant → its adapter |
| A domain **port** needs a real external system behind it | **Adapter** | Infrastructure implements a domain-declared interface |
| Several flows share a skeleton but differ in a step or two | **Template Method** | A domain service fixing the algorithm, varying the step |
| Constructing a valid, complex aggregate step by step | **Builder** / static factory | Guarded entity construction |
| A cross-cutting concern (retry, idempotency, logging) wrapping a port call | **Decorator** | Adapter composition without touching the domain |
| Reacting to a fact without the producer knowing the consumers | **Observer** (domain events) | `OrderPlaced` → N handlers |
| One immutable object standing in for a validated primitive | **(Value Object)** | Not GoF, but the DDD twin of Flyweight/immutability |

## 2. Strategy + Registry — the workhorse

**When behaviour varies by a runtime kind and the set of kinds grows, replace the `switch` with a strategy interface plus a self-indexing registry.** This is the single most important pattern for [feature isolation](./layering.md#7-feature-isolation-within-the-layering).

- Each strategy declares the `kinds` it handles and an `apply(...)` method.
- The registry indexes strategies by iterating their declared kinds into a map — **adding a kind is a one-line new handler, never a `switch` edit**.
- An unknown kind resolves to "no handler" → a deliberate, explicit no-op, not a crash.

```
IEventStrategy { readonly kinds: EventKind[]; apply(e: Event, at: Date): void }

Registry: Map<EventKind, IEventStrategy>  // built once by folding each handler.kinds
```

- **Defect prevented:** the ever-growing `switch` that every new variant must edit (and that every merge conflicts on), and the risk of forgetting one branch.

## 3. Factory — the one place that knows the names

**A factory maps a variant identifier (enum, config flag) to the concrete adapter/strategy that serves it — and is the _only_ code allowed to know those names.**

- A `VendorFactory.get(vendor)` returning an `ISubmissionVendor` is the sole place the string `"vendor-x"` and its adapter are wired.
- Business logic asks the factory; it never branches on the vendor itself.
- **Defect prevented:** vendor/variant names leaking across the codebase (the `if (vendor === 'x')` smell) and the domain becoming vendor-aware.

## 4. Adapter — port meets the world

**An adapter implements a domain port against a real system, translating shapes at the boundary.** `OrderJpaRepository implements OrderRepository`; `StripeGateway implements PaymentGateway`.

- An adapter must **actually adapt** — translate a shape, hide an impurity, or map an error. A pass-through adapter that only forwards calls is dead weight; delete it and depend on the port directly.
- **Defect prevented:** the domain coupling to a concrete technology, and the "god-adapter" that forwards everything without adding value.

## 5. Template Method — fix the algorithm, vary the step

**When several use-cases share a skeleton (validate → reserve → charge → confirm) but differ in one step, fix the skeleton in a domain/application service and vary only the differing step via a strategy or overridable hook.**

- Prefer composition (inject the varying step as a strategy) over inheritance where the language makes inheritance rigid.
- **Defect prevented:** four near-identical flows drifting out of sync as one is patched and the others are forgotten.

## 6. Decorator — cross-cutting without contamination

**Wrap a port implementation in another implementation of the same port to add retry, caching, idempotency, or metrics — leaving both the domain and the underlying adapter untouched.**

```
IdempotentPaymentGateway implements PaymentGateway
    wraps StripeGateway (also PaymentGateway)
```

- **Defect prevented:** cross-cutting logic smeared into business code, or copy-pasted into every adapter.

## 7. Observer — domain events

**A published fact (`SubscriptionCancelled`) is consumed by handlers the producer never names.** The aggregate raises the event; the application dispatches it; handlers subscribe.

- **Defect prevented:** the producer growing a hard-coded list of "things to also do," i.e. hidden coupling and side-effects.

## 8. Patterns that are usually a mistake here

| Pattern | Why it usually hurts in a layered domain |
|---------|------------------------------------------|
| **Generic Repository `Repository<T>`** | Leaks persistence generality into the domain; kills intent-named queries. Prefer a specific port per aggregate. |
| **Singleton (as a global)** | Hidden global state defeats the injected composition root and testability. Compose singletons at the root instead. |
| **Deep inheritance hierarchies** | Rigidity; prefer composition (strategy/decorator). |
| **Abstract Factory over one implementation** | The n=1 trap — abstraction with a single concrete case is premature. Add it when the second real case arrives. |

**The rule behind the table:** _add the abstraction when the second real case arrives, not in anticipation._
