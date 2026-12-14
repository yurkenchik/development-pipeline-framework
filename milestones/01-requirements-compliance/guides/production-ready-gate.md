> **Status:** guide — Milestone 1 (Requirements Compliance). The milestone's exit gate.
> **Last updated at:** 2026-09-08 · Enforced by `06-pipeline-rules/rules/requirements.md`.

# The Production-Ready Gate (the 95% rule)

> **A feature is production-ready only when it is covered at 95%+ and carries no unaddressed technical debt. Below that bar, it is not production-ready — full stop.**

This is the framework's prime directive made operational. This page defines exactly what "95%" and "covered" mean, so the gate is checkable and not a vibe.

```
IRON LAW
Coverage means TRACEABLE COMPLETENESS — every requirement owns a test and an
implementation, and every test/implementation traces back to a requirement.
It does NOT mean a raw line-coverage percentage.
```

---

## 0. What "coverage" is — and is not

| Coverage IS | Coverage is NOT |
|-------------|-----------------|
| Every requirement has ≥1 owning test | A line-coverage % from a tool |
| Every requirement has an owning implementation slot | "The suite is green" |
| Every test traces to a requirement (no orphan tests) | "We tested a lot" |
| Every failure mode from sharp-questions has a designed response | Happy path only |
| Every one-way door is consciously accepted | Silent gaps deferred "for later" |

Line coverage is a **weak proxy** — it tells you which lines executed, not whether the *requirements* are satisfied. Traceable completeness is measured on the **requirement**, not the line.

---

## 1. The 95% computation

Score the feature across the four completeness axes. The gate is **≥95% on every axis** — not an average. A single axis at 80% fails the gate even if the others are 100%.

| Axis | Numerator | Denominator | Bar |
|------|-----------|-------------|-----|
| **Requirement→Test** | requirements with ≥1 owning, passing test | total requirements | ≥95% |
| **Requirement→Impl** | requirements with an implementation traced by ID | total requirements | ≥95% |
| **Test→Requirement** | tests annotated with a requirement ID | total tests | ≥95% (orphans investigated) |
| **Failure-mode coverage** | designed responses for enumerated failure modes | enumerated failure modes | ≥95% |

The **remaining ≤5%** is not a free pass — it is a **named, logged, dated exception** with an owner, not silence. An unnamed gap is a failure regardless of the percentage.

## 2. "No unaddressed technical debt"

Technical debt is allowed to *exist*; it is not allowed to be *unaddressed*. Every known debt is:

- **Logged** with an ID (`{FEATURE}-BTL-NN` or a debt register row).
- **Classified** — Blocking / Should-fix / Hardening.
- **Owned** — a person and a date, or an explicit "accepted, won't fix" decision.

```
Blocking debt open  → gate is RED. Ship is blocked.
Should-fix logged+owned, Hardening logged → gate can be GREEN.
Any debt that is UNADDRESSED (untracked) → gate is RED by definition.
```

## 3. The gate checklist

- [ ] All four completeness axes ≥95%.
- [ ] The ≤5% shortfall on each axis is enumerated as named, owned, dated exceptions.
- [ ] Every known technical debt is logged, classified, and owned.
- [ ] No **Blocking** debt is open.
- [ ] Every requirement passed ≥2 [re-validation rounds](./revalidation-rounds.md).
- [ ] Every business requirement has a measurable [predicted outcome](./outcome-prediction.md) with an instrument.
- [ ] The human can narrate the feature's happy path and top failure modes unaided.

## 4. Verdicts

| Verdict | Meaning |
|---------|---------|
| **PRODUCTION-READY** | Every checklist item passes. Advance. |
| **READY-WITH-EXCEPTIONS** | ≥95% everywhere; shortfall + Should-fix/Hardening debt named and owned. Advance with the exception ledger attached. |
| **NOT-READY** | Any axis <95%, or any Blocking debt open, or any unaddressed (untracked) gap. Stop. |

"NOT-READY" is a valid and common verdict early. The gate exists to make "we'll fix it later" impossible to say silently.
