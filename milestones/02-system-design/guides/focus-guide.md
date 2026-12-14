> **Status:** guide — where to spend design attention, and in what order.
> **Last updated at:** 2026-09-08 · **Milestone 2 · System Design.**

# Focus Guide

Design attention is finite. Spent evenly, it is spent badly. This guide says **what to validate first** — the highest-leverage regions — and what to defer. It is the priority function the framework applies when it reviews your design.

```
Iron Law
VALIDATE WHERE A MISTAKE IS EXPENSIVE OR IRREVERSIBLE, FIRST.
Cosmetic regions can be fixed after ship; a wrong boundary or a lost fact cannot.
```

## 1. The focus order

```
1. IRREVERSIBLE decisions      (data model, ownership, public contracts)
2. FAILURE surfaces            (every external/infra boundary)
3. INVARIANTS + their guardians
4. HOT paths                   (money, revenue, correctness-critical flows)
5. REVERSIBLE decisions        (internal naming, folder shape, cosmetics)
```

Work top-down. Do not polish level 5 while level 1 is unresolved.

## 2. Irreversible first

- **A decision is irreversible if undoing it costs a migration, a client-visible break, or lost history.** — Data models, ownership of a fact, and any published/contractual surface are irreversible; get them right on paper.
- **Prefer additive, contract-preserving designs.** — Expand → migrate → contract beats a hard cutover; if a change can be additive, it should be.

## 3. Failure surfaces before happy paths

- **Every boundary from [how-to-understand-the-system §3](./how-to-understand-the-system.md) gets a failure story before its success story.** — Slow, absent, duplicate, out-of-order, partial; unhandled, each is an incident.
- **Design the failure to be impossible or absorbed, not just logged.** — Idempotency keys, at-least-once handling, and terminal-state guards remove whole classes of failure by construction.

## 4. Invariants and hot paths

| Focus | Ask |
|-------|-----|
| Invariants | Which must always hold? Who guards each? What breaks if it is violated once? |
| Hot paths | Which flows carry money / revenue / legal weight? Those get the most scrutiny and the tightest tests. |

- **The hot path defines the blast radius.** — A change that can touch a hot path is validated as if it will; "it probably won't reach that flow" is an assumption, and assumptions are not validation.

## 5. What to deliberately defer

- **Internal naming, folder arrangement, and cosmetic structure are level 5** — decide them in [Architecture](../../03-architecture/README.md), not here; deciding them now steals attention from the irreversible.
- **Deferral is explicit.** — Record deferred items in the run [state](../../07-orchestrator/run-state/_milestone-state.template.md) as parked, so "deferred" never quietly becomes "forgotten".

## 6. The focus checklist

```
[ ] Every irreversible decision named and settled on paper
[ ] Every boundary has a failure story, not just a happy path
[ ] Every invariant has a named guardian
[ ] Hot paths identified; blast radius stated
[ ] Reversible/cosmetic items explicitly deferred to Architecture
```

## Related

- [How to understand the system](./how-to-understand-the-system.md) · [Validation & correction](./validation-and-correction.md)
