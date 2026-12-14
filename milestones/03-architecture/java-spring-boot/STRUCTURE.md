> **Status:** Java/Spring Boot vector — the canonical package tree (authored fresh).
> **Last updated at:** 2026-09-14 · **Milestone 3 · Architecture.** Foundations: [`../ddd-foundations/layering.md`](../ddd-foundations/layering.md).

# Java/Spring Boot — Canonical Structure

The **same four layers** as the [TypeScript vector](../typescript/STRUCTURE.md), expressed in Spring idioms: Java packages instead of path aliases, the Spring container instead of hand-wired factories, and a **separate persistence model** so JPA never touches the domain.

## 1. The canonical package tree

```
src/main/java/com/acme/<context>/
├── domain/                           # pure — no Spring, no JPA, no SDK
│   ├── entity/                       # rich models: Order.java, Subscription.java
│   ├── vo/                           # value objects (records): Money.java, Iban.java
│   ├── enums/                        # OrderStatus.java
│   ├── port/                         # interfaces the domain DEMANDS: PaymentGateway.java
│   ├── repository/                   # repository PORTS: OrderRepository.java (interface)
│   ├── service/                      # stateless domain services
│   ├── event/                        # domain events: OrderPlaced.java
│   └── error/                        # domain exceptions: InvalidMoneyException.java
├── application/
│   ├── usecase/                      # RegisterOrderUseCase.java (@Service)
│   ├── command/                      # RegisterOrderCommand.java (record)
│   ├── strategy/                     # strategies + a registry bean
│   └── service/                      # application services
├── infrastructure/
│   ├── persistence/                  # JPA lives here, NOT in domain
│   │   ├── entity/                   # OrderJpaEntity.java (@Entity, @Table)
│   │   ├── repository/               # OrderRepositoryAdapter.java implements OrderRepository
│   │   ├── jpa/                      # OrderJpaRepository extends JpaRepository (Spring Data)
│   │   └── mapper/                   # OrderPersistenceMapper.java (entity ⇄ jpa-entity)
│   ├── vendor/<name>/                # the ONLY home of a vendor's name + client
│   ├── messaging/  client/  config/  # @Configuration composition, @Bean wiring
│   └── config/                       # ClockConfig, bean definitions (the composition root)
├── presentation/
│   └── http/                         # OrderController.java (@RestController) + dto/ + advice/
└── shared/                           # cross-context VOs, base types
```

This tree is the **menu, not the checklist**. A sub-package exists only once it holds a real type — create `domain/entity`, `domain/event`, `domain/repository` the day the context grows an aggregate, an event, or persistence, not before ([`ARC-167`](../../06-pipeline-rules/rules/architecture.md#arc-167--domain-sub-packages-are-created-by-kind-on-demand)). A stateless verification context legitimately ships with only `domain/{vo,enums,port,error}` and no empty ceremonial folders advertising concepts it does not have.

## 2. Layers = packages; the boundary is enforced by imports

There are no path aliases; the **package a class sits in is its layer**. The dependency rule (`domain ← application ← infrastructure`, presentation thin) is enforced by an import-boundary check (e.g. ArchUnit / a `FMT`/`ARC` rule):

- `domain..` must not import `org.springframework..`, `javax.persistence..`, `jakarta.persistence..`, or any SDK.
- `application..` must not import `..infrastructure..`.

## 3. Concept → package → type conventions

| Concept | Package | Type / annotation | Example |
|---------|---------|-------------------|---------|
| Entity | `domain.entity` | plain class, no annotations | `Order` |
| Value object | `domain.vo` | `record` (immutable) | `Money`, `Iban` |
| Enum | `domain.enums` | `enum` | `OrderStatus` |
| Port (non-repo) | `domain.port` | `interface` | `PaymentGateway` |
| Repository port | `domain.repository` | `interface` | `OrderRepository` |
| Domain event | `domain.event` | `record` | `OrderPlaced` |
| Domain error | `domain.error` | `RuntimeException` subclass | `InvalidMoneyException` |
| Use case | `application.usecase` | class `@Service`, one `execute` | `RegisterOrderUseCase` |
| Command | `application.command` | `record` | `RegisterOrderCommand` |
| JPA persistence entity | `infrastructure.persistence.entity` | `@Entity @Table` | `OrderJpaEntity` |
| Repository adapter | `infrastructure.persistence.repository` | `@Repository`, implements the port | `OrderRepositoryAdapter` |
| Spring Data repo | `infrastructure.persistence.jpa` | `extends JpaRepository` | `OrderJpaRepository` |
| Vendor adapter | `infrastructure.vendor.<name>` | `@Component`, implements the port | `StripeGateway` |
| Controller | `presentation.http` | `@RestController` | `OrderController` |
| Error mapping | `presentation.http.advice` | `@ControllerAdvice` | `ApiExceptionHandler` |

## 4. The critical Spring-specific rule: two entity models

```
THE DOMAIN ENTITY HAS NO PERSISTENCE ANNOTATIONS. JPA GOES ON A SEPARATE PERSISTENCE ENTITY.
```

- **`domain.entity.Order`** — pure, rich, no `@Entity`.
- **`infrastructure.persistence.entity.OrderJpaEntity`** — `@Entity @Table`, getters/setters as JPA needs.
- **`OrderPersistenceMapper`** maps between them, calling `Order.restore(...)` on the way in.

Putting `@Entity` on the domain class is the single most common way a Spring codebase silently drags its domain into the infrastructure layer. It is a violation (`ARC-*`).

## 5. Where things are wired

The **composition root** is `infrastructure.config` (`@Configuration` classes). Spring's component scan binds `@Repository`/`@Component`/`@Service` beans; where a choice must be explicit (which adapter, which clock), an `@Bean` method in a config class makes it — that config class is the composition root, and nothing else decides wiring.

See [`ports-and-adapters.md`](./ports-and-adapters.md) for wiring and [`rich-model.md`](./rich-model.md) for entity shape.

## 6. Inter-context communication (anti-corruption)

Contexts (`vop`, `bulk`, `risk`, `screen`) never reach into each other's packages. When one context needs another, it consumes it through an **anti-corruption layer** shaped as *a port the caller owns* ([`ARC-168`](../../06-pipeline-rules/rules/architecture.md#arc-168--cross-context-access-goes-through-an-anti-corruption-adapter-in-the-caller); this is [`ARC-009`](../../06-pipeline-rules/rules/architecture.md#arc-009--context-to-context-calls-go-through-published-contracts)/[`ARC-025`](../../06-pipeline-rules/rules/architecture.md#arc-025--port-lives-with-its-consumers-context) made concrete):

1. The **caller declares the port in its own `domain/port`**, phrased in the caller's language and returning the caller's own `domain` types.
2. The **caller implements it as an adapter in its own `infrastructure`** — that adapter is the *only* class that names the other context's published surface, and it translates the callee's types into the caller's.
3. **No foreign context's type appears above that adapter.** A change to the callee's model surfaces at exactly one file.

```
risk/
├── domain/
│   └── port/
│       └── AccountNameCheck.java        # risk's OWN language: "does the name check out?"
└── infrastructure/
    └── acl/
        └── VopAccountNameCheck.java      # implements AccountNameCheck;
                                          # the ONLY place risk names vop's published verdict,
                                          # translating VopVerdict → risk's own signal type
```

The `risk` use-case depends on `AccountNameCheck`, not on `vop`. Swapping VoP for a different name-verification source, or fielding it out of process later, is a change to this one adapter.

**Events are deferred, not chosen.** The MVP uses only this synchronous ACL-via-own-port. Asynchronous domain events across contexts ([`ARC-101`](../../06-pipeline-rules/rules/architecture.md#arc-101--events-are-past-tense-facts)–[`ARC-106`](../../06-pipeline-rules/rules/architecture.md#arc-106--handler-resolution-by-registry-not-by-giant-switch)) remain an available alternative for a later slice — the port seam does not preclude them.

## 7. What may live in `shared/`

`shared/` is a kernel, not a junk drawer ([`ARC-169`](../../06-pipeline-rules/rules/architecture.md#arc-169--the-in-repo-shared-kernel-admits-only-pure-stable-types-with-a-second-consumer)). It admits only framework-free, dependency-light, **stable** types with a **genuine second consumer** — a base `DomainException`, a `TenantId` value object. A type earns its place by [`ARC-136`](../../06-pipeline-rules/rules/architecture.md#arc-136--extract-a-module-only-at-the-second-real-consumer) applied to types: start empty, promote on the second use. Policy, orchestration, and vendor vocabulary never enter it — those stay in their context and are duplicated over coupled ([`ARC-137`](../../06-pipeline-rules/rules/architecture.md#arc-137--share-the-mechanism-not-the-policy), [`ARC-169`](../../06-pipeline-rules/rules/architecture.md#arc-169--the-in-repo-shared-kernel-admits-only-pure-stable-types-with-a-second-consumer)).
