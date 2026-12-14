> **Status:** Java/Spring Boot vector — ports as interfaces, adapters as beans, constructor DI.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# Java/Spring Boot — Ports & Adapters

The same dependency inversion as the [TypeScript vector](../typescript/ports-and-adapters.md), wired by the **Spring container** instead of hand-rolled factories. The port is a plain interface in the domain; the adapter is a `@Repository`/`@Component` bean in infrastructure; the composition root is a `@Configuration`.

```
DEPEND ON THE INTERFACE. LET SPRING INJECT THE BEAN. NEVER @Autowire A CONCRETE ADAPTER INTO A USE-CASE.
```

## 1. The port (domain — no Spring)

```java
// domain/repository/OrderRepository.java
package com.acme.order.domain.repository;

import com.acme.order.domain.entity.Order;
import java.util.List;
import java.util.Optional;

public interface OrderRepository {              // a domain PORT, no annotations
    Optional<Order> findById(String id);
    List<Order> findActiveByCustomer(String customerId);
    void save(Order order);
}
```

```java
// domain/port/PaymentGateway.java
package com.acme.order.domain.port;

import com.acme.order.domain.vo.Money;

public interface PaymentGateway {
    ChargeResult charge(String orderId, Money amount);
}
```

- **The domain interface has no `@Repository`** — that annotation is a Spring/infrastructure concern and would pull the domain toward the framework.

## 2. The adapter (infrastructure — the bean)

```java
// infrastructure/persistence/repository/OrderRepositoryAdapter.java
package com.acme.order.infrastructure.persistence.repository;

import com.acme.order.domain.repository.OrderRepository;
import com.acme.order.domain.entity.Order;
import com.acme.order.infrastructure.persistence.jpa.OrderJpaRepository;
import com.acme.order.infrastructure.persistence.mapper.OrderPersistenceMapper;
import org.springframework.stereotype.Repository;

@Repository
public class OrderRepositoryAdapter implements OrderRepository {
    private final OrderJpaRepository jpa;            // Spring Data, infrastructure-only

    public OrderRepositoryAdapter(OrderJpaRepository jpa) { this.jpa = jpa; }  // constructor DI

    @Override public Optional<Order> findById(String id) {
        return jpa.findById(id).map(OrderPersistenceMapper::toDomain);         // row → entity here
    }
    @Override public List<Order> findActiveByCustomer(String customerId) {
        return jpa.findActiveByCustomer(customerId).stream().map(OrderPersistenceMapper::toDomain).toList();
    }
    @Override public void save(Order order) {
        jpa.save(OrderPersistenceMapper.toJpa(order));
    }
}
```

- **JPA, the Spring Data repo, and the mapper all live in infrastructure.** The domain never sees them.

## 3. The use-case depends on the interface

```java
// application/usecase/RegisterOrderUseCase.java
package com.acme.order.application.usecase;

import com.acme.order.domain.repository.OrderRepository;
import com.acme.order.domain.port.PaymentGateway;
import com.acme.order.domain.entity.Order;
import com.acme.order.application.command.RegisterOrderCommand;
import org.springframework.stereotype.Service;

@Service
public class RegisterOrderUseCase {
    private final OrderRepository orders;     // the PORT interface — Spring injects the adapter
    private final PaymentGateway payments;    // the PORT interface

    public RegisterOrderUseCase(OrderRepository orders, PaymentGateway payments) {
        this.orders = orders; this.payments = payments;
    }

    public String execute(RegisterOrderCommand cmd) {
        Order order = Order.create(cmd.id(), cmd.customerId(), cmd.price());
        if (!order.activate(cmd.now())) throw new OrderCannotActivateException(order.id());
        var result = payments.charge(order.id(), cmd.price());
        order.attachPaymentReference(result.reference());
        orders.save(order);
        return order.id();
    }
}
```

- The constructor asks for **`OrderRepository`** (the interface); Spring injects `OrderRepositoryAdapter`. The use-case has no compile-time knowledge of the adapter.
- **`now` comes on the command**, sourced from an injected `Clock` at the edge — no `Instant.now()` here.

## 4. The composition root (@Configuration)

Component scan wires most beans automatically. Where a choice must be explicit (two adapters for one port, the clock, a vendor selection), a `@Configuration` makes it — and that config class **is** the composition root:

```java
// infrastructure/config/CompositionConfig.java
@Configuration
public class CompositionConfig {

    @Bean public Clock clock() { return Clock.systemUTC(); }

    // Explicit choice when >1 adapter implements the same port:
    @Bean @Primary
    public PaymentGateway paymentGateway(StripeGateway stripe) { return stripe; }
}
```

## 5. TS factory/resolver vs Spring container — the same idea, two idioms

| Concern | TypeScript | Spring |
|---------|-----------|--------|
| Bind port → adapter | Factory returns the impl | Component scan / `@Bean` |
| Choose among many impls | `resolver.forKind(k)` | `@Qualifier` / a strategy-registry bean |
| Vendor-name-aware code | one factory | one factory bean (`@Component` map keyed by enum) |
| Inject `now` | pass on command | inject `Clock` bean |
| Composition point | `infrastructure/composition/*` | `infrastructure.config` `@Configuration` |

The **danger unique to Spring**: field injection (`@Autowired` on a field) and `@Autowired` of concrete classes hide the dependency graph and let anything reach anything. **Use constructor injection of interfaces only** — it makes a layering violation a compile-time smell and keeps the use-case testable with plain constructor calls.

## 6. Testing seam

Because use-cases take port interfaces in their constructor, unit tests instantiate them with **plain fakes** (`new RegisterOrderUseCase(fakeOrders, fakePayments)`) — no Spring context, no mocking of internals. That constructor is the seam the [Testing milestone](../../05-testing/README.md) targets.
