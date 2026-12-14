> **Status:** reference for the `cl-pipeline-check` skill — which registry rules the review covers.
> **Last updated at:** 2026-12-15 · Read [`../SKILL.md`](../SKILL.md) first.

# Which rules to review

The engine already applies the profile to every gate. This is only for the skill's own review: which of the registry's rules to read the repo against. Nothing is recorded — it's a working list for one audit.

## 1. Inputs

| Input | Where | Role |
|-------|-------|------|
| the registry | `.pipeline/registry.json` (copied by `pipeline setup`; the same file as `<framework>/milestones/06-pipeline-rules/registry.json` at the pinned version) | every rule with `enabled`, `isolatable`, `severity`, `check`, `area`, `earliest_milestone` |
| the profile | `pipeline.profile` in the repo root | §2 active milestones · §3 active rule-sets · §4 per-rule overrides · §5 severity policy |

## 2. The list

```
review = []
for rule in registry.rules:
    if not rule.enabled:                                         continue   # retired
    if rule.earliest_milestone in ("framework", "post-launch"):  continue   # off the ladder
    if profile.ruleset(rule.prefix) == off:                      continue   # area off (§3)
    if rule.earliest_milestone in 1..5 and profile.milestone(rule.earliest_milestone) == off:
                                                                 continue   # milestone off (§2)
    if profile.override(rule.id) == off:                         continue   # rule off (§4) — report it with its reason
    review.append(rule)                                          # a §4 severity change applies
review += the vector / framework rules detected (SKILL.md §2.1)
```

No profile → review every enabled rule and say the repo was held to everything.

## 3. Report alongside

- `N of <registry total>` rules reviewed.
- Every rule the profile switched off, with its reason (and the sign-off for a Blocking one).
- An invalid override (a non-isolatable rule off, no reason, a Blocking rule off without sign-off, an unknown rule ID) is already a RunStart failure in the engine report — point to it, don't re-judge it.
