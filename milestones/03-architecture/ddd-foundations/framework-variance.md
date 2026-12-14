> **Status:** foundations — what stays constant vs what changes per language/framework.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# Framework Variance

The framework fixes the **shape** of the architecture; each language/framework supplies the **spelling**. This file draws the line so a reviewer can tell a genuine layering violation from a mere idiom difference — and so the [TypeScript](../typescript/STRUCTURE.md) and [Java/Spring](../java-spring-boot/STRUCTURE.md) vectors stay recognisably the same architecture.

```
THE BOUNDARIES ARE INVARIANT. THE IDIOMS ARE LOCAL. NEVER TRADE A BOUNDARY FOR AN IDIOM.
```

## 1. What is invariant (never varies)

- **The four layers and the dependency rule** — `domain ← application ← infrastructure`, presentation thin. (See [`layering.md`](./layering.md).)
- **Ports declared in the domain; adapters in infrastructure.**
- **Rich entities** with guarded transitions; **no persistence on the entity**.
- **Value objects** validate on construction and are immutable.
- **One use-case per operation**, orchestrating only.
- **One composition root** binds ports to adapters; `now`/IDs are injected.
- **Feature isolation** via strategy + registry + a consumer-resolved flag.

If any of these is broken, it is a **violation** regardless of language.

## 2. What varies (idiom, not architecture)

| Concern | TypeScript vector | Java/Spring vector |
|---------|-------------------|--------------------|
| Layer addressing | Path aliases: `@domain/*`, `@application/*`, `@infrastructure/*`, `@shared/*` | Packages: `com.acme.<ctx>.domain`, `.application`, `.infrastructure`, `.presentation` |
| Dependency injection | Hand-wired factory/resolver singletons, or a lightweight container, at the composition root | Spring container: constructor injection, `@Component`/`@Service`/`@Repository` |
| Declaring a port | `interface OrderRepository { ... }` in `domain` | `interface OrderRepository { ... }` in `domain` package |
| Binding a port to an adapter | Factory/resolver returns the concrete adapter | `@Repository`/`@Component` bean picked up by component scan (or an `@Bean` in a config class) |
| Immutability | `readonly` fields + `toProps()` | `final` fields + records for VOs |
| Hydration from storage | `restore()` / mapper in the adapter | Mapper in the adapter; keep persistence annotations off the domain entity (use a separate persistence model) |
| Transport edge | Lambda/Express handler + schema | `@RestController` + DTO + `@ControllerAdvice` for error mapping |
| Enums / unions | `enum` or string-literal union | `enum` |
| Time injection | `now: Date` in the command / injected clock | `Clock` bean injected; `Instant.now(clock)` |

## 3. The trap: letting the framework dictate the domain

Frameworks pull the domain toward themselves. Resist it:

- **Spring:** do **not** put `@Entity`/`@Table`/`@Column` (JPA) on the domain entity — that is a persistence concern. Keep a separate persistence model in `infrastructure` and map to the pure domain entity. A domain entity annotated for JPA has silently joined the infrastructure layer.
- **TypeScript:** do **not** put `toDynamoItem()` / ORM decorators on the domain entity for the same reason. (This is a known migrating-legacy deviation in some reference code — treat it as debt, not template.)
- **Both:** do **not** let a controller/handler annotation-driven framework tempt you into business logic in the transport layer.

## 4. How to read a violation across languages

| Symptom | Same violation, two spellings |
|---------|-------------------------------|
| Domain knows infrastructure | TS: `import { DynamoDBClient }` in `domain/**` · Java: `import javax.persistence.*` on a domain entity |
| Application knows a concrete adapter | TS: use-case imports `OrderDynamoRepository` · Java: use-case `@Autowired OrderJpaRepository` instead of the interface |
| Anemic entity | Public setters + logic in the service — identical in both |
| Vendor name leak | `if (vendor === 'x')` / `if (vendor.equals("x"))` outside the factory |
| Ambient time | `Date.now()` / `Instant.now()` (no injected clock) below the transport seam |

## 5. Adding a new vector later (should you ever)

The framework declares **two vectors are enough**. If a third is ever justified, it must:

1. Re-express §1 (the invariants) — not reinterpret them.
2. Provide its own `STRUCTURE.md`, `rich-model.md`, `ports-and-adapters.md` mirroring the existing two.
3. Extend the §2 idiom table and the §4 violation table.

Anything that cannot satisfy §1 is not a new vector — it is a different architecture, and out of scope.
