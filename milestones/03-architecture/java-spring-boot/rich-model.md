> **Status:** Java/Spring Boot vector — rich domain entities with encapsulated behaviour.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# Java/Spring Boot — Rich Domain Model

The same guarded-state-machine entity as the [TypeScript vector](../typescript/rich-model.md), in Java — and crucially **free of JPA**. Persistence mapping lives on a separate `@Entity` in infrastructure (see [`STRUCTURE.md`](./STRUCTURE.md#4-the-critical-spring-specific-rule-two-entity-models)).

```
NO PUBLIC SETTER. NO @Entity. EVERY MUTATION IS A GUARDED METHOD.
```

## 1. The domain entity (pure, rich)

```java
// domain/entity/Subscription.java
package com.acme.subscription.domain.entity;

import com.acme.subscription.domain.enums.SubscriptionStatus;
import com.acme.subscription.domain.vo.Money;
import com.acme.subscription.domain.error.IllegalSubscriptionTransitionException;
import java.time.Instant;
import java.util.Map;
import java.util.Set;

public final class Subscription {
    private final String id;
    private final String customerId;
    private SubscriptionStatus status;
    private Money price;
    private Instant activatedAt;
    private Instant cancelledAt;

    private Subscription(String id, String customerId, SubscriptionStatus status, Money price) {
        this.id = id; this.customerId = customerId; this.status = status; this.price = price;
    }

    /** Fresh, valid aggregate. */
    public static Subscription create(String id, String customerId, Money price) {
        return new Subscription(id, customerId, SubscriptionStatus.DRAFT, price);
    }

    /** Hydration from storage — called only by the persistence mapper. */
    public static Subscription restore(String id, String customerId, SubscriptionStatus status,
                                       Money price, Instant activatedAt, Instant cancelledAt) {
        Subscription s = new Subscription(id, customerId, status, price);
        s.activatedAt = activatedAt; s.cancelledAt = cancelledAt;
        return s;
    }

    // --- guarded state machine ------------------------------------------

    public boolean canActivate() {
        return status == SubscriptionStatus.DRAFT;
    }

    /** Returns false (no-op) if activation is not legal from the current state. */
    public boolean activate(Instant at) {
        if (!canActivate()) return false;
        this.status = SubscriptionStatus.ACTIVE;
        this.activatedAt = at;
        return true;
    }

    public boolean resolveStatusChange(SubscriptionStatus next, Instant at) {
        if (!isLegalTransition(status, next)) return false;
        this.status = next;
        if (next == SubscriptionStatus.CANCELLED) this.cancelledAt = at;
        return true;
    }

    private static final Map<SubscriptionStatus, Set<SubscriptionStatus>> ALLOWED = Map.of(
        SubscriptionStatus.DRAFT,     Set.of(SubscriptionStatus.ACTIVE, SubscriptionStatus.CANCELLED),
        SubscriptionStatus.ACTIVE,    Set.of(SubscriptionStatus.CANCELLED),
        SubscriptionStatus.CANCELLED, Set.of()  // terminal
    );

    private boolean isLegalTransition(SubscriptionStatus from, SubscriptionStatus to) {
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    public String id() { return id; }
    public SubscriptionStatus status() { return status; }
    // expose read-only accessors the mapper needs — no setters
    public Money price() { return price; }
    public Instant activatedAt() { return activatedAt; }
    public Instant cancelledAt() { return cancelledAt; }
}
```

## 2. Value object as a record

```java
// domain/vo/Money.java
package com.acme.subscription.domain.vo;

import com.acme.subscription.domain.error.InvalidMoneyException;

public record Money(long cents, String currency) {
    public Money {                                   // compact canonical constructor validates
        if (cents < 0) throw new InvalidMoneyException("negative amount");
        if (currency == null || !currency.matches("[A-Z]{3}")) throw new InvalidMoneyException("bad currency");
    }
    public Money add(Money other) {
        if (!currency.equals(other.currency)) throw new InvalidMoneyException("currency mismatch");
        return new Money(cents + other.cents, currency);
    }
}
```

- **`record`** gives immutability + value equality for free — the natural Java VO.
- **Validation in the compact constructor** — a `Money` that exists is valid.

## 3. The separate persistence entity (infrastructure)

```java
// infrastructure/persistence/entity/SubscriptionJpaEntity.java
@Entity @Table(name = "subscriptions")
public class SubscriptionJpaEntity {
    @Id private String id;
    private String customerId;
    @Enumerated(EnumType.STRING) private SubscriptionStatus status;
    private long priceCents;
    private String priceCurrency;
    private Instant activatedAt;
    private Instant cancelledAt;
    // JPA-required no-arg ctor + getters/setters live here, NOT on the domain entity
}
```

```java
// infrastructure/persistence/mapper/SubscriptionPersistenceMapper.java
public final class SubscriptionPersistenceMapper {
    public static Subscription toDomain(SubscriptionJpaEntity e) {
        return Subscription.restore(e.getId(), e.getCustomerId(), e.getStatus(),
            new Money(e.getPriceCents(), e.getPriceCurrency()), e.getActivatedAt(), e.getCancelledAt());
    }
    public static SubscriptionJpaEntity toJpa(Subscription s) { /* ... */ }
}
```

## 4. Rules this encodes (identical intent to the TS vector)

| Rule | In the code | Defect prevented |
|------|-------------|------------------|
| No `@Entity` on the domain | JPA only on `SubscriptionJpaEntity` | Domain silently joining infrastructure |
| Guarded transition returns a result | `activate(): boolean` | Persisting no-ops; illegal transitions |
| Transition table on the entity | `ALLOWED` map | Status rules scattered across services |
| Factories, private ctor | `create` / `restore` | Assembling an illegal entity |
| VO validates on construct | `Money` compact ctor | Primitive obsession |
| Terminal states terminal | `CANCELLED → Set.of()` | Resurrecting a finished aggregate |

## 5. Injected time, not ambient time

The entity takes `Instant at` as a parameter; it never calls `Instant.now()`. The clock is a Spring `@Bean` (`Clock`) injected into the use-case, which passes `Instant.now(clock)` down. This keeps transitions deterministic and testable.
