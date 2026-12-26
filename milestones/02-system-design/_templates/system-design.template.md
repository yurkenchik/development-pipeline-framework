> **Status:** {{draft | agreed}} · **Created:** {{YYYY-MM-DD}} · **Last updated at:** {{YYYY-MM-DD}} · **Last updated by:** {{name}}
> **Feature:** {{FEAT}} · **Fragment:** system-design.

# {{Feature Name}} — System Design

> Template — copy to the capability workspace as `system-design.md` (Milestone 2). Each section names the constraint in [`../CONSTRAINTS.md`](../CONSTRAINTS.md) that reads it; an empty required section is a `GateFailed`, not a style issue. Every claim carries a provenance mark (`VERIFIED` / `VENDOR-CLAIMED` / `OWNER-STATED` / `ASSUMED ⏳`).

## 1. Component map — SD-01

| Component | Responsibility (one sentence, no "and") | Design approach | New / changed / reused | Provenance |
|-----------|------------------------------------------|-----------------|------------------------|------------|
<!-- SD-01 reads the approach cell by substring against: layered · hexagonal · event-driven · request/response · pipeline ·
     state-machine · batch · crud. Keep one of those words in it — "DDD" alone is a modelling style, not an approach, and fails. -->

| {{component}} | {{…}} | {{one of: Layered / hexagonal (DDD) · Event-driven / async · Request/response (synchronous) · Pipeline / staged · State-machine-centric · Batch / scheduled · CRUD / thin — see [system-design-approaches](../guides/system-design-approaches.md)}} | {{new}} | {{OWNER-STATED}} |

## 2. Boundaries, dependencies and features — SD-01, SD-05

**Boundaries** (trust, ownership, transport)

| Boundary | Between | Kind (trust / ownership / transport) | Handled by (validation, mapping, failure story) |
|----------|---------|--------------------------------------|-------------------------------------------------|
| {{boundary}} | {{A ↔ B}} | {{trust}} | {{…}} |

**External dependencies** (ISO-049)

| Dependency | Needed by (component) | Failure story | Provenance |
|------------|-----------------------|---------------|------------|
| {{service / port}} | {{component}} | {{what happens when it is down / slow}} | {{VENDOR-CLAIMED}} |

**Features** (ISO-020, ISO-030, ISO-042)

| Feature | Boundary (folder / module) | Flag (exactly one) | Disabled path for its data (ignore / migrate / retain) |
|---------|----------------------------|--------------------|--------------------------------------------------------|
| {{feature}} | {{module}} | `{{FLAG_NAME}}` | {{…}} |

## 3. Data & control flow — SD-01

| # | From | To | What (data / command) | Sync / async |
|---|------|----|-----------------------|--------------|
| 1 | {{component}} | {{component}} | {{…}} | {{sync}} |

## 4. Invariants and their guardians — SD-01

<!-- SD-01: each guardian is a component name exactly as written in §1. A rule two components guard together names both:
     `A + B`, `A, B` or `A and B`. -->

| Invariant | Guardian (a component in §1) | Held on every path because | Provenance |
|-----------|------------------------------|----------------------------|------------|
| {{invariant}} | {{component}} | {{…}} | {{OWNER-STATED}} |

## 5. Effects and events — SD-08

**Effect order** (ARC-087 — one row per effect of a multi-effect use-case, in order)

<!-- SD-08: number each use-case's effects from 1 (1, 2, 3 …) and spell the use-case name identically on every one of its rows. -->

| # | Use-case | Effect | Failure semantics if the next step crashes |
|---|----------|--------|--------------------------------------------|
| 1 | {{use-case}} | {{persist}} | {{…}} |

**Events** (ARC-102, ARC-104)

| Event | Carries (self-sufficient payload) | Contract version |
|-------|-----------------------------------|------------------|
| {{SomethingHappened}} | {{the fields a consumer needs}} | {{v1}} |

## 6. Seams under test — SD-06

| Seam | Between | Real or faked in tests | Why the test sits here |
|------|---------|------------------------|------------------------|
| {{port / boundary}} | {{A ↔ B}} | {{faked}} | {{…}} |

## 7. Patterns & components inventory — SD-01, SD-09

Shaped by [patterns-and-components-inventory](../guides/patterns-and-components-inventory.md). The design relies on no `ASSUMED ⏳` entry (DSN-004).

**Components**

| Component | Responsibility | Owns (writes) / Reads | Approach | Seen at | Provenance |
|-----------|----------------|-----------------------|----------|---------|------------|
| {{component}} | {{…}} | {{…}} | {{approach}} | `{{path/symbol}}` | {{VERIFIED}} |

**Patterns**

| Concern | The project's pattern | Seen at | Provenance |
|---------|-----------------------|---------|------------|
| {{persistence}} | {{repository port + adapter}} | `{{path}}` | {{VERIFIED}} |

## 8. Carried forward to Architecture — SD-09

<!-- SD-03 / SD-09 look for the bold line below verbatim — keep its wording; write "none" when there is nothing to carry. -->

- **Corrections touching layering, ports, or the model boundary** (DSN-010): {{each, as an obligation for Milestone 3 — or "none"}}

## 9. One-way decisions — SD-02 (optional)

<!-- `pipeline approve` shows these rows to the human before asking. Delete the section when no decision is hard to reverse. -->

| ID | Decision | Why it is hard to reverse | Provenance |
|----|----------|---------------------------|------------|
| `{{FEAT}}-DEC-NN` | {{…}} | {{…}} | {{OWNER-STATED}} |
