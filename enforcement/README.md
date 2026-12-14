> **Status:** the deterministic enforcement layer — adoptable validator + CI templates for the **mechanical** subset of the rule catalogue.
> **Last updated at:** 2026-09-08 · **Source of truth:** [`../milestones/06-pipeline-rules/registry.json`](../milestones/06-pipeline-rules/registry.json) (`check: "mechanical"`).

# Enforcement Layer

The rule catalogue splits every rule into **`mechanical`** (a validator/linter/CI can decide it) and **`judgment`** (only an AI reviewer or a human can). This folder wires the **93 mechanical rules** to real tools. The **420 judgment rules** are consulted by the AI via the `cl-pipeline` skill — not here.

This framework repo ships **no application source of its own**; these are **templates the host project adopts** (copy into the repo, point them at your layers, run them in pre-commit + CI).

> **Iron Law**
> ```
> HOOKS ARE FEEDBACK; CI IS THE AUTHORITY.
> A rule is only enforced once it fails a build — not when it is written down.
> ```

---

## 1. How the layer resolves what to run

1. Read [`../milestones/06-pipeline-rules/registry.json`](../milestones/06-pipeline-rules/registry.json) → take rules where `check == "mechanical"`.
2. Read the host `pipeline.profile` → drop any rule/area toggled `off` or with `isolatable: true` disabled.
3. Run the validators below over the active set. **Blocking** failures fail the gate; **Should-fix** surface as warnings that must be fixed or waived; **Hardening** are advisory.

Each config file names the rule IDs it enforces in comments, so the mapping is greppable both ways.

---

## 2. The validator → rule map

| Validator | File | Vector | Enforces (rule IDs) | Enforced at |
|-----------|------|--------|---------------------|-------------|
| dependency-cruiser | `typescript/dependency-cruiser.config.cjs` | TS | ARC-002/003/004/005/010/118/135, FMT-021/022/023/024/027 | pre-commit + CI |
| ESLint | `typescript/.eslintrc.cjs` | TS | ARC-158, FMT-011/012/013/014/017/018/025/026/037/043/044/073/074/075/081/085/091/092/094 | pre-commit + CI |
| tsconfig (strict) | `typescript/tsconfig.strict.json` | TS | ARC-157, FMT-067 | pre-commit (typecheck) + CI |
| ArchUnit | `java-spring-boot/ArchitectureRulesTest.java` | Java | ARC-002/003/004/005/010/160/161/162 | CI (test phase) |
| Traceability checker | `checkers/check-traceability.mjs` | any | REQ-011/013/060/065/067, FMT-031/032/033, TST-021 | pre-commit + merge-gate |
| Secret scan | `checkers/check-secrets.mjs` | any | FMT-049 (partial — regex only) | pre-commit + CI |
| Formatter | your Prettier/Spotless config | any | FMT-001/002/065/066/069/070 (naming via checker below) | pre-commit |

> **Partial mechanization is called out honestly** in each file. E.g. ARC-118 (`no if(env) in domain/application`) is caught as a forbidden token pattern, which is a strong signal but not a proof; ARC-011 (config injected) and FMT-043 (magic numbers) have false-positive corners noted inline.

---

## 3. Wiring

- **Local, fast feedback:** [`.pre-commit-config.yaml`](./.pre-commit-config.yaml) (or the lefthook alternative noted there) runs the pre-commit-tier validators on staged files.
- **The authority:** [`ci/pipeline-rules.gitlab-ci.yml`](./ci/pipeline-rules.gitlab-ci.yml) is an includable GitLab CI template exposing a `pipeline-rules:` gate. A host `.gitlab-ci.yml` does `include:` it.

---

## 4. Adoption checklist

- [ ] Copy the vector folder you use (`typescript/` and/or `java-spring-boot/`) into the host repo.
- [ ] Set the layer glob paths at the top of `dependency-cruiser.config.cjs` / the base package in `ArchitectureRulesTest.java`.
- [ ] Point `checkers/check-traceability.mjs` config at your requirements doc + source + test globs.
- [ ] Add the pre-commit config and the CI `include:`.
- [ ] Run once, triage, and record any disabled mechanical rule in the `pipeline.profile` with a reason.
