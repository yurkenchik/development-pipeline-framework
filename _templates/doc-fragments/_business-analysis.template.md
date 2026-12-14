> **Status:** {{draft | agreed}} · **Feature:** {{FEAT}} · **Fragment:** BUSINESS_ANALYSIS.
> **Created:** {{YYYY-MM-DD}} · **Last updated at:** {{YYYY-MM-DD}} · **Last updated by:** {{name}}

# {{Capability Name}} — Business Analysis

> Who uses the capability, what they do with it, and the rules it must obey (DOC-010). Produced in [Milestone 1](../../milestones/01-requirements-compliance/README.md) — it feeds `REQUIREMENTS.md` (each use case becomes one or more `{{FEAT}}-BR-NN`) and the use-case model. Every claim carries a provenance mark.

## 1. Actors

| Actor | Kind (human / system / scheduler) | Goal | Rights |
|-------|-----------------------------------|------|--------|
| {{Reader}} | human | {{what they want}} | {{what they may do}} |

## 2. Use cases

| ID | Use case | Primary actor | Trigger | Outcome | Requirement(s) |
|----|----------|---------------|---------|---------|----------------|
| UC-01 | {{verb + object}} | {{actor}} | {{…}} | {{observable result}} | {{FEAT}}-BR-NN |

## 3. Acceptance criteria (Given / When / Then)

### UC-01 — {{name}}
- **Given** {{state}} **When** {{action}} **Then** {{observable outcome}}.
- **Given** {{edge state}} **When** {{action}} **Then** {{failure behaviour}}.

## 4. Business rules

| ID | Rule | Source |
|----|------|--------|
| BRU-01 | {{an invariant the business imposes}} | OWNER-STATED {{YYYY-MM-DD}} |

## 5. Non-functional requirements

| Quality | Target | Why |
|---------|--------|-----|
| {{availability / latency / privacy / …}} | {{numeric threshold}} | {{the business reason}} |

## 6. Scope boundaries

- **In scope:** {{…}}
- **Out of scope:** {{… — explicitly excluded}}
- **Deferred:** {{… — postponed, with the trigger that brings it back}}
