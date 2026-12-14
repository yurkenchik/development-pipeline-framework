> **Status:** guide — Milestone 1 (Requirements Compliance).
> **Last updated at:** 2026-09-08 · **Feeds** Round 1 of [`revalidation-rounds.md`](./revalidation-rounds.md).

# Predicting Concrete Business Outcomes

A business requirement without a predicted outcome is a wish. Every business requirement states, **before build**, the measurable change it will produce — so that after ship you can say plainly whether it worked.

```
IRON LAW
Every business requirement carries one predicted outcome that is measurable,
attributable, and time-bound. "It will improve UX" is not an outcome.
```

---

## 0. What a real outcome looks like

A predicted outcome has four parts. Miss one and it is not measurable.

| Part | Question | Bad | Good |
|------|----------|-----|------|
| **Metric** | What number moves? | "engagement" | "checkout completion rate" |
| **Direction & size** | By how much? | "increases" | "+8 percentage points (72% → 80%)" |
| **Baseline** | From what? | (none) | "current 72% over trailing 30 days" |
| **Window & attribution** | By when, and how do we know it was us? | "eventually" | "within 30 days of GA, measured on the saved-card cohort vs. control" |

Written as one line:

> **`PAY-BR-01` predicted outcome:** saved-card checkout raises completion for returning customers from **72% → 80%** (+8pp) within **30 days of GA**, measured as saved-card-cohort completion vs. a hold-out control.

---

## 1. The prediction template

```
Requirement: {FEATURE}-BR-NN
Beneficiary:  <named actor who gains>
Metric:       <the one number that proves value>
Baseline:     <current value + how/when measured>
Target:       <direction + magnitude>
Window:       <time to expect the change>
Attribution:  <how we isolate this change's effect>
Instrument:   <where the metric is already/soon observable>
Falsifier:    <what result would mean this requirement FAILED>
```

The **falsifier** is the honesty check: if you cannot state a result that would prove the requirement did *not* deliver, the outcome is unfalsifiable and therefore not a prediction.

## 2. Technical requirements predict too — differently

Technical (`FR`) requirements don't move a market metric; they predict a **system property with a threshold**.

| Business (`BR`) predicts | Technical (`FR`) predicts |
|--------------------------|---------------------------|
| A market/behaviour metric | A system property + threshold |
| "completion +8pp in 30d" | "p95 read latency < 150ms at 10× current volume" |
| Falsifier = metric didn't move | Falsifier = threshold breached under load test |

Both are measurable; both have a falsifier; both get instrumented **before** they're claimed done.

## 3. Instrumentation is part of the requirement

If the metric isn't observable, the outcome can't be validated — so **the instrument is in scope**. During this milestone, confirm for each outcome:

- The metric is **already emitted**, or emitting it is an explicit FR of this work.
- The **baseline** is captured *before* ship (you cannot measure a delta with no "before").
- The dashboard/query that will read it is identified.

## 4. Common failures

| Failure | Fix |
|---------|-----|
| Vanity metric (moves but doesn't mean value) | Tie to a metric a stakeholder would spend money to move. |
| No baseline | Capture it before ship, or the delta is unknowable. |
| No attribution | Add a control/cohort or a pre/post window; otherwise you can't claim causation. |
| No falsifier | State the result that means failure; if you can't, it's not a prediction. |
| Metric not instrumented | Add the emission as an FR — it's in scope. |

---

## 5. Gate

- [ ] Every business requirement has a four-part predicted outcome with a falsifier.
- [ ] Every technical requirement has a property + threshold + falsifier.
- [ ] Every outcome's metric is instrumented (or instrumenting it is an FR of this work).
- [ ] Baselines are captured before ship.

These outcomes are the evidence the [`production-ready-gate.md`](./production-ready-gate.md) checks against.
