> **Status:** milestone — contract, guides, and `CONSTRAINTS.md` (the gate). Evolving with the framework.
> **Last updated at:** 2026-09-08 · **Milestone 3 of 7.**

# Milestone 3 — Architecture

Map the work onto a **Domain-Driven Design** template. Two vectors only — **TypeScript** and **Java/Spring Boot** — which is enough coverage; no others will be added.

## Why DDD (and the honest caveat)

Hard-coding one architecture is an anti-pattern at senior level. DDD is chosen deliberately: it is fully understood here, and for a fluent practitioner it is _easier_ to build with DDD than without. **Default assumption:** the developer understands DDD. **But** middle/junior developers face a steep entry — so an `onboarding/` track exists to make the entry smooth without diluting the standard.

## The four layers (framework-invariant)

`domain` · `application` · `infrastructure` · `presentation`. Domain and application never know real infrastructure; ports are declared in the domain, implementations live in infrastructure; entities are **rich models** with encapsulated behaviour (`canActivate`, `resolveStatusChange`, …), never anemic data bags. GoF patterns are the shared vocabulary; the layering is constant, but its _expression_ varies per framework.

## Vectors

- **TypeScript** — alias-addressed layers, ports-in-domain / adapters-in-infra, factory/resolver composition roots.
- **Java/Spring Boot** — authored fresh: the same DDD layering expressed in Spring idioms (packages, `@Component`/`@Service`, constructor injection, `@Repository` port-vs-adapter).

## Gate to pass

The architecture design (context map, design inventory, decisions) and any skeleton fit the chosen vector's layering, rich-model, and dependency-inversion rules. The gate is defined constraint-by-constraint in [`CONSTRAINTS.md`](./CONSTRAINTS.md) and run as `ValidationRun::Architecture`. It runs before production code; code-level architecture rules gate at Milestone 5 (`earliest_milestone`).

## Planned files

| File | Purpose |
|------|---------|
| `CONSTRAINTS.md` | The milestone's gate: constraints `AR-01…AR-21` (AR-20/21: the architecture doc exists and the human approved it), their check kind, evidence, and layer. |
| `ddd-foundations/ddd-core-concepts.md` | Entity, VO, aggregate root, repository, domain service, use-case, domain event. |
| `ddd-foundations/gof-patterns.md` | The GoF catalogue as it appears in DDD (strategy, factory, adapter, …). |
| `ddd-foundations/layering.md` | The four layers, the dependency rule, the import matrix. |
| `ddd-foundations/framework-variance.md` | How the invariant layering varies from framework to framework. |
| `typescript/STRUCTURE.md` | The canonical TS repo tree + layer folders. |
| `typescript/rich-model.md` | Rich entities as guarded state machines (worked examples). |
| `typescript/ports-and-adapters.md` | Port-in-domain / adapter-in-infra, composition roots. |
| `java-spring-boot/STRUCTURE.md` | The canonical Spring Boot package tree. |
| `java-spring-boot/rich-model.md` | Rich JPA/domain entities with encapsulated behaviour. |
| `java-spring-boot/ports-and-adapters.md` | Ports as interfaces, adapters as `@Repository`/`@Component`, constructor DI. |
| `onboarding/ddd-for-middle-junior.md` | Smooth-entry track for developers new to DDD. |
| `_templates/` | Copy-me layer skeletons per vector + `ARCHITECTURE.template.md`, the architecture doc every evidence check reads. |
