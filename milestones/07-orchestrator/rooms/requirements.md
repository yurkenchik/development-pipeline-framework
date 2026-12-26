> **Status:** room brief · **Milestone 1.** Spec: [`../ROOMS.md`](../ROOMS.md).
> **Last updated at:** 2026-12-26

# Requirements room

**Purpose.** Settle *what* the product must do and *why*, before anything is designed: who the actors are, what scenarios they go through, which business rules hold, and what each requirement must prove.

**Enter with.** `ValidationRun::RunStart` passed. A feature code and a capability workspace in the docs home.

## Writes / Refused

| Writes | Refused |
|--------|---------|
| `BUSINESS_ANALYSIS.md`, `REQUIREMENTS.md`, `CONTEXT.md` · `DECISIONS.md` rows · `BLOCKERS.md` · evidence `requirements-compliance/` (e.g. `open-questions.md`) | test, production, other paths · `core-design`, `happy-path`, `ARCHITECTURE` |

## Human-only steps

- Sharp questions answered **first**, before the AI proposes requirements.
- `narration.md`: the human narrates the happy path and the top failure paths **unaided**.
- At least two re-validation rounds of every requirement, after its last edit. An edit resets them (RC-09).

## How to work

[business-vs-technical](../../01-requirements-compliance/guides/business-vs-technical.md) · [sharp-questions](../../01-requirements-compliance/guides/sharp-questions.md) · [negotiation-with-ai](../../01-requirements-compliance/guides/negotiation-with-ai.md) · [revalidation-rounds](../../01-requirements-compliance/guides/revalidation-rounds.md) · [outcome-prediction](../../01-requirements-compliance/guides/outcome-prediction.md) · [production-ready-gate](../../01-requirements-compliance/guides/production-ready-gate.md)

The AI's job here is to surface risk, misunderstanding and blind spots. It does not author the scenarios.

## Belongs here / Belongs elsewhere

| Belongs here | Belongs elsewhere → park |
|--------------|--------------------------|
| "An editor must approve an article before it is published." | "Approval can be a state machine on the Article aggregate." → Design / Architecture |
| "A reader sees only categories they subscribed to." | "We'll cache the feed in Redis." → Design |
| "Publishing must take under 2 s at p95." | "Use Spring events for notifications." → Architecture |
| "What happens if the payment for a subscription fails?" | "Write a test for the failed payment." → Testing |

Reading the codebase or a database's capabilities to write a sharp technical requirement is **not** drift (FW-DEC-03).

## Exit

`ValidationRun::RequirementsCompliance` ([`RC-*`](../../01-requirements-compliance/CONSTRAINTS.md)), then the documentation pass.
