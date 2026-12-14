> **Status:** copy-me layer skeletons for a new bounded context.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# Layer Skeletons

Copy the tree for your vector when starting a new bounded context, then fill each folder per the guides. These are **shape only** — the rules live in [`../ddd-foundations/layering.md`](../ddd-foundations/layering.md) and the per-vector `STRUCTURE.md`.

## TypeScript (`<context>`)

```
src/
  domain/<context>/{entities,value-objects,enums,types,ports,repositories,services,events,errors}/
  application/<context>/{use-cases,commands,strategies,services,dto}/
  infrastructure/{persistence/<store>,vendors/<name>,messaging,clients,config,composition}/
  presentation/http/<context>/
  shared/{value-objects,errors,types}/
```
Full detail → [`../typescript/STRUCTURE.md`](../typescript/STRUCTURE.md).

## Java/Spring Boot (`com.acme.<context>`)

```
src/main/java/com/acme/<context>/
  domain/{entity,vo,enums,port,repository,service,event,error}/
  application/{usecase,command,strategy,service}/
  infrastructure/{persistence/{entity,repository,jpa,mapper},vendor/<name>,messaging,client,config}/
  presentation/http/{dto,advice}/
  shared/
```
Full detail → [`../java-spring-boot/STRUCTURE.md`](../java-spring-boot/STRUCTURE.md).

## Architecture doc

[`ARCHITECTURE.template.md`](./ARCHITECTURE.template.md) — the one architecture doc a feature records before code (ARC-170). Every evidence check in [`../CONSTRAINTS.md`](../CONSTRAINTS.md) reads it.

## Checklist before you commit a new context

- [ ] Ports declared in `domain`; adapters only in `infrastructure`.
- [ ] No SDK / framework / persistence import in `domain` or `application`.
- [ ] Entities rich (private state, guarded methods, factories, no persistence on the entity).
- [ ] One composition root binds ports to adapters; `now`/IDs injected.
- [ ] A new feature's strategy self-registers and can be toggled off (feature isolation).
