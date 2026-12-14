> **Status:** TypeScript vector — the canonical repo tree.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.** Foundations: [`../ddd-foundations/layering.md`](../ddd-foundations/layering.md).

# TypeScript — Canonical Structure

The reference shape for a TypeScript bounded context (Node.js, ESM, Lambda/Express). One repo = one bounded context; a shared context is published as a package and consumed through a curated index.

## 1. The canonical tree

```
src/
├── domain/<context>/                 # pure business core — no SDK, no framework
│   ├── entities/                     # rich models: order-domain.entity.ts
│   ├── value-objects/                # money.vo.ts, iban.vo.ts (validate on construct)
│   ├── enums/                        # order-status.enum.ts
│   ├── types/                        # canonical DTOs / domain types
│   ├── ports/                        # interfaces the domain DEMANDS: i-payment-gateway.port.ts
│   ├── repositories/                 # repository PORT interfaces: order.repository.ts
│   ├── services/                     # stateless domain services
│   ├── events/                       # domain events: order-placed.event.ts
│   └── errors/                       # domain errors: invalid-money.error.ts
├── application/<context>/
│   ├── use-cases/                    # one op each: register-order.use-case.ts
│   ├── commands/                     # register-order.command.ts (carries now, ids)
│   ├── strategies/                   # + a registry that self-indexes
│   ├── services/                     # application services (orchestration helpers)
│   └── dto/
├── infrastructure/
│   ├── persistence/<store>/          # order-dynamo.repository.ts (implements the port)
│   │   ├── repositories/  adapters/  entities/  (persistence shape + mappers)
│   ├── vendors/<name>/               # the ONLY home of a vendor's name + HTTP shape
│   ├── messaging/  clients/  config/
│   └── composition/                  # the composition root (factories/resolvers)
├── presentation/http/<context>/      # handlers + request/response schemas + error→HTTP
└── shared/                           # cross-context VOs, base classes, errors
    ├── value-objects/  errors/  types/
```

## 2. Path aliases (no deep relative imports)

`tsconfig.json` sets `baseUrl` and `paths` so every import is alias-addressed. **Deep relative imports (`../../../`) are a formatting violation** (`FMT-*`).

```jsonc
{
  "compilerOptions": {
    "baseUrl": "./src",
    "paths": {
      "@domain/*":         ["domain/*"],
      "@application/*":    ["application/*"],
      "@infrastructure/*": ["infrastructure/*"],
      "@shared/*":         ["shared/*"]
    }
  }
}
```

## 3. Concept → folder → suffix conventions

| Concept | Folder | Filename suffix | Example |
|---------|--------|-----------------|---------|
| Entity | `domain/<ctx>/entities` | `.entity.ts` | `order-domain.entity.ts` |
| Value object | `domain/<ctx>/value-objects` | `.vo.ts` | `money.vo.ts` |
| Enum | `domain/<ctx>/enums` | `.enum.ts` | `order-status.enum.ts` |
| Port (non-repo) | `domain/<ctx>/ports` | `.port.ts` | `i-payment-gateway.port.ts` |
| Repository port | `domain/<ctx>/repositories` | `.repository.ts` | `order.repository.ts` |
| Domain event | `domain/<ctx>/events` | `.event.ts` | `order-placed.event.ts` |
| Domain error | `domain/<ctx>/errors` | `.error.ts` | `invalid-money.error.ts` |
| Use case | `application/<ctx>/use-cases` | `.use-case.ts` | `register-order.use-case.ts` |
| Command | `application/<ctx>/commands` | `.command.ts` | `register-order.command.ts` |
| Strategy | `application/<ctx>/strategies` | `.strategy.ts` | `apply-discount.strategy.ts` |
| Repository adapter | `infrastructure/persistence/<store>/repositories` | `.repository.ts` | `order-dynamo.repository.ts` |
| Vendor adapter | `infrastructure/vendors/<name>` | `.ts` | `stripe.gateway.ts` |
| Mapper | the adapter's folder | `.mapper.ts` | `order-dynamo.mapper.ts` |
| HTTP handler | `presentation/http/<ctx>` | `.handler.ts` | `register-order.handler.ts` |

## 4. Shared context = published package

A context reused by another repo ships as a package with a **curated re-export surface** (`src/index.ts`); consumers import `@org/<context>`, **never** a deep internal path.

- The **module owns** the domain model (entities, VOs, canonical types, ports, module-invariant errors, vendor adapters).
- The **consumer owns** orchestration, product policy, transport, and product-specific errors — injecting the module's ports directly (they are the published contract, not "infra leaking").
- **No pass-through god-adapter** in the consumer: an adapter must adapt or be deleted.

## 5. Where things are wired

The **composition root** (`infrastructure/composition/`) is the only place that:

- decides which adapter is live (factory/resolver returning a port implementation),
- injects `now` (a clock) and generated IDs,
- assembles use-cases with their port dependencies.

See [`ports-and-adapters.md`](./ports-and-adapters.md) for the wiring, and [`rich-model.md`](./rich-model.md) for entity shape.
