> **Status:** guide — the design approaches this milestone recognises.
> **Last updated at:** 2026-09-08 · **Milestone 2 · System Design.** Read the [milestone README](../README.md) first.

# System Design Approaches

System Design is **mostly the human's work**. The framework does not invent the design — it **recognises which approach you are using, holds you to that approach's obligations, and corrects drift** against the project's known patterns and components. This guide is the catalogue of approaches the framework can recognise and the trigger that selects each.

```
Iron Law
NAME THE APPROACH BEFORE YOU DRAW THE FIRST BOX.
An unnamed design cannot be validated — the framework has nothing to check it against.
```

## 1. Why name the approach at all

- **A design is validated against a standard, not against taste.** — Until you declare the approach, "is this good?" has no answer; declare it and every obligation below becomes a checkable claim.
- **Approaches carry obligations, not just shapes.** — Choosing "event-driven" is choosing to answer "what is the source of truth, and what is a projection?"; the framework asks that question _because_ you named the approach.
- **Mixed approaches are legal, silent mixing is not.** — A system may be layered at the edge and event-driven in the core; you must say so, per component, so each region is judged by its own rules.

## 2. The recognised approaches

| Approach | Use it when | Core obligation the framework checks |
|----------|-------------|--------------------------------------|
| **Layered / hexagonal (DDD)** | Business rules dominate; the domain is worth protecting from I/O | Dependencies point inward; the domain knows no infrastructure (feeds [Architecture](../../03-architecture/README.md)) |
| **Event-driven / async** | Work must survive failure, decouple producers from consumers, or absorb bursts | One source of truth; everything else is a rebuildable projection; at-least-once delivery is handled |
| **Request/response (synchronous)** | The caller must have the answer before proceeding; latency budget is tight | Every downstream call has a timeout, a failure mode, and an idempotency story |
| **Pipeline / staged** | Data flows through ordered transforms, each independently reasoned | Each stage has one responsibility and a typed contract with the next |
| **State-machine-centric** | The entity's lifecycle is the hard part (statuses, transitions, terminal states) | Transitions are explicit, guarded, and monotonic where required |
| **Batch / scheduled** | Work is periodic and tolerant of latency | Runs are scoped (never "all clients at once"), re-runnable, and idempotent |
| **CRUD / thin** | The feature is genuinely storage-with-validation; no meaningful invariants | Honestly declared as thin — no ceremony pretending there is a domain |

> **On CRUD/thin:** declaring "thin" is a valid, respected verdict. The failure is dressing a thin feature in a rich domain, or hiding real invariants inside a "thin" label.

## 3. Selecting an approach

Walk this decision path per component (not per feature — a feature may span several):

```
Does the component hold non-trivial business invariants?
  ├─ no  → is it periodic?  ── yes → Batch / scheduled
  │                          └ no  → CRUD / thin  (declare it, move on)
  └─ yes → must the caller get the result synchronously?
             ├─ yes → Request/response  (+ Layered/DDD inside)
             └─ no  → is the lifecycle the hard part?
                        ├─ yes → State-machine-centric
                        └─ no  → Event-driven / async
```

## 4. Composing approaches

- **Declare the seam.** — When two approaches meet (e.g. a synchronous edge over an event-driven core), name the seam and state which side owns truth; an undeclared seam is where consistency bugs breed.
- **One truth per data item.** — Across any composition, each fact has exactly one authoritative owner; every other copy is a projection labelled as such.
- **Keep the boundary greppable.** — The approach chosen per component is recorded in the [patterns & components inventory](./patterns-and-components-inventory.md) so a reviewer can find it, not infer it.

## 5. What this feeds

The named approach per component is an **input to validation** ([validation-and-correction](./validation-and-correction.md)) and to the **Architecture milestone** — a component named "Layered/DDD" here must satisfy the DDD layering rules there. A mismatch between the named approach and the built architecture is a gate failure.

## Related

- [How to understand the system](./how-to-understand-the-system.md) · [Focus guide](./focus-guide.md) · [Validation & correction](./validation-and-correction.md) · [Patterns & components inventory](./patterns-and-components-inventory.md)
