> **Status:** milestone constraints — what `ValidationRun::Architecture` evaluates. Constraint IDs `AR-NN` are provisional (ID scheme still open, see [`DECISIONS.md`](../../DECISIONS.md)).
> **Last updated at:** 2026-12-09 · **Milestone 3 of 7.** Verdicts and the run format: [`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run). Rules cited: [`../06-pipeline-rules/rules/architecture.md`](../06-pipeline-rules/rules/architecture.md), [`../06-pipeline-rules/rules/formatting.md`](../06-pipeline-rules/rules/formatting.md).

# Milestone 3 — Constraints

The constraints this milestone's gate is made of. Each one **cites** rules from the catalogue (the rules stay there, FW-DEC-04) and adds **how** it is checked, **what evidence** it reads, and **which layer** holds it. The runner lives in the engine, not here (FW-DEC-04).

Scope: every rule whose `earliest_milestone` is `3` in [`registry.json`](../06-pipeline-rules/registry.json) — **63 rules** (60 `ARC-` + 3 `FMT-`), each cited by exactly one constraint below. Rules that need production code are checked later (§4).

Milestone 3 runs **before production code** — Milestone 5 writes the tests, then the code. So this gate judges the **architecture design** and, where one exists, the **package / folder skeleton** (layer folders, port interfaces, the composition root). Validators that already run on a skeleton — ArchUnit (Java), dependency-cruiser (TS), see [`enforcement/README.md`](../../enforcement/README.md) — hold their rules from day one; the rest are checked against the design doc until code exists, and every rule is re-checked on code by the final full run.

> **Iron Law**
> ```
> THE ARCHITECTURE STAGE PRODUCES THE ARCHITECTURE — DESIGN DOC, DECISIONS, SKELETON.
> NO BEHAVIOUR IS IMPLEMENTED HERE; READING ANYTHING IS ALLOWED. (FW-DEC-03)
> ```

---

## 1. Inputs the run reads

| Input | Where | Writable by |
|-------|-------|-------------|
| Architecture doc | Host location (placement input), shaped by [`_templates/ARCHITECTURE.template.md`](./_templates/ARCHITECTURE.template.md): **context map** (contexts, their published contracts, who calls whom) + per-context **design inventory** (aggregates + invariants, use-cases, ports → adapters, repositories, events, the composition root) | human + agent |
| Architecture decisions | `{FEATURE}-DEC-NN` in the host's decision record | human + agent |
| Skeleton (if created) | The host source tree: layer folders/packages, port interfaces, composition root — no behaviour | human + agent |
| Evidence records | `.pipeline/evidence/<branch>/architecture/` | human + agent |
| Attestations + resolutions | `.pipeline/attestations/<branch>/architecture/` — `approval.json` (written by `pipeline approve`), `NeedsConsideration` resolutions and `TradeOffApplied` reasons | **human only** — the agent is refused at Layer 1 |
| Validator output | ArchUnit / dependency-cruiser run on the skeleton | — |

**Check kinds:** `mechanical` (a script or validator decides) · `evidence` (a script checks the design doc carries the required entry and shape — it proves the decision was recorded, not that it is good) · `attestation` (a human-only record) · `judgment` (the AI's opinion — a suggestion, FW-DEC-02).

**Vector note.** "Existing validator" below means it ships in [`enforcement/`](../../enforcement/README.md) today. "Validator to build" means the rule is mechanically decidable but no check exists yet — until it does, that part of the constraint runs as judgment.

---

## 2. Blocking constraints

### AR-20 — The architecture is recorded before code, in the template's shape
- **Rules:** ARC-170
- **Check:** evidence — one architecture doc exists, shaped by [`ARCHITECTURE.template.md`](./_templates/ARCHITECTURE.template.md), with every required section filled (context map, design inventory per context, composition root, cross-cutting placement, decisions). A missing or empty section → `GateFailed`. Every other evidence check in this file reads this doc.
- **Layer:** 2 · 1 (no production paths writable while the stage is Architecture)

### AR-21 — The human approved the architecture, after its last change
- **Rules:** ARC-171
- **Check:** attestation — the human approved `ARCHITECTURE.md` with `pipeline approve`, which first shows its one-way decisions (§5, `One-way?` = yes). The approval records the document's content: it holds while that content is unchanged, and any edit → `GateFailed` until the human approves again. Every `ARCHITECTURE.md` this run changed needs it; other runs' documents never count. A run from before v0.3.0 that has only `architecture-approval.md` is still checked the old way: the file is newer than the doc's last change in that run. This stage cannot pass without the human.
- **Layer:** 1 (the agent can't run the command or write the record) + 2 (CI compares the content)

> AR-20 and AR-21 are the stage's preconditions; they are numbered after AR-19 so existing references stay stable.

### AR-01 — Every context has the four layers, and folders reflect them
- **Rules:** ARC-001, FMT-053
- **Check:** evidence — the context map lists every bounded context with its `domain / application / infrastructure / presentation` layers. **+ mechanical** on the skeleton — the host's own tool, run through `pipeline.profile` §7 (OP-V1): Java: ArchUnit `every_class_lives_in_a_known_layer` (no class outside a layer package); TS: dependency-cruiser / a layer-folder check.
- **Layer:** 2

### AR-02 — Contexts talk only through published contracts
- **Rules:** ARC-009
- **Check:** evidence — the context map names, for every context-to-context dependency, the published contract used (use-case, port, or module API). **+ judgment** — a dependency that reaches into another context's internals → `NeedsConsideration`. Cross-context import check on the skeleton: **validator to build** (ArchUnit slices / dependency-cruiser rule).
- **Layer:** 2 · 3/4 for the judgment part

### AR-03 — Ports are interfaces in the domain; adapters live in infrastructure
- **Rules:** ARC-016, ARC-017, ARC-018, ARC-089, ARC-164
- **Check:** evidence — the design inventory lists every port (including repository ports) with its owning context and its infrastructure adapter. **+ mechanical** on the skeleton — the host's own tool, through `pipeline.profile` §7 (OP-V1): port types are interfaces under `domain`, their implementations sit under `infrastructure`, and no domain type implements its own port.
- **Layer:** 2

### AR-04 — All outward I/O goes through a port, in domain terms
- **Rules:** ARC-006, ARC-021, ARC-030
- **Check:** evidence — every port in the inventory names its capability (DB, queue, cache, external API, clock, ID generator) and a context that writes lists at least one port; a gap → `GateFailed`. **+ judgment** — an external capability the design uses with no port at all, or a port signature that exchanges rows, ORM entities, or HTTP payloads instead of domain types → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part

### AR-05 — The domain model is rich and framework-free
- **Rules:** ARC-031, ARC-040, ARC-161, ARC-163
- **Check:** mechanical on the skeleton — the host's own tool, through `pipeline.profile` §7 (OP-V1): Java: ArchUnit `domain_is_free_of_framework_types` + `domain_classes_carry_no_spring_stereotypes` (they hold the stereotype and JPA-separation rules and the ORM half of the persistence rule); TS: dependency-cruiser / ESLint (no ORM / persistence imports or `toDbRow`-style methods in `domain`). **+ judgment** — an entity designed as a data bag → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part

### AR-06 — Aggregates are the consistency boundary; use-cases own the transaction
- **Rules:** ARC-061, ARC-079
- **Check:** evidence — each aggregate is listed with the invariants it protects, and each write use-case names the single aggregate whose transaction it opens. **+ judgment** — an invariant split across aggregates → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part

### AR-07 — Writes and async edges are safe under retry
- **Rules:** ARC-080, ARC-083, ARC-103, ARC-105
- **Check:** evidence — every write use-case with an external or monetary effect declares its idempotency key; every message-driven use-case and event handler declares its ack strategy and idempotency; every event names the aggregate that raises it and the application step that dispatches it after commit. Missing entry → `GateFailed`.
- **Layer:** 2

### AR-08 — One composition root decides the wiring
- **Rules:** ARC-013, ARC-115, ARC-117, ARC-121
- **Check:** evidence — the design names exactly one composition root per deployable, the single live/mock switch, and which adapters are singletons (stateless only). **+ judgment** — shared mutable global state or a stateful singleton → `NeedsConsideration`. Skeleton check for a second composition root: **validator to build**.
- **Layer:** 2 · 3/4 for the judgment part

### AR-09 — Security has a place in the design
- **Rules:** ARC-097, ARC-155
- **Check:** evidence — authentication and coarse authorization are placed at the edge; every multi-tenant repository port states its owner/tenant predicate. Missing entry → `GateFailed`.
- **Layer:** 2

### AR-10 — Shared modules own the model; the product owns the policy
- **Rules:** ARC-131, ARC-132
- **Check:** judgment — applies only when the design consumes a shared module; otherwise `n/a`. A product redefining module types, or a module carrying product policy → `NeedsConsideration`.
- **Layer:** 3/4 — backstopped by the human resolution (FW-DEC-06)

### AR-11 — Vendor names stay inside their adapter
- **Rules:** ARC-141
- **Check:** mechanical — a token scan of the production paths for the vendors declared in the inventory's Vendor column, outside `infrastructure/**/vendors/<vendor>/` and the composition root (the first word of its §3 cell) → `GateFailed`. **+ judgment** on the design — vendor vocabulary in a port, use-case, or domain type name → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part

---

## 3. Should-fix and Hardening constraints

| ID | Constraint | Rules | Severity | Check |
|----|-----------|-------|----------|-------|
| AR-12 | Context and module boundaries are clean: one context per module, ports owned by their consumer, ACL in the caller, a minimal shared kernel, mechanism shared not policy, one public entry per module, self-contained context folders | ARC-008, ARC-025, ARC-137, ARC-168, ARC-169, FMT-030, FMT-056 | Should-fix | evidence (each context once in the map, the shared kernel stated) + judgment (one context per module, consumer-owned ports, ACL in the caller, mechanism not policy, one public entry, self-contained folders); the single-entry rule partly via dependency-cruiser's published-entry-point check (TS) |
| AR-13 | Ports are well-designed: narrow role interfaces, domain-intent names, one adapter per cohesive port | ARC-019, ARC-020, ARC-022 | Should-fix | judgment |
| AR-14 | The domain model is expressive: explicit total state machines, no transport methods on entities, value objects over primitives, domain services only when cross-aggregate, sub-packages created on demand | ARC-034, ARC-041, ARC-049, ARC-099, ARC-167 | Should-fix | judgment; the transport-method rule partly via ArchUnit (no Jackson in `domain`, Java) |
| AR-15 | Aggregates and repositories are shaped right: reference by id, one aggregate per transaction, optimistic concurrency, one repository per root, no generic repository | ARC-064, ARC-065, ARC-070, ARC-090, ARC-095 | Should-fix | evidence (one repository per aggregate root, none generic, each aggregate states how it references others) + judgment (optimistic concurrency, one aggregate per transaction in practice) |
| AR-16 | Use-cases are focused and testable: one operation per use-case, separate read paths, application coordinates / domain decides, layers testable without I/O | ARC-014, ARC-073, ARC-081, ARC-086 | Should-fix | judgment |
| AR-17 | Errors and boot are designed: invariant vs workflow errors split, existence-safe authorization errors, fail-fast startup wiring | ARC-108, ARC-114, ARC-119 | Should-fix | judgment |
| AR-18 | Vendor neutrality and isolation: canonical vocabulary, declared capabilities, isolatable features pass the removal test | ARC-142, ARC-145, ARC-148 | Should-fix | judgment |
| AR-19 | Aggregates are kept small (advisory) | ARC-072 | Hardening | judgment — never blocks |

---

## 4. Checked elsewhere (not part of this gate)

- **`earliest_milestone` 2 (System Design):** ARC-087, ARC-102, ARC-104, ARC-136, ARC-138, ARC-144, ARC-149.
- **`earliest_milestone` 5 (code exists):** the remaining 104 `ARC-` rules (ARC-002 … ARC-166 outside the two lists above — import direction, framework types at the edge, field injection, the TS-vector rules and every code-review rule) and 91 `FMT-` rules.

They are evaluated by their own runs and by the final full run (Milestone 6); this gate reports them as `n/a (other milestone)`, never as passed. Rules held here on the design are **re-checked on code** at Milestone 5/6 — passing this gate does not exempt the implementation.

---

## 5. Gate verdict

`ValidationRun::Architecture` is **GatePassed** when:

- no Blocking constraint is `GateFailed`;
- no `NeedsConsideration` is left unresolved (each one resolved by the human as `GatePassed` or `TradeOffApplied` with a reason);
- every Should-fix `GateFailed` is fixed or `TradeOffApplied`.

Hardening findings are reported, never gating. Until the engine exists, the run is executed by the `cl-pipeline` skill in the same report format, the "validator to build" parts run as judgment, and attestations are written by the human by hand.
