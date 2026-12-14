> **Status:** guide — Milestone 1 (Requirements Compliance).
> **Last updated at:** 2026-09-08 · **Read** [`business-vs-technical.md`](./business-vs-technical.md) first.

# Sharp Questions: Interrogate Yourself Before You Ask the AI

The human must arrive with the scenarios, not discover them in conversation. This is the catalogue you run **against yourself** for every requirement — before [negotiating with the AI](./negotiation-with-ai.md). The AI's job is to find what you missed; your job is to leave it as little as possible.

```
IRON LAW
If you cannot answer a sharp question, that gap IS the requirement's risk.
Write the gap down as an open question — never paper over it.
```

---

## 0. How to use this catalogue

For each requirement, walk **every dimension** below. For each question, write one of: an **answer**, an **explicit "N/A because…"**, or an **open question** carried into negotiation. A requirement with unanswered sharp questions is **not ready to design against**.

Output of this step per requirement:

| Field | Content |
|-------|---------|
| Answered | The decisions you can defend |
| N/A | Dimensions that genuinely don't apply, with the reason |
| Open | Questions you could not resolve — the AI focuses here |

---

## 1. Scope — where does this start and stop?

- What is the **smallest** version that still delivers the value?
- What is explicitly **out of scope**, and who agreed?
- What happens the moment **before** this requirement's flow begins, and the moment **after** it ends?
- Which existing behaviour must **not** change because of this?
- Is this one requirement, or is it [secretly two](./business-vs-technical.md#3-the-compound-requirement-anti-pattern)?

## 2. Actors — who, and with what right?

- Every actor who can trigger this — human, system, scheduler, external caller?
- What is each actor **allowed** to see and do? What must they be **forbidden**?
- What does an **unauthenticated** or **wrong-tenant** actor experience — and does the answer leak information?
- Who is **accountable** when it goes wrong?

## 3. Data — what is true, and for how long?

- What data is read, written, or emitted? What is the **source of truth**?
- What is the **shape** and the **invariants** (required fields, ranges, uniqueness)?
- **Retention:** how long is it kept, and what forces its deletion (legal, GDPR, cost)?
- **Provenance:** can you prove where each value came from later?
- What is the state **before first write** (empty, defaulted, absent) and does the flow handle it?

## 4. Edge cases — what breaks the happy path?

- Empty / zero / one / many / **too many**?
- Duplicate submission — is the operation **idempotent**?
- Concurrent actors racing the same resource?
- Out-of-order events? Late events? Replayed events?
- The **boundary values** on every number, date, and limit.

## 5. Failure modes — what happens when a dependency fails?

- For **every** external/infra call: what can go wrong, and what is the designed response?
- Is the operation **retryable**? **Safe to retry** (no double effect)?
- What is the state after a **partial** failure — is it recoverable, or corrupt?
- Does the failure **fail loud** (surfaced) or **fail silent** (swallowed)? Silent is a defect.
- What is the **fallback** when the primary path is unavailable?

## 6. Non-functional properties — what quality bar?

- **Latency / throughput** targets, and at what percentile?
- **Consistency** expectation — strong, eventual, read-your-writes?
- **Volume** now and at 10×? What falls over first?
- **Observability:** how do you know it's working in production without asking a user?
- **Security & compliance** duties this requirement inherits.

## 7. Reversibility — how expensive is being wrong?

- Is this decision **one-way or two-way**? (One-way doors deserve far more scrutiny.)
- If we ship it and it's wrong, what is the **cost to undo** — data migration, client breakage, reputation?
- Is there a **cheaper experiment** that de-risks the one-way door before we walk through it?
- What would make us **remove** this feature later, and can we?

---

## 8. The self-interrogation gate

You may proceed to negotiate with the AI only when, for every requirement:

- [ ] Every dimension above has an answer, an N/A-with-reason, or a logged open question.
- [ ] You can **narrate the happy path and the top three failure paths aloud**, unaided.
- [ ] The one-way doors are flagged.
- [ ] The open questions are written where the AI can attack them.

Next: [`negotiation-with-ai.md`](./negotiation-with-ai.md).
