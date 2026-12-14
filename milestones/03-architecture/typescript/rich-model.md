> **Status:** TypeScript vector — rich entities as guarded state machines.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.**

# TypeScript — Rich Domain Model

An entity is a **guarded state machine**, not a data bag. State is private; every change goes through a method that enforces the invariant and reports whether anything changed.

```
NO PUBLIC SETTER ON A DOMAIN ENTITY. EVERY MUTATION IS A GUARDED METHOD.
```

## 1. The anatomy

- **Private `properties`**, exposed through getters — never public fields.
- **Static factories** for construction: `create()` (a fresh, valid entity), `draft()` (a not-yet-complete one), `restore()` (hydration from storage, called by the mapper — see [`ports-and-adapters.md`](./ports-and-adapters.md)).
- **Guarded transitions** — a predicate (`canX()`) and a mutator (`applyX()`); the mutator returns `boolean` (or a small result) so the caller persists **only on a real change**.
- **`toProps()`** for the mapper to read — but **no `toDynamoItem()` / ORM decorators**; persistence shape lives in the adapter.

## 2. A worked example (generic `Subscription`)

```ts
// domain/subscription/entities/subscription-domain.entity.ts
import { SubscriptionStatus } from "@domain/subscription/enums/subscription-status.enum";
import { Money } from "@domain/subscription/value-objects/money.vo";

export interface SubscriptionProperties {
    readonly id: string;
    readonly customerId: string;
    status: SubscriptionStatus;
    price: Money;
    activatedAt?: Date;
    cancelledAt?: Date;
}

export class SubscriptionDomainEntity {
    private constructor(private properties: SubscriptionProperties) {}

    /** Fresh, valid aggregate. */
    static create(input: { id: string; customerId: string; price: Money }): SubscriptionDomainEntity {
        return new SubscriptionDomainEntity({
            id: input.id,
            customerId: input.customerId,
            status: SubscriptionStatus.Draft,
            price: input.price,
        });
    }

    /** Hydration from storage — called only by the mapper in the adapter. */
    static restore(props: SubscriptionProps): SubscriptionDomainEntity {
        return new SubscriptionDomainEntity(props);
    }

    // --- guarded state machine -------------------------------------------

    canActivate(): boolean {
        return this.properties.status === SubscriptionStatus.Draft;
    }

    /** Returns false (no-op) if activation is not legal from the current state. */
    activate(at: Date): boolean {
        if (!this.canActivate()) {
            return false;
        }
        this.properties.status = SubscriptionStatus.Active;
        this.properties.activatedAt = at;
        return true;
    }

    resolveStatusChange(next: SubscriptionStatus, at: Date): boolean {
        if (!this.isLegalTransition(this.properties.status, next)) {
            return false;
        }
        this.properties.status = next;
        if (next === SubscriptionStatus.Cancelled) {
            this.properties.cancelledAt = at;
        }
        return true;
    }

    private isLegalTransition(from: SubscriptionStatus, to: SubscriptionStatus): boolean {
        const allowed: Record<SubscriptionStatus, Array<SubscriptionStatus>> = {
            [SubscriptionStatus.Draft]:     [SubscriptionStatus.Active, SubscriptionStatus.Cancelled],
            [SubscriptionStatus.Active]:    [SubscriptionStatus.Cancelled],
            [SubscriptionStatus.Cancelled]: [], // terminal
        };
        return allowed[from].includes(to);
    }

    get id(): string { return this.props.id; }
    get status(): SubscriptionStatus { return this.properties.status; }

    /** For the persistence mapper only — not a serialization concern of the domain. */
    toProperties(): Readonly<SubscriptionProperties> { return { ...this.properties }; }
}
```

## 3. Rules the example encodes

| Rule | In the code | Defect prevented |
|------|-------------|------------------|
| Private state, getters only | `private props`, `get status()` | External mutation bypassing invariants |
| Guarded transition returns a result | `activate(): boolean` | Persisting a no-op; silent illegal transitions |
| Legal-transition table on the entity | `isLegalTransition` | Status rules duplicated across services |
| Factories, no public ctor | `private constructor` + `create/restore` | Assembling an illegal entity |
| No persistence method | `toProps()` only | Domain coupling to a store |
| Terminal states are terminal | `Cancelled: []` | Resurrecting a finished aggregate |

## 4. Value objects

```ts
// domain/subscription/value-objects/money.vo.ts
export class Money {
    private constructor(private readonly cents: number, private readonly currency: string) {}

    static of(cents: number, currency: string): Money {
        if (!Number.isInteger(cents) || cents < 0) {
            throw new InvalidMoneyError(cents);
        }
        if (!/^[A-Z]{3}$/.test(currency)) {
            throw new InvalidMoneyError(currency);
        }
        return new Money(cents, currency);
    }

    add(other: Money): Money {
        if (other.currency !== this.currency) {
            throw new CurrencyMismatchError();
        }
        return new Money(this.cents + other.cents, this.currency);
    }

    equals(other: Money): boolean { return this.cents === other.cents && this.currency === other.currency; }
}
```

- **Validate in the factory; throw on invalid.** A `Money` that exists is valid.
- **Immutable.** `add()` returns a new `Money`.

## 5. Folds: derive status, don't set it

When a status is a **pure function of history** (e.g. a collection's status from its attempts), do not let callers set it. Expose an `addAttempt()` that appends, and a `foldStatus(policy, at)` that recomputes — with terminal states short-circuiting. The single narrow write outside the fold (e.g. `cancel(at)`) is deliberate and documented. This keeps the invariant _computable_ and impossible to corrupt by direct assignment.
