> **Status:** onboarding — the smooth-entry track for developers new to DDD.
> **Last updated at:** 2026-09-08 · **Milestone 3 · Architecture.** This is the **exception** to the "assume DDD fluency" default.

# DDD for Middle & Junior Developers

The rest of this milestone assumes you already think in DDD. This file does not. It exists to make the entry smooth **without lowering the bar** — the rules you graduate into are exactly the ones seniors follow; you just arrive at them by a gentler road.

```
THE STANDARD IS NOT NEGOTIABLE. THE ONBOARDING IS. YOU LEARN THE SAME RULES, SLOWER.
```

## 1. The mental model in five sentences

1. **Put business decisions in the domain** (entities and value objects), not in controllers or services.
2. **An entity protects its own rules** — you change it by calling a method, never by setting a field.
3. **The domain must not know about databases, HTTP, or any framework** — it talks to _interfaces_ (ports), and someone else plugs in the real thing.
4. **A use-case is a short script** that loads an entity, calls one of its methods, and saves it — it makes no decisions itself.
5. **The four layers** — `domain` (rules) → `application` (scripts) → `infrastructure` (real DB/HTTP) → `presentation` (the request/response edge) — and dependencies only ever point _inward_.

If you remember only one thing: **decisions live in the domain; everything outside is plumbing.**

## 2. The smallest correct example

A light switch. Requirement: _a switch can be turned on only if it is off._

**Wrong (anemic — the rule lives outside the entity):**

```ts
class Switch { isOn = false; }                 // just data
// somewhere in a service:
if (!switcher.isOn) {
    { switcher.isOn = true; }
}              // the rule is here, and will be duplicated
```

**Right (rich — the rule lives on the entity):**

```ts
class Switch {
    private on = false;
    turnOn(): boolean {                           // the rule is here, once
        if (this.on) {
            return false;
        }                  // guard the invariant
        this.on = true;
        return true;                                // tell the caller something changed
    }
    isOn(): boolean { 
        return this.on;
    }
}
```

Everything in this milestone is that idea, scaled up: **guards on the entity, callers just ask.**

## 3. A first vertical slice, step by step

Build one operation end-to-end before you build breadth. Say _"activate a subscription."_

1. **Write the failing test first** (the [Testing milestone](../../05-testing/README.md) blue-green-red loop) at the use-case seam: "activating a draft subscription makes it active."
2. **Domain:** add `Subscription.activate(at)` with its guard (`canActivate()`), returning `boolean`. (See [`../typescript/rich-model.md`](../typescript/rich-model.md) / [`../java-spring-boot/rich-model.md`](../java-spring-boot/rich-model.md).)
3. **Port:** you need to load and save it → declare `SubscriptionRepository` (an interface) in the domain.
4. **Application:** write `ActivateSubscriptionUseCase.execute(cmd)` — load via the port, call `activate`, save via the port. No `if`-business-logic here.
5. **Infrastructure:** implement `SubscriptionRepository` against the real DB (the adapter) + a mapper.
6. **Presentation:** a handler that parses the request, calls the use-case, maps the result.
7. **Wire it** at the composition root. Run the test — green.

You have now touched all four layers correctly, once. Repeat per operation.

## 4. Common mistakes (and the fix)

| Mistake | Why it's wrong | Fix |
|---------|----------------|-----|
| Public setters / `public` fields on an entity | Anyone can put it in an illegal state | Private state + guarded methods |
| Business `if` in the controller or use-case | Rules scatter and drift | Move the decision onto the entity/domain service |
| `import` a DB client or `@Entity` in the domain | Domain now depends on infrastructure | Declare a port; keep DB code in the adapter |
| Use-case imports the concrete adapter | Can't swap or test it | Depend on the interface; bind at the composition root |
| `Date.now()` / `Instant.now()` deep in the code | Non-deterministic, untestable | Pass `now` in; inject a clock |
| Building all tests first, then all code | You test imagined behaviour; architecture suffers | One test → one slice → repeat (vertical slices) |
| Adding an abstraction "for the future" | The n=1 trap — complexity with no payoff | Add it when the _second_ real case appears |

## 5. A graduated path (four rungs)

| Rung | You can… | Read |
|------|----------|------|
| **1 · Read** | Explain the four layers and point to each in a real repo | [`../ddd-foundations/layering.md`](../ddd-foundations/layering.md) |
| **2 · Extend** | Add a guarded method to an existing entity + a use-case that calls it, test-first | [`rich-model` (your vector)](../typescript/rich-model.md) |
| **3 · Slice** | Build a new operation across all four layers (a full vertical slice) with a port + adapter | [`ports-and-adapters` (your vector)](../typescript/ports-and-adapters.md) |
| **4 · Isolate** | Add a self-registering strategy behind a flag that can be toggled off with zero collateral | [`../ddd-foundations/gof-patterns.md`](../ddd-foundations/gof-patterns.md) + `06-pipeline-rules/rules/feature-isolation.md` |

Graduating rung 4 means you are at the milestone's default assumption. From there, the `06-pipeline-rules` `ARC-*` catalogue is your checklist, not your tutor.

## 6. When you're stuck, ask these three questions

1. **"Is this a business decision?"** → it belongs in the domain, on an entity or domain service.
2. **"Does this talk to the outside world?"** → it belongs in an adapter behind a port.
3. **"Am I setting a field from outside the entity?"** → stop; add a guarded method instead.

Those three questions resolve the large majority of "where does this go?" moments.
