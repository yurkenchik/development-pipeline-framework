> **Status:** foundations — the dependency rule and the import matrix (the spine of the architecture).
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.** Prerequisite: [`ddd-core-concepts.md`](./ddd-core-concepts.md).

# The Four Layers & The Dependency Rule

The layering is **framework-invariant**: the same four layers, the same dependency direction, in TypeScript and in Java/Spring. What changes per language is only the _spelling_ (see [`framework-variance.md`](./framework-variance.md)).

```
NO DEPENDENCY POINTS INWARD-TO-OUTWARD. THE DOMAIN KNOWS NOTHING BELOW IT.
```

## 1. The four layers

| Layer | Owns | Knows about | Never knows |
|-------|------|-------------|-------------|
| **domain** | Entities, value objects, aggregates, domain services, **ports (interfaces)**, domain events, domain errors | Only itself | Any other layer — no framework, no SDK, no HTTP, no DB |
| **application** | Use-cases, commands, application services, strategies, orchestration | `domain` | `infrastructure`, `presentation` |
| **infrastructure** | Adapters implementing ports: DB repositories, vendor/HTTP clients, message queues, mappers, the composition root | `domain`, `application` | `presentation` (it is driven, it does not call up) |
| **presentation** | Transport edge: HTTP/Lambda/CLI handlers, request/response schemas, error→status mapping | `application`, `domain` (types only) | `infrastructure` internals |

## 2. The dependency rule

**Dependencies point inward, toward the domain — never outward.** The domain is the stable core; everything else depends on it, and it depends on nothing.

- **Domain and application never reference real infrastructure.** They depend on **ports** (interfaces declared in the domain). The concrete adapter is bound only at the **composition root** (in `infrastructure`).
- **The database, the vendor API, the framework are details** that plug into ports from the outside. Swapping DynamoDB for Postgres, or one payment vendor for another, must not touch `domain` or `application`.
- **Presentation is thin.** It parses input, calls one use-case, maps the result (and errors) to a transport response. It holds no business rules.

## 3. The import matrix

A file in the row layer may import from a column layer only where the cell says **✅**.

| from ↓ \ to → | domain | application | infrastructure | presentation | external SDK / framework |
|---|:---:|:---:|:---:|:---:|:---:|
| **domain** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **application** | ✅ | ✅ | ❌ (ports only) | ❌ | ❌ |
| **infrastructure** | ✅ | ✅ | ✅ | ❌ | ✅ |
| **presentation** | ✅ (types) | ✅ | ❌ | ✅ | ✅ (transport only) |

- **The only ✅ for "external SDK" is infrastructure** (and presentation, for the transport server itself). A DB client, a vendor HTTP shape, or a cloud SDK type appearing anywhere else is a violation — enforced by `06-pipeline-rules/rules/architecture.md`.
- **application → infrastructure is ❌.** The application depends on the _port_ (which lives in domain), never on the adapter.

## 4. Ports in domain, adapters in infrastructure

**A port is the domain's demand ("I need to load an order"); an adapter is infrastructure's supply ("here's how, via Postgres").** The interface belongs to the layer that _needs_ it (domain), not the layer that _provides_ it.

```
domain/order/repository/order.repository.ts        ← interface (the port)
infrastructure/persistence/order-jpa.repository.ts  ← implements the port (the adapter)
```

- **Rule — declare the port where it is consumed.** This is dependency inversion: the low-level detail (DB) depends on the high-level policy's interface, not the reverse.
- **Rule — one composition root binds ports to adapters.** Nothing else decides which adapter is live. See the per-vector guides: [TS](../typescript/ports-and-adapters.md), [Java](../java-spring-boot/ports-and-adapters.md).

## 5. Where the AWS/vendor/DB code is allowed

| Thing | Allowed only in |
|-------|-----------------|
| DB client construction & queries | `infrastructure/persistence/**` |
| Vendor HTTP shape & vendor name string | `infrastructure/vendors/<name>/**` |
| Cloud SDK types (S3/SQS/etc.) | `infrastructure/**` |
| The transport server (HTTP/Lambda handler) | `presentation/**` |
| Row ⇄ entity mapping | the adapter (`infrastructure`), never the entity |

## 6. The litmus questions

Before placing a file, ask:

1. **Does it decide a business rule?** → `domain`.
2. **Does it sequence a single operation using ports?** → `application`.
3. **Does it talk to the outside world (DB, vendor, queue) or map shapes?** → `infrastructure`.
4. **Does it parse a request / format a response?** → `presentation`.

If a file wants to do two of these, split it. A file that "decides and also queries the DB" is the most common layering defect.

## 7. Feature isolation within the layering

A feature should be **addable and removable without touching unrelated code**: its strategy self-registers in one place, its optional behaviour hides behind a consumer-resolved flag, and deleting it plus flipping the flag returns byte-for-byte prior behaviour. This is enforced as `ISO-*` rules; the pattern (strategy + registry, capability flags, one composition root) is described in [`gof-patterns.md`](./gof-patterns.md).
