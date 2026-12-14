> **Status:** TypeScript vector — port in domain, adapter in infrastructure, one composition root.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# TypeScript — Ports & Adapters

Dependency inversion, spelled in TypeScript: the **port** (interface) lives where it is _needed_ (domain); the **adapter** (implementation) lives where the technology _is_ (infrastructure); a single **composition root** binds them.

```
DEPEND ON THE PORT. BIND THE ADAPTER ONCE. NEVER IMPORT AN ADAPTER FROM A USE-CASE.
```

## 1. The port (domain)

```ts
// domain/order/repository/order.repository.ts
import { OrderDomainEntity } from "@domain/order/entities/order-domain.entity";

export interface OrderRepository {
    findById(id: string): Promise<OrderDomainEntity | null>;
    findActiveByCustomer(customerId: string): Promise<OrderDomainEntity[]>;
    save(order: OrderDomainEntity): Promise<void>;
}
```

```ts
// domain/order/ports/i-payment-gateway.port.ts
import { Money } from "@domain/order/value-objects/money.vo";

export interface IPaymentGatewayPort {
    charge(input: { orderId: string; amount: Money }): Promise<{ reference: string }>;
}
```

- **Method names are domain intent** (`findActiveByCustomer`), never query mechanics.
- **Ports return domain objects**, never rows or SDK types.

## 2. The adapter (infrastructure)

```ts
// infrastructure/persistence/dynamo/order-dynamo.repository.ts
import { OrderRepository } from "@domain/order/repository/order.repository";
import { OrderDomainEntity } from "@domain/order/entities/order-domain.entity";
import { toItem, fromItem } from "./order-dynamo.mapper";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb"; // SDK allowed ONLY here

export class OrderDynamoRepository implements OrderRepository {
    constructor(private readonly db: DynamoDBClient, private readonly table: string) {}

    async findById(id: string): Promise<OrderDomainEntity | null> {
        const res = await this.db.getItem({ TableName: this.table, Key: /* ... */ });
        return res.Item ? fromItem(res.Item) : null;   // mapping row → entity lives here
    }
    // ...
}
```

- **The SDK, the table name, the row shape, and the mapper all live in the adapter** — never in domain or application.
- **The mapper** (`order-dynamo.mapper.ts`) is the only code that knows both the entity `props` and the storage shape; it calls `OrderDomainEntity.restore(...)`.

## 3. The use-case depends on ports only

```ts
// application/order/use-cases/register-order.use-case.ts
import { OrderRepository } from "@domain/order/repository/order.repository";
import { IPaymentGatewayPort } from "@domain/order/ports/i-payment-gateway.port";
import { OrderDomainEntity } from "@domain/order/entities/order-domain.entity";
import { RegisterOrderCommand } from "@application/order/commands/register-order.command";

export class RegisterOrderUseCase {
    constructor(
        private readonly orders: OrderRepository,      // a PORT, not an adapter
        private readonly payments: IPaymentGatewayPort, // a PORT
    ) {}

    async execute(command: RegisterOrderCommand): Promise<{ orderId: string }> {
        const order = OrderDomainEntity.create({ id: command.id, customerId: command.customerId, price: command.price });
        if (!order.activate(command.now)) {
            throw new OrderCannotActivateError(order.id);
        }
        
        const { reference } = await this.payments.charge({ orderId: order.id, amount: command.price });
        order.attachPaymentReference(reference);
        
        await this.orders.save(order);
        return { orderId: order.id };
    }
}
```

- The use-case types its deps as **interfaces**; it never imports `OrderDynamoRepository` or `@aws-sdk/*`.
- **`now` arrives on the command** — no `Date.now()` inside the layer.

## 4. The composition root binds it all

```ts
// infrastructure/composition/order.composition.ts
export function buildRegisterOrder(): RegisterOrderUseCase {
    const dynamoDBClient = new DynamoDBClient({});
    const orders = new OrderDynamoRepository(dynamoDBClient, process.env.ORDERS_TABLE!);
    const payments = new StripeGateway(/* config */); // implements IPaymentGatewayPort
    return new RegisterOrderUseCase(orders, payments);
}
```

- **This is the only place** the concrete adapter is chosen. Swap `OrderDynamoRepository` for `OrderPostgresRepository` here and nothing above changes.
- **Factory / resolver** for runtime-varying adapters: a `VendorFactory.get(vendor)` returns the right `IPaymentGatewayPort` — the sole vendor-name-aware code.

## 5. Wiring styles

| Style | When | Note |
|-------|------|------|
| Hand-wired factory (above) | Lambda / plain-TS services | Explicit, zero magic, easy to test |
| Resolver singleton (mock-vs-live decided once at construction) | Multi-vendor or multi-mode | One decision point; `LiveSource` vs `MockSource` |
| Lightweight DI container | Larger apps | Acceptable if the container config _is_ the composition root and nothing else resolves |

## 6. Testing seam

Because use-cases depend on ports, tests inject **fakes/stubs of the ports** — never mock internal collaborators. Mock only at these ports (system boundaries). This is the seam the [Testing milestone](../../05-testing/README.md) writes against.
