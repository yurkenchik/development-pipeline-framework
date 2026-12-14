> **Status:** guide — Milestone 1 (Requirements Compliance).
> **Last updated at:** 2026-09-08 · **Follows** [`negotiation-with-ai.md`](./negotiation-with-ai.md).

# Re-Validation Rounds

A requirement negotiated once is a requirement validated once. Real business value survives **at least two** independent re-validation rounds, each with a different lens. A requirement that only survives the round that created it is untested.

```
IRON LAW
No requirement enters design with fewer than two passed re-validation rounds.
Each round asks a different question; passing one is not passing the other.
```

---

## 0. Why two rounds, and why different lenses

One pass validates that the requirement is **internally coherent** — it makes sense on its own terms. That is not enough. A coherent requirement can still be **valueless** (nobody needs it) or **unbuildable within constraints** (it can't be delivered at the bar). The rounds separate these questions so a requirement can't pass by being merely well-written.

| Round | Lens | Kills | 
|-------|------|-------|
| 1 | **Value** | Requirements nobody will pay for / act on |
| 2 | **Feasibility & completeness** | Requirements that can't be delivered to the production-ready bar |
| 3+ (as needed) | **Adversarial / regression** | Requirements that break something already true |

---

## 1. Round 1 — Value

**Entry:** requirement has an ID, a classification, and passed negotiation.
**Question:** *If we deliver exactly this and nothing more, does a real actor get real value, and can we tell?*

Checks:
- The requirement maps to a **stated business outcome** (see [`outcome-prediction.md`](./outcome-prediction.md)).
- A named actor **changes behaviour** because of it.
- Removing it would be **noticed**. (If nobody would notice, it is scope, not a requirement.)
- It is not solving a problem the actor doesn't have ("just in case").

**Exit:** each requirement carries a one-line predicted outcome and a named beneficiary. Requirements that fail are cut or merged.

## 2. Round 2 — Feasibility & completeness

**Entry:** requirement passed Round 1.
**Question:** *Can we build this to the [production-ready gate](./production-ready-gate.md) within our real constraints, and is it whole?*

Checks:
- Every sharp-questions dimension is **answered or consciously N/A** — no silent gaps.
- The requirement has **testable acceptance** and at least one **test ID** reserved.
- Known **bottlenecks / dependencies** are logged (`{FEATURE}-BTL-NN`).
- No hidden compound requirement re-emerged during negotiation.
- The cost/effort is understood well enough to not be a surprise.

**Exit:** each requirement has Acceptance + reserved Tests + linked decisions, and no unaddressed gap that would drop it below the 95% bar.

## 3. Round 3+ — Adversarial / regression (as needed)

Run when the feature touches existing revenue/data/compliance flows.

**Question:** *What that is currently true does this make false?*

Checks:
- Intersect the change with existing behaviour — what could regress?
- Re-run the highest-risk failure modes against the refined requirement.
- Confirm one-way doors are still acceptable after refinement.

---

## 4. The round ledger

Track re-validation explicitly so "validated" is a fact, not a feeling.

| Requirement | R1 Value | R2 Feasibility | R3 Adversarial | State |
|-------------|:--------:|:--------------:|:--------------:|-------|
| `PAY-BR-01` | ✅ | ✅ | ✅ | Ready |
| `PAY-FR-07` | ✅ | ⏳ | — | In R2 |
| `PAY-BR-09` | ❌ | — | — | Cut (no beneficiary) |

Legend: ✅ passed · ⏳ in progress · ❌ failed · — not yet / N/A.

---

## 5. Gate

- [ ] Every surviving requirement shows **≥2 passed rounds** (Value + Feasibility minimum).
- [ ] Every failed requirement is cut or merged, with a note why.
- [ ] Requirements touching existing flows passed Round 3.
- [ ] The ledger is complete — no requirement in an unknown state.

Next: attach measurable outcomes with [`outcome-prediction.md`](./outcome-prediction.md), then hold the [`production-ready-gate.md`](./production-ready-gate.md).
