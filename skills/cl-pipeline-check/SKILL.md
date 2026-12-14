---
name: cl-pipeline-check
disable-model-invocation: true
description: Manual, on-demand audit of a repo wired to the development-pipeline-framework. Use when the user says "pipeline check", "audit this repo", "is this compliant", "validate against the pipeline rules", or "/cl-pipeline-check". Runs the engine's `pipeline check` (every run in the repo — the verdict), then always adds its own review (language and framework rules, the registry rules no validator covers) as NeedsConsideration only. Read-only — it reports, it does not fix.
---

# cl-pipeline-check — the audit

Answers one question on demand: **given everything in this repo right now, does it still hold?** Run it before a release, after adopting the framework, or when someone asks "is this compliant?".

Two parts, always both:

| Part | Who | Decides the verdict? |
|------|-----|----------------------|
| **Engine audit** — `pipeline check` | the engine | **yes** — the only pass / fail |
| **Review** — vector, framework and registry rules | you | **no** — always reported, only as `NeedsConsideration` |

Commands run as `.pipeline/bin/pipeline <command>` (written `pipeline <command>` here). Framework files are in the pinned framework, `.pipeline/bin/pipeline --framework-root` (written `<framework>/…`). If `pipeline` can't run, stop and show the error — there is no audit without the engine. No shim in the repo → not wired; suggest `cl-pipeline-init`.

Read-only: change nothing, record nothing — not even `pipeline judge` (that belongs to a run, in `cl-pipeline`).

## 1. Engine audit

Run `pipeline check`. It re-checks every run in `.pipeline/state/` against the repo as it is now:
- a completed run (a merged feature) — every gate and documentation pass, then Final;
- an unfinished run — RunStart and the rooms it has passed;
- a run that never opened — RunStart.

Exit 0 = every run holds · 1 = something failed · 2 = it couldn't run (show the error, stop). No runs → it passes with "nothing to audit"; say so plainly, the review still runs.

Keep its `ValidationRun::Check` report exactly as printed.

## 2. Review — always, never the verdict

### 2.1 Detect the vector and framework

Detect from the repo, never assume:

| Signal | Vector | Framework | Rules to add |
|--------|--------|-----------|--------------|
| `tsconfig.json` + `package.json` | TypeScript | — | `ARC-157` (alias-addressed layers), `ARC-158` (no `any` across a port), `ARC-159` (curated published index), `ARC-164` |
| deps include `@nestjs/core` | TypeScript | NestJS | + framework decorators stay out of the domain, module boundaries |
| deps include `express` (no Nest) | TypeScript | Express | + middleware at the edge only, no domain logic in handlers |
| deps include `aws-lambda` / `serverless` | TypeScript | AWS Lambda | + thin handlers, composition at the adapter edge |
| `pom.xml` / `build.gradle` with `org.springframework.boot` | Java | Spring Boot | `ARC-160` (package-by-layer within a context), `ARC-161` (annotations out of the domain), `ARC-162` (constructor injection only), `ARC-163` (separate JPA entity), `ARC-164` |

- Both found → review each vector over its own subtree.
- Neither found → say "no supported vector (TypeScript, Java/Spring)" and skip the vector rules; never invent findings for an unknown language.
- A framework rule pack, if the framework ships one, is `<framework>/milestones/06-pipeline-rules/rules/frameworks/<name>.md`. None → "no pack for <name> — base vector rules only".

### 2.2 Which registry rules to review

Per [`references/resolve-active-rules.md`](./references/resolve-active-rules.md): the rules the profile keeps active, plus the vector rules from 2.1. Report what the profile switched off, with its reasons, so "not reviewed" is never silent.

### 2.3 Review them

- **Skip what the engine already decided** — every constraint in the engine report has its verdict; don't re-judge it.
- **Check the profile's §7 commands fit the vector** — e.g. a Spring repo whose `AR-01` command is `depcruise` is a concern.
- **Read the remaining active rules against the code and docs** — mostly architecture and testing rules no validator covers.
- Each concern: rule ID, anchor (file, line or section), the defect the rule prevents, the fix. Clean is a valid result — never invent a concern.

## 3. Report

```
PIPELINE CHECK — <repo> — <date>

Engine audit (the verdict)
<the ValidationRun::Check report, as printed>

Review (NeedsConsideration — does not change the verdict)
Detected: Java · Spring Boot  (build.gradle: org.springframework.boot)
Scope:    pipeline.profile · 566 of 570 active (4 off, reasons below)
| Rule    | Anchor                                     | Concern                         | Fix                   |
|---------|--------------------------------------------|---------------------------------|-----------------------|
| ARC-162 | billing/infrastructure/InvoiceRepo.java:14 | field injection with @Autowired | constructor injection |
Not reviewed (profile off): <RULE-ID — reason>

Verdict: GateFailed — 1 run fails (feature/news-feed: Architecture) · 1 review concern open
```

- The verdict line is the engine's: `GatePassed` / `GateFailed`. Review concerns are counted next to it, never folded into it.
- A Blocking engine failure means not production-ready.
- This skill reports; it does not fix. If the user asks to fix, hand over to `cl-pipeline` on a work branch.

---

> **Install:** `pipeline setup` copies this skill into the host's `.claude/skills/`; the human's `pipeline upgrade` replaces it. Don't edit the host copy — the drift check flags it.
