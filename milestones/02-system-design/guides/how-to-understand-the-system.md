> **Status:** guide — how to read a system before you change it.
> **Last updated at:** 2026-09-08 · **Milestone 2 · System Design.**

# How to Understand the System

Before you design a change, you must be able to **read the system it lands in**. This guide is the reading order: build the component map, find the boundaries, then trace data and control. The framework uses the same reading to hold your design accountable — so the map you build here is not throwaway, it is recorded in the [inventory](./patterns-and-components-inventory.md).

```
Iron Law
YOU MAY NOT DESIGN INTO A REGION YOU CANNOT DRAW.
If you cannot sketch the component, its boundary, and its data flow, you do not understand it yet.
```

## 1. The reading order

```
1. COMPONENTS   — what are the parts, and what is each responsible for?
2. BOUNDARIES   — where does trust, ownership, or a network hop change?
3. DATA FLOW    — what data is created/read/mutated, and who owns each fact?
4. CONTROL FLOW — what triggers what, in what order, and what can fail?
5. INVARIANTS   — what must always be true, regardless of path?
```

Do them in order. Control flow read before data flow produces confident, wrong mental models.

## 2. The component map

- **A component is a thing with one responsibility and a name you can defend.** — If you cannot say its responsibility in one sentence without "and", it is two components.
- **Draw responsibilities, not files.** — The map is "what each part is for", not "how the folders are arranged"; folder layout is an [Architecture](../../03-architecture/README.md) concern.

| Column | Fill with |
|--------|-----------|
| Component | The name used in the codebase / diagrams |
| Responsibility | One sentence, no "and" |
| Owns (writes) | The facts it is the source of truth for |
| Reads | The facts it consumes but does not own |
| Approach | The named [design approach](./system-design-approaches.md) |

## 3. Boundaries — where the rules change

A boundary is any line across which **trust, ownership, or transport** changes. Find them explicitly:

| Boundary kind | Question that reveals it |
|---------------|--------------------------|
| Trust boundary | Where does untrusted input become trusted? (validation must sit exactly here) |
| Ownership boundary | Where does the source of truth for a fact hand off to a projection? |
| Transport boundary | Where does an in-process call become a network/queue hop? (new failure modes appear) |
| Vendor/external boundary | Where does your canonical model meet a third party's shape? |

- **Every boundary is a failure surface.** — Name the boundary, then name what happens when the thing on the far side is slow, absent, or lying.

## 4. Data flow — follow the facts

```
FACT  ──created by──►  [owner]  ──projected to──►  [reader(s)]
                          │
                          └── source of truth: exactly one owner, always
```

- **Trace each fact to a single owner.** — Two owners for one fact is the root of most consistency bugs; find it now, on paper, not in production.
- **Distinguish truth from projection.** — A projection can be rebuilt from truth; if it cannot, it is truth in disguise and must be owned as such.

## 5. Control flow — follow the triggers

- **List triggers, not steps.** — What starts this? (a request, an event, a schedule, a retry). Each trigger is a separate entry path with its own guarantees.
- **For every external/infra call, name the failure mode before the happy path.** — Timeout, absent, duplicate, out-of-order, partial; a design that only draws the happy path is unvalidatable.
- **Mark the idempotency points.** — Anywhere a trigger can fire twice (retries, at-least-once queues), state what "twice" does.

## 6. Invariants — what must always hold

- **Write the invariants down as testable sentences.** — "A payment is never settled twice"; "a case has exactly one open attempt"; these become requirement traces and gate checks, not vibes.
- **Locate each invariant's guardian.** — Which component enforces it? An invariant with no guardian is a wish.

## 7. When the map contradicts the docs

Trust the **running system over its documentation**. If the code says one thing and a doc says another, the doc is stale — record the correction in the [inventory](./patterns-and-components-inventory.md) and flag it; do not design against the stale doc.

## Related

- [System design approaches](./system-design-approaches.md) · [Focus guide](./focus-guide.md) · [Patterns & components inventory](./patterns-and-components-inventory.md)
