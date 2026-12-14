> **Status:** guide — the protocol the framework runs against a human design.
> **Last updated at:** 2026-09-08 · **Milestone 2 · System Design.**

# Validation & Correction

This milestone is **mostly the human's**: you design, the framework **validates and corrects**. This guide is the protocol the framework applies — what it checks, how it challenges, and how it corrects — against the project's **known patterns and components** (from the [inventory](./patterns-and-components-inventory.md)).

```
Iron Law
THE FRAMEWORK CORRECTS AGAINST THE PROJECT'S KNOWN PATTERNS — NOT AGAINST ITS OWN PREFERENCE.
A correction that cannot cite a pattern, a component, or a defect is an opinion, and opinions do not gate.
```

## 1. Preconditions

Validation cannot start until:

```
[ ] Every component has a named design approach            (system-design-approaches.md)
[ ] The component map, boundaries, data & control flow are drawn (how-to-understand-the-system.md)
[ ] Every invariant has a named guardian
[ ] The project's known patterns & components are loaded    (patterns-and-components-inventory.md)
```

Missing any → the framework returns **NOT-READY** with the gap named; it does not guess.

## 2. The validation passes

The framework runs these passes, each producing a verdict, not a vibe:

| Pass | Question | Fails when |
|------|----------|-----------|
| **Approach conformance** | Does each component obey its named approach's obligations? | An event-driven core with no single source of truth; a "thin" component hiding invariants |
| **Pattern fit** | Does the design reuse the project's existing patterns, or reinvent them? | A new bespoke mechanism where a known project pattern already exists |
| **Component fit** | Does it slot into existing components, or duplicate/overload one? | Two components now own the same fact; one component grows a second responsibility |
| **Boundary integrity** | Is trust/ownership/transport handled at each boundary? | Validation not at the trust boundary; a network hop with no failure story |
| **Invariant safety** | Is every invariant guarded on every path? | An invariant enforceable only on the happy path |
| **Blast radius** | Can this reach a hot path? Is that intended and safe? | A change that can touch a revenue/correctness flow without saying how it stays safe |

## 3. The verdict vocabulary

Fixed, so a verdict means the same thing every run. These are the **design-level** verdicts of the validation passes; the gate itself reports the framework verdicts ([`ENFORCEMENT-LAYERS.md` §5](../../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run)) — SOUND → `GatePassed`, SOUND-WITH-CONDITIONS → open `NeedsConsideration` until closed, UNSOUND → `GateFailed`, NOT-READY → `GateFailed` on SD-01 ([constraints](../CONSTRAINTS.md)):

| Verdict | Meaning | Effect on the gate |
|---------|---------|--------------------|
| **SOUND** | Passes all passes | Gate green |
| **SOUND-WITH-CONDITIONS** | Passes if listed corrections are applied | Gate green after conditions closed |
| **UNSOUND** | A pass failed on an irreversible/hot region | Gate red — STOP |
| **NOT-READY** | A precondition is missing | Return to author; not a failure, a gap |

## 4. How the framework corrects

A correction is a **proposal with a citation**, delivered one at a time (never a bulk dump):

```
CORRECTION  <id>
  Finding:   what is wrong, in one sentence
  Cites:     the pattern / component / invariant / defect it violates
  Proposal:  the recommended change (always a recommendation, never a bare "fix this")
  Cost:      what applying it costs (migration? contract change? none?)
  Verdict-if-ignored: SOUND-WITH-CONDITIONS | UNSOUND
```

- **Always carry a recommendation.** — The framework never hands back an open question without its own proposed answer for the human to accept or override.
- **Explore before challenging.** — If a question is answerable from the codebase or the inventory, the framework answers it itself rather than asking the human.
- **The human may override with a reason.** — Trust order is: the human's current decision > the running system > stale docs. An override is recorded in the run [decision log](../../07-orchestrator/run-state/_milestone-state.template.md), with its reason, and it stands.

## 5. Corrections that touch architecture

If a correction changes layering, ports, or the rich-model boundary, it is **carried forward** to [Architecture](../../03-architecture/README.md) — the two milestones share the same DDD standard, so a design correction here becomes an architecture obligation there. A design that conflicts with the DDD layering rules cannot pass this gate.

## 6. The gate

```
System design is SOUND (or SOUND-WITH-CONDITIONS with all conditions closed),
internally consistent with the project's known patterns and components,
and every correction is either applied or explicitly overridden with a reason.
```

## Related

- [System design approaches](./system-design-approaches.md) · [How to understand the system](./how-to-understand-the-system.md) · [Patterns & components inventory](./patterns-and-components-inventory.md)
