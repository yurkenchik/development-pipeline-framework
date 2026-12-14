> **Status:** orchestrator constraints — what `ValidationRun::RunStart` evaluates before every pipeline run. Constraint IDs `RS-NN` are provisional (ID scheme still open, see [`DECISIONS.md`](../../DECISIONS.md)).
> **Last updated at:** 2026-12-08 · **Milestone 7 · Orchestrator.** Verdicts and the run format: [`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run). Rules cited: [`../06-pipeline-rules/rules/feature-isolation.md`](../06-pipeline-rules/rules/feature-isolation.md).

# Orchestrator — Run-Start Constraints

Before any milestone opens, the Orchestrator checks that the pipeline itself is configured correctly: the `pipeline.profile` is valid, toggles are truthful, and every disabled Blocking rule has the owner's sign-off. This is **not a milestone** — it designs nothing — so it is not part of any milestone gate (FW-DEC-13). It runs at the INIT step of the [drive loop](./orchestrator-protocol.md#3-the-drive-loop), on **every** run, because the profile can change between runs.

Scope: every rule whose `earliest_milestone` is `0` in [`registry.json`](../06-pipeline-rules/registry.json) — **24 `ISO-` rules**, each cited by exactly one constraint below.

> **Iron Law**
> ```
> NO MILESTONE OPENS ON AN INVALID PROFILE.
> A DISABLED RULE IS AN EXPLICIT, RECORDED DECISION — NEVER A SILENT OMISSION.
> ```

---

## 1. Inputs the run reads

| Input | Where | Writable by |
|-------|-------|-------------|
| `pipeline.profile` | Host repo root | human + agent (a reviewed change) |
| `registry.json` | Framework | — |
| Sign-offs for disabled Blocking rules | `.pipeline/attestations/<branch>/run-start/` | **human only** — the agent is refused at Layer 1 |

**Check kinds:** as defined in [Milestone 1 `CONSTRAINTS.md` §1](../01-requirements-compliance/CONSTRAINTS.md#1-inputs-the-run-reads).

---

## 2. Blocking constraints

### RS-01 — The profile is a valid host input, with its dependencies satisfied
- **Rules:** ISO-060, ISO-007, ISO-053
- **Check:** mechanical — `pipeline.profile` lives in the host repo and changes no rule's meaning; every declared dependency between togglable units and between milestones is satisfied (no prerequisite disabled on its own).
- **Layer:** 2 (engine at INIT + CI) · 1 (no milestone opens on a failed run start)

### RS-02 — Disabling a Blocking rule has the owner's sign-off
- **Rules:** ISO-067
- **Check:** attestation — every Blocking rule disabled in the profile has a matching sign-off (rule ID, reason, date). Missing → `GateFailed`.
- **Layer:** 1 + 2

### RS-03 — Toggle flags exist and tell the truth
- **Rules:** ISO-001, ISO-072
- **Check:** mechanical — every togglable unit (rule, rule-set, milestone, feature) carries `enabled` and `isolatable`. **+ judgment** — a unit marked `isolatable: true` that something else depends on → `NeedsConsideration`.
- **Layer:** 2 · 3/4 for the judgment part, backstopped by the human resolution (FW-DEC-06)

### RS-06 — The harness hooks are installed
- **Rules:** — (framework enforcement, not a registry rule: FW-DEC-26, [`hooks/REQUIREMENTS.md`](../../hooks/REQUIREMENTS.md) HK-FR-10)
- **Check:** mechanical — `pipeline hooks install --check` passes: the SessionStart, UserPromptSubmit, PreToolUse (`Write|Edit|MultiEdit|NotebookEdit|Bash`) and PostToolUse (`Bash`) entries in the host's `.claude/settings.json` run this engine, and `disableAllHooks` is not on.
- **Layer:** 1 (without the hooks there is no Layer 1, so the run does not open)

---

## 3. Should-fix and Hardening constraints

| ID | Constraint | Rules | Severity | Check |
|----|-----------|-------|----------|-------|
| RS-04 | Profile hygiene: disabled is inert, default enabled, toggle set resolved and frozen at run start, re-enabling is reviewed, any rule-set or milestone runs standalone with its own reproducible gate, the configuration is a validated profile (unknown IDs fail), every disablement has a reason, thresholds are declared by the rule, toggling is not a fix | ISO-003, ISO-004, ISO-009, ISO-011, ISO-050, ISO-051, ISO-054, ISO-056, ISO-059, ISO-062, ISO-063, ISO-064, ISO-066, ISO-071 | Should-fix | mechanical (`ISO-051`, `ISO-062`, `ISO-063`, `ISO-064`) + judgment |
| RS-05 | Hardening set (advisory): the registry is discoverable, sub-pipeline results compose, profiles are versioned, disablement is time-boxed | ISO-038, ISO-055, ISO-065, ISO-069 | Hardening | mixed — never blocks |

---

## 4. Verdict

`ValidationRun::RunStart` passes on the same terms as a milestone gate ([`ENFORCEMENT-LAYERS.md` §5](../../ENFORCEMENT-LAYERS.md#5-verdicts-and-the-validation-run)). On failure no milestone opens; the run reports the profile problem and stops. ISO-057 (the framework core works with any rule-set combination) is a property of the framework, checked in the framework's own release — never here.
