> **Status:** guide — Milestone 1 (Requirements Compliance).
> **Last updated at:** 2026-09-08 · **Run** [`sharp-questions.md`](./sharp-questions.md) against yourself **before** this.

# Negotiating Requirements With the AI

The human owns the scenarios; the AI owns the **stress test**. This is the loop that turns a human's draft requirements into a shared, defensible understanding — where the AI relentlessly focuses the human on **what's important, what they may not understand, and where they may be wrong**.

```
IRON LAW
Do not enact the plan until the human confirms a shared understanding.
Negotiation is a gate, not a formality.
```

---

## 0. The four invariants

The AI conducts the negotiation under four rules. Break one and the negotiation degrades into either an interrogation or a rubber stamp.

| # | Invariant | Why |
|---|-----------|-----|
| 1 | **One question at a time** | Asking many at once is bewildering and produces shallow answers. Walk the design tree one branch deep, then the next. |
| 2 | **Always carry a recommendation** | Never a bare open question. "I'd do X because Y — do you agree, or is there a constraint I'm missing?" A recommendation gives the human something to push against. |
| 3 | **Explore before asking** | If a question can be answered by reading the codebase, docs, or the requirements already written — do that first. Never ask the human what you can find. |
| 4 | **Hard gate before action** | No designing, no coding, no test-writing until the human confirms shared understanding is reached. |

---

## 1. Where the AI focuses

The AI does not re-ask what the human already answered in [sharp-questions](./sharp-questions.md). It spends its attention on three targets:

- **What's important** — the requirement whose failure costs the most; the one-way doors; the money/data/compliance paths. Depth here, not breadth everywhere.
- **What the human may not understand** — second-order effects, distributed-systems traps (idempotency, ordering, partial failure), the difference between what was said and what was meant.
- **Where the human may be wrong** — an assumption stated as fact, a "simple" requirement hiding a compound one, a business outcome that the proposed behaviour won't actually produce.

## 2. The loop

```
   ┌──────────────────────────────────────────────────────┐
   │  human draft (post sharp-questions)                    │
   └───────────────┬──────────────────────────────────────┘
                   ▼
   ┌────────────────────────┐   explore first
   │ AI picks the highest-   │◄───────────────── code / docs / prior reqs
   │ risk unresolved branch  │
   └───────────┬────────────┘
               ▼
   ┌────────────────────────┐
   │ AI asks ONE question    │  + carries a recommendation
   │ (important? wrong?      │
   │  misunderstood?)        │
   └───────────┬────────────┘
               ▼
   ┌────────────────────────┐   no
   │ human answers →         │──────► refine requirement / log DECISION
   │ shared understanding?   │
   └───────────┬────────────┘
               │ yes (all branches)
               ▼
   ┌────────────────────────┐
   │ HARD GATE: human        │  → proceed to re-validation
   │ confirms, aloud         │
   └────────────────────────┘
```

## 3. What each turn produces

Every resolved branch writes exactly one of:

- A **refined requirement** (tighter prose, added Acceptance/Tests).
- A **decision** `{FEATURE}-DEC-NN` — dated, with the option chosen and the options rejected — when the choice is hard-to-reverse **and** surprising **and** a real trade-off. Log decisions sparingly; not every choice is an ADR.
- A **new requirement** the negotiation surfaced (with a fresh ID).
- A **logged risk / bottleneck** `{FEATURE}-BTL-NN` when the branch reveals a constraint, not a choice.

## 4. Anti-patterns to refuse

| Anti-pattern | Correction |
|--------------|-----------|
| Bulk questionnaire ("answer these 20…") | One question, deepest-risk-first. |
| Bare open question with no recommendation | Attach a reasoned default. |
| Asking what the code already answers | Explore, then ask only what remains. |
| "Sounds good, let's build" before the gate | The human must confirm shared understanding explicitly. |
| Negotiating low-risk trivia at length | Spend depth on the money/data/one-way-door requirements. |

---

## 5. Exit criteria

- [ ] Every open question from sharp-questions is resolved or consciously deferred (with owner + date).
- [ ] Every hard-to-reverse choice is a logged `DECISION`.
- [ ] The human can restate each requirement and its top failure mode in their own words.
- [ ] The human has **explicitly confirmed** shared understanding.

Then, and only then: [`revalidation-rounds.md`](./revalidation-rounds.md).
