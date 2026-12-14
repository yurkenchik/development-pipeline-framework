> **Status:** {{draft | agreed | as-built}} · **Created:** {{YYYY-MM-DD}} · **Last updated at:** {{YYYY-MM-DD}} · **Last updated by:** {{name}}
> **Feature:** {{FEATURE}} · **Fragment:** happy-path.

# {{Feature Name}} — Happy Path

> The end-to-end success scenarios, numbered. Each is a concrete walk-through — an actor, a trigger, the flow, the observable outcome. These become the E2E test skeletons ([testing](../../milestones/05-testing/README.md)).

## Scenario 1 — {{short name}}

- **Actor:** {{who}}
- **Trigger:** {{request / event / schedule}}
- **Flow:**
  ```
  {{step 1}} ──► {{step 2}} ──► {{step 3}} ──► {{observable outcome}}
  ```
- **Outcome:** {{what is now true; which facts changed; which owner recorded them}}.
- **Requirement(s):** {{FEATURE}}-BR-01, {{FEATURE}}-FR-03
- **Covered by:** {{FEATURE}}-BR-01-E2E-TST-01

## Scenario 2 — {{…}}

- {{…}}

> **How to use:** one `## Scenario N` per success flow; keep them concrete (real actors, real triggers). Failure/edge flows belong in `BLOCKERS.md` and the requirement's Acceptance, not here.
