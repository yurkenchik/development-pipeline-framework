> **Status:** template — copy into the host project's docs; do not edit in place.
> **Last updated at:** 2026-11-15 · Produced by Milestone 3 ([ARC-170](../../06-pipeline-rules/rules/architecture.md#arc-170--the-architecture-is-recorded-in-one-architecture-doc-before-code)). Placement decided by the [Orchestrator](../../07-orchestrator/README.md). Each section names the constraint in [`../CONSTRAINTS.md`](../CONSTRAINTS.md) that reads it — an empty required section is a `GateFailed`, not a style issue.

# {{Product / Feature}} — Architecture

- **Vector:** {{typescript | java-spring-boot}} · **Base package / alias root:** {{com.example.product | @domain …}}
- **Requirements:** {{link to the Milestone 1 requirements doc}} · **System design:** {{link to the Milestone 2 design doc}}
- **Status:** {{draft | approved}} · **Last updated at:** {{YYYY-MM-DD}}

> Approval is not a field here. The human attests in `.pipeline/attestations/<branch>/architecture/architecture-approval.md` after this doc's last change (ARC-171); any later edit makes that attestation stale.

---

## 1. Context map — AR-01, AR-02, AR-12

| Context | Purpose (one line) | Layers present | Depends on | Through (published contract) |
|---------|--------------------|----------------|------------|------------------------------|
| `{{context}}` | {{…}} | domain · application · infrastructure · presentation | `{{other-context}}` / — | {{use-case / port / module API}} / — |

- **Shared kernel** (only pure, stable types with a second consumer — ARC-169): {{types, or "empty"}}
- **Shared modules consumed** (AR-10; `n/a` if none): {{module → what it owns / what the product keeps}}

---

## 2. Design inventory — one block per context

### 2.x `{{context}}`

**Aggregates — AR-06, AR-15, AR-19**

| Aggregate root | Invariants it protects | References other aggregates by id |
|----------------|------------------------|-----------------------------------|
| `{{Aggregate}}` | {{invariant}} | {{OtherId / —}} |

**Use-cases — AR-06, AR-07, AR-16**

| Use-case | Write / read | Aggregate whose transaction it opens | Idempotency key (external / monetary effect) | Trigger (HTTP / message / schedule) | Ack strategy (message-driven only) |
|----------|--------------|--------------------------------------|----------------------------------------------|-------------------------------------|------------------------------------|
| `{{UseCase}}` | {{write}} | `{{Aggregate}}` | {{key / n/a}} | {{…}} | {{… / n/a}} |

**Ports → adapters — AR-03, AR-04, AR-11, AR-13**

| Port (domain interface) | Capability (DB / queue / cache / external API / clock / ID generator) | Adapter (infrastructure) | Vendor (named only here) |
|-------------------------|---------------------------------------------------------------------------|--------------------------|--------------------------|
| `{{Port}}` | {{…}} | `{{Adapter}}` | {{vendor / —}} |

**Repositories — AR-09, AR-15**

| Repository port | Aggregate root | Owner / tenant predicate (multi-tenant only) |
|-----------------|----------------|-----------------------------------------------|
| `{{Repository}}` | `{{Aggregate}}` | {{predicate / n/a}} |

**Domain events — AR-07, AR-14**

| Event (past tense) | Raised by aggregate | Dispatched after commit by | Consumers |
|--------------------|---------------------|----------------------------|-----------|
| `{{SomethingHappened}}` | `{{Aggregate}}` | `{{UseCase}}` | {{…}} |

---

## 3. Composition root — AR-08

| Deployable | Composition root | Live / mock switch | Singletons (stateless only) |
|------------|------------------|--------------------|-----------------------------|
| {{service}} | `{{class / module}}` | {{the one switch}} | {{adapters}} |

---

## 4. Cross-cutting placement — AR-09, AR-17

- **Authentication / coarse authorization at the edge:** {{where}}
- **Error contract** (domain errors → transport): {{where and how}}
- **Configuration & boot validation:** {{where}}

---

## 5. Architecture decisions

| ID | Date | Decision | Chosen | Rejected | One-way? |
|----|------|----------|--------|----------|:--------:|
| `{{FEAT}}-DEC-NN` | {{YYYY-MM-DD}} | {{…}} | {{…}} | {{…}} | {{yes / no}} |

---

## 6. Obligations carried forward

- **From Milestone 2** (design corrections that touch layering, ports, or the model boundary — DSN-010): {{each, and where this doc honours it}}
- **To Milestone 5** (what code and tests must prove): {{…}}
