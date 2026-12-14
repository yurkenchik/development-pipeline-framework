> **Status:** guide — Milestone 1 (Requirements Compliance).
> **Last updated at:** 2026-09-08 · **Read** [`../README.md`](../README.md) first.

# Business vs. Technical: The One-Classification Rule

Every requirement wears **exactly one** label: **business** or **technical**. Not both. Not neither. A requirement that resists the label is not a requirement yet — it is two requirements wearing one sentence.

```
IRON LAW
Every requirement has one classification and one identification code.
A requirement that is "both" is two requirements. Split it, then classify each.
```

---

## 0. Why the split exists

- **Business requirements answer "why / what value"** — they are owned by the outcome, testable against the world, and survive a rewrite of the system.
- **Technical requirements answer "how / with what property"** — they are owned by the system, testable against the code, and can change when the implementation changes.

Mixing them hides risk. A "business" requirement smuggling a technical constraint locks the architecture prematurely; a "technical" requirement smuggling business intent ships the wrong thing efficiently. **The label is a promise about who owns the truth of the requirement** — the market, or the machine.

---

## 1. The classification decision

Ask the litmus questions in order. The **first** that answers decides the label.

| # | Litmus question | If yes |
|---|-----------------|--------|
| 1 | Would this still be true if we rebuilt the system in a different language/stack? | **Business** |
| 2 | Can a non-engineer stakeholder confirm it is satisfied by observing the product? | **Business** |
| 3 | Does it describe a value, a policy, an actor's goal, or a regulatory duty? | **Business** |
| 4 | Does it constrain a system property (latency, idempotency, layering, data shape)? | **Technical** |
| 5 | Is it only verifiable by reading code, logs, or infra? | **Technical** |
| 6 | Does it exist only to make a business requirement safely achievable? | **Technical** |

If two litmus answers pull opposite ways, the sentence is **compound** — see §3.

---

## 2. Identification codes

- **Business:** `{FEATURE}-BR-NN` — e.g. `PAY-BR-01`.
- **Technical / functional:** `{FEATURE}-FR-NN` — e.g. `PAY-FR-07`.
- `{FEATURE}` is a short, declared, uppercase code for the piece of work. Declare it once at the top of the requirements document.
- **NN** is zero-padded and **never reused** — retire an ID, never recycle it.

Each requirement block carries five fields:

```
### PAY-BR-01: Customers can pay with a saved card
A returning customer completes checkout using a card stored on their profile,
without re-entering card details.
- **Acceptance:** saved card is offered; a one-click charge succeeds and issues a receipt.
- **Tests:** PAY-BR-01-E2E-TST-01 (happy path), PAY-BR-01-E2E-TST-02 (expired card rejected)
- **Linked to:** PAY-DEC-03 (tokenization vendor), PAY-DEC-05 (receipt channel)
```

---

## 3. The compound-requirement anti-pattern

A requirement that is secretly two is the most common defect at this milestone.

| Compound (wrong) | Split into |
|------------------|-----------|
| "Users can reset their password **within 2 seconds**." | `AUTH-BR-04` users can reset their password · `AUTH-FR-11` reset completes in <2s p95 |
| "Store the invoice **encrypted in DynamoDB**." | `INV-BR-02` invoices are retained and retrievable · `INV-FR-08` invoices at rest are encrypted · (the store choice is a **decision**, `INV-DEC-NN`, not a requirement) |
| "The API must be **fast and correct**." | not a requirement at all — two adjectives; extract the measurable business goal and the measurable system property, ID each |

**How to spot one — the tells:**
- The word **"and"** joining a value to a property.
- A number or technology name buried inside a value statement.
- A stakeholder and an engineer both nodding at the *same sentence* for *different reasons*.

**The fix:** split until each fragment answers exactly one litmus question, then classify and ID each fragment. A store/vendor/mechanism choice is neither BR nor FR — it is a **decision** (`{FEATURE}-DEC-NN`) that a requirement links to.

---

## 4. Worked example

Raw ask: *"Merchants need a dashboard showing today's revenue, refreshed live, that only they can see."*

| Fragment | Label | ID |
|----------|-------|-----|
| A merchant can see their revenue for the current day | Business | `DASH-BR-01` |
| A merchant sees **only their own** data | Business (policy) | `DASH-BR-02` |
| The revenue figure reflects events no older than 5s | Technical | `DASH-FR-03` |
| Tenant isolation is enforced on every read | Technical | `DASH-FR-04` |
| "Dashboard" as the delivery surface | Decision | `DASH-DEC-01` |

Five clean, single-owner requirements + one decision, out of one fuzzy sentence. Each is now independently testable and traceable.

---

## 5. Checklist

- [ ] Every requirement has exactly one label (business **or** technical).
- [ ] No requirement contains "and" joining a value to a property.
- [ ] No technology/number is smuggled into a business requirement (moved to FR or DEC).
- [ ] Every requirement has a zero-padded, never-reused `{FEATURE}-BR|FR-NN` code.
- [ ] Every requirement links its mechanism choices to a `{FEATURE}-DEC-NN`.

Next: sharpen each requirement with [`sharp-questions.md`](./sharp-questions.md).
