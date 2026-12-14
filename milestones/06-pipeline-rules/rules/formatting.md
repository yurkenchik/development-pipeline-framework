> **Status:** rule catalogue — Project Formatting. The authority for structural/style gates across all milestones.
> **Last updated at:** 2026-09-08 · **Prefix:** `FMT-` · **Read** [`../README.md`](../README.md) for the rule-authoring standard.

# Pipeline Rules — Project Formatting (`FMT-`)

Formatting rules keep a codebase legible, navigable, and mechanically checkable. They govern naming, imports, comments/traceability, literals, file layout, and tooling. Most are cheap to enforce and belong on pre-commit hooks. Examples use neutral domains (`Order`, `Account`) and belong to no specific product.

| # | Category |
|---|----------|
| 1 | Naming — files & folders |
| 2 | Type & symbol naming conventions |
| 3 | Imports & module boundaries |
| 4 | Comments, doc-strings & requirement traceability |
| 5 | Values & literals |
| 6 | File & folder layout |
| 7 | Formatting & tooling |
| 8 | Dead code & hygiene |

---

## 1. Naming — files & folders

### FMT-001 — kebab-case files
- **Rule:** Source and doc file names are `kebab-case` (`order-repository.ts`, `core-design.md`), except framework-mandated names.
- **Defect prevented:** Inconsistent, hard-to-predict paths and case-sensitivity bugs across OSes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-002 — kebab-case folders
- **Rule:** Directories are `kebab-case`; no spaces, no camelCase, no PascalCase folders.
- **Defect prevented:** Broken imports on case-sensitive filesystems and untidy trees.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-003 — file name matches its primary export
- **Rule:** A file is named after the main thing it exports (`OrderAggregate` → `order.aggregate.ts` / `Order.java`).
- **Defect prevented:** Files whose contents can't be guessed from their name.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-004 — ordered sequences use zero-padded numeric prefixes
- **Rule:** Files with an intended order use zero-padded prefixes (`01-…`, `02-…`); phase docs use the project's fixed convention consistently.
- **Defect prevented:** Mis-sorted sequences (`10` before `2`) and ambiguous ordering.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-005 — copy-me templates prefixed `_`
- **Rule:** Files/folders meant to be copied, not edited in place, start with `_` (`_template.md`, `_templates/`).
- **Defect prevented:** Editing the master template instead of a copy.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-006 — registers in UPPERCASE
- **Rule:** Index/register documents use uppercase names (`README.md`, `REGISTRY.md`, `MILESTONES.md`); ordinary docs do not.
- **Defect prevented:** Losing the visual distinction between an index and content.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-007 — no abbreviations that aren't domain terms
- **Rule:** Names spell out words unless the abbreviation is an established domain/industry term (`iban`, `id` ok; `usrMgr` not).
- **Defect prevented:** Cryptic names that raise the reading cost.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-008 — no numbered "version" copies of files
- **Rule:** Do not keep `service-v2.ts`, `handler-new.ts`, `-old`, or `-copy` files; use version control for history.
- **Defect prevented:** Ambiguity about which file is live; dead duplicates.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-009 — consistent test file naming
- **Rule:** Test files follow one project convention (`*.spec.ts` / `*.test.ts` / `*Test.java`) and sit per the project's test-location rule.
- **Defect prevented:** Tests not discovered by the runner and inconsistent suites.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-010 — no personal/temporary names committed
- **Rule:** No `scratch`, `tmp`, `test123`, or personal-name files/folders in committed source.
- **Defect prevented:** Repo clutter and accidental shipping of throwaway code.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

---

## 2. Type & symbol naming conventions

### FMT-011 — type/class names are PascalCase
- **Rule:** Classes, interfaces, enums, and types are `PascalCase`.
- **Defect prevented:** Inconsistent casing that breaks tooling assumptions and readability.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-012 — functions/variables are camelCase
- **Rule:** Functions, methods, and variables are `camelCase` (or the language's idiom); constants are `UPPER_SNAKE_CASE`.
- **Defect prevented:** Style drift that makes intent (constant vs variable) unclear.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-013 — value objects carry a consistent suffix
- **Rule:** Value objects use a consistent marker per project (`Money`, `Iban` types, `*.vo.ts` files) so their kind is obvious.
- **Defect prevented:** Confusing value objects with entities or DTOs.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-014 — repositories named `*Repository`
- **Rule:** Repository ports and adapters carry the `Repository` suffix; the adapter also names its backing store (`OrderRepository` port, `order-dynamo.repository.ts` adapter).
- **Defect prevented:** Unclear which class is the port and which is the storage adapter.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-015 — use-cases named by intent + `UseCase`
- **Rule:** Use-case classes are named `<VerbNoun>UseCase` (`PlaceOrderUseCase`) with file `place-order.use-case.ts`.
- **Defect prevented:** Vague service names that hide what operation they perform.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-016 — ports named for capability, adapters for implementation
- **Rule:** Port interface names describe the capability (`PaymentGateway`); adapters describe the implementation (`StripePaymentGateway`).
- **Defect prevented:** Port/adapter confusion and vendor names bleeding into contracts.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-017 — commands/DTOs suffixed clearly
- **Rule:** Command inputs are suffixed `Command`, query results `Dto`/`View`, events past-tense; do not mix these roles under one name.
- **Defect prevented:** A type used simultaneously as request, entity, and response.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-018 — no Hungarian/type-encoding prefixes
- **Rule:** Do not encode type in names (`strName`, `IOrder` interface prefix) unless the project's language idiom mandates it.
- **Defect prevented:** Redundant noise that goes stale when types change.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-019 — booleans read as predicates
- **Rule:** Boolean names/methods read as yes/no questions (`isActive`, `canActivate`, `hasBalance`).
- **Defect prevented:** Ambiguous flags whose true/false meaning is unclear.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-020 — enum members are self-descriptive
- **Rule:** Enum values are meaningful names, not numbers or single letters, and their string form is stable.
- **Defect prevented:** Opaque persisted values and fragile ordinal coupling.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 3. Imports & module boundaries

### FMT-021 — no deep relative imports
- **Rule:** Imports never use `../../…` to climb layers; use configured path aliases (TS) or package imports (Java).
- **Defect prevented:** Fragile paths that break on move and hide layer violations.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-022 — relative imports only within a leaf module
- **Rule:** Short relative imports (`./sibling`) are allowed only within the same leaf folder/module; crossing a folder boundary uses an alias.
- **Defect prevented:** Cross-boundary coupling disguised as local imports.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-023 — no circular imports
- **Rule:** Module import graphs are acyclic; a detected cycle fails the build.
- **Defect prevented:** Undefined-at-load-time bugs and untestable tangles.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-024 — import from published entry points, not internals
- **Rule:** Cross-module imports target the module's public entry point, never a deep internal path.
- **Defect prevented:** Coupling to internals that aren't part of the contract.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-025 — ordered, grouped imports
- **Rule:** Imports are grouped (stdlib / third-party / internal-aliases / relative) and ordered consistently, enforced by the formatter/linter.
- **Defect prevented:** Noisy diffs and merge conflicts on import blocks.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-026 — no unused imports
- **Rule:** Unused imports are removed automatically; the build fails on them.
- **Defect prevented:** Misleading dependencies and dead weight.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-027 — no wildcard/star imports
- **Rule:** Import named symbols explicitly; avoid `import *` / `import x.*` except where a language idiom requires it.
- **Defect prevented:** Namespace pollution and unclear provenance of symbols.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-028 — type-only imports marked where supported
- **Rule:** In languages that distinguish (TS), type-only imports use the type-only form to avoid runtime coupling.
- **Defect prevented:** Accidental runtime dependencies and cycles from type imports.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-029 — no re-export barrels that hide layer jumps
- **Rule:** Index/barrel files re-export only within their own layer/module; a barrel never becomes a back-door to import across forbidden boundaries.
- **Defect prevented:** Dependency-rule violations laundered through a barrel.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-030 — one public entry point per module
- **Rule:** Each module declares a single public entry/index; everything else is internal by default.
- **Defect prevented:** An unbounded, accidental public surface.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** mechanical

---

## 4. Comments, doc-strings & requirement traceability

### FMT-031 — every requirement has an identification code
- **Rule:** Each requirement carries a unique id (`{FEATURE}-BR-NN` / `{FEATURE}-FR-NN`); code and tests reference it.
- **Defect prevented:** Untraceable requirements with no owning code or test.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-032 — implementing code is annotated with its requirement id
- **Rule:** Code that implements a requirement carries the requirement id in a comment/doc-string on the block or symbol.
- **Defect prevented:** No forward/back trace from requirement to implementation.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-033 — every test names its requirement/test id
- **Rule:** Each test carries its test id (`{FEATURE}-FR-NN-UNIT-TST-NN`) as a comment and in its description.
- **Defect prevented:** Tests that can't be mapped to a requirement, hiding coverage gaps.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-034 — comments explain why, not what
- **Rule:** Comments justify non-obvious decisions; they do not restate what the code plainly does.
- **Defect prevented:** Redundant comments that rot and mislead.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-035 — public contracts carry doc-strings
- **Rule:** Public ports, use-cases, and exported functions have a doc-string stating purpose, key invariants, and error cases.
- **Defect prevented:** Consumers guessing at contract semantics.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-036 — invariants are documented at the guard
- **Rule:** A non-obvious invariant is documented in a comment at the code that enforces it, referencing its requirement/decision id.
- **Defect prevented:** Silent invariants that future edits break unknowingly.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-037 — no commented-out code
- **Rule:** Dead/commented-out code is deleted, not shipped; history lives in version control.
- **Defect prevented:** Confusion about whether the code is meant to run.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-038 — TODO/FIXME carry an owner and a ticket
- **Rule:** A `TODO`/`FIXME` includes a reference (ticket id/owner); orphan markers are not allowed past review.
- **Defect prevented:** Untracked debt that never gets resolved.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-039 — no misleading comments
- **Rule:** Comments that contradict the code are treated as defects and fixed or removed.
- **Defect prevented:** Readers trusting a stale comment over the real behaviour.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### FMT-040 — decision references are stable ids, not prose
- **Rule:** In-code references to decisions use stable ids (`DEC-012`), not "as discussed"/"see chat".
- **Defect prevented:** Unfollowable references once the conversation is gone.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-041 — doc-strings are language-idiomatic
- **Rule:** Doc-strings use the language's convention (JSDoc/TSDoc, Javadoc) so tooling can render them.
- **Defect prevented:** Docs that tools can't extract or index.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-042 — no requirement id reuse
- **Rule:** Requirement/test ids are never recycled; a retired requirement's id is retired with it.
- **Defect prevented:** Two different requirements sharing an id, corrupting traceability.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

---

## 5. Values & literals

### FMT-043 — no magic numbers
- **Rule:** Numeric literals with meaning are named constants (`MAX_RETRIES = 3`), not inline magic numbers.
- **Defect prevented:** Unexplained values duplicated and edited inconsistently.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-044 — no magic strings for keys/statuses
- **Rule:** Repeated string keys, statuses, and config keys are constants/enums, not inline string literals.
- **Defect prevented:** Typos and drift between producers and consumers of a value.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-045 — no "blind objects"
- **Rule:** Untyped bags (`Record<string, any>`, `Map<String,Object>`, raw JSON passed around) are replaced with named types/DTOs at boundaries.
- **Defect prevented:** Data whose shape is unknowable, defeating the type system and hiding bugs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### FMT-046 — no inline object-literal arguments across boundaries
- **Rule:** Cross-layer/cross-module calls pass a named command/input type, not an ad-hoc inline object literal.
- **Defect prevented:** Silent breakage when the expected shape changes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-047 — configuration values are named and centralized
- **Rule:** Tunables (timeouts, limits, feature flags) are named config, not scattered literals.
- **Defect prevented:** Hunting through code to change a limit; inconsistent values.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-048 — units in the name or the type
- **Rule:** Numeric quantities encode their unit in the name (`timeoutMs`) or, better, in a value-object type.
- **Defect prevented:** Unit-mismatch bugs (seconds vs milliseconds).
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-049 — no hard-coded secrets or credentials
- **Rule:** No secrets, tokens, keys, or connection strings in source; they come from a secret store/config at runtime.
- **Defect prevented:** Credential leakage through the repository.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-050 — no hard-coded environment URLs/ids
- **Rule:** Environment-specific URLs, account ids, and ARNs are configuration, not literals in code.
- **Defect prevented:** Code that only works in one environment or leaks infra identifiers.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-051 — boolean parameters avoided or named
- **Rule:** Avoid bare boolean flags in signatures; use named options or an enum so call sites are readable.
- **Defect prevented:** `doThing(true, false)` call sites whose meaning is opaque.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-052 — no duplicated literal lists
- **Rule:** A set of allowed values defined in more than one place is extracted to a single source of truth.
- **Defect prevented:** Lists drifting out of sync.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 6. File & folder layout

### FMT-053 — folder reflects the layer
- **Rule:** A file's folder matches its architectural layer (`domain/`, `application/`, `infrastructure/`, `presentation/`); no domain code under `infrastructure`.
- **Defect prevented:** Layer violations hidden by misplacement.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** architecture-review
- **Check:** judgment

### FMT-054 — one primary export per file
- **Rule:** A file exports one primary class/type (plus tightly-related helpers); unrelated exports get their own files.
- **Defect prevented:** Grab-bag files that are hard to find and cause wide diffs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-055 — tests live per the project's fixed convention
- **Rule:** Tests follow one location convention (co-located `__tests__` or mirrored `test/` tree) consistently across the repo.
- **Defect prevented:** Tests scattered and hard to locate/run.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-056 — feature/context folders are self-contained
- **Rule:** A feature/context folder holds its own layer sub-tree; unrelated features do not reach into each other's folders.
- **Defect prevented:** Cross-feature coupling that defeats isolation.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** architecture-review
- **Check:** judgment

### FMT-057 — index/barrel only where it adds value
- **Rule:** Add a barrel/index only to define a module's public surface, not reflexively per folder.
- **Defect prevented:** Barrel sprawl causing cycles and slow builds.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-058 — no orphan files
- **Rule:** Every source file is reachable from an entry point or a test; unreferenced files are removed.
- **Defect prevented:** Dead files masquerading as live code.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** code-review
- **Check:** judgment

### FMT-059 — generated files are marked and git-ignored
- **Rule:** Build output and generated code are ignored by VCS and clearly marked as generated when committed intentionally.
- **Defect prevented:** Hand-edits to generated files and noisy diffs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-060 — max file size is bounded
- **Rule:** Files exceeding a project-set line budget are flagged for splitting.
- **Defect prevented:** Monolithic files that resist review and navigation.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-061 — docs are Markdown only
- **Rule:** All documentation in the repo is `.md`; no binary/word-processor formats for text docs.
- **Defect prevented:** Undiffable, unsearchable documentation.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-062 — every folder that needs orientation has a README
- **Rule:** Non-trivial folders carry a `README.md` explaining their purpose and contents.
- **Defect prevented:** Undocumented trees that newcomers can't navigate.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

---

## 7. Formatting & tooling

### FMT-063 — one formatter, checked in CI
- **Rule:** Formatting is delegated to a single auto-formatter with committed config; CI fails on unformatted code.
- **Defect prevented:** Style debates and noisy whitespace diffs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-064 — one linter, zero warnings policy
- **Rule:** A linter with committed rules runs in CI; warnings are treated as errors or explicitly, individually suppressed with a reason.
- **Defect prevented:** Warning blindness where real issues hide among noise.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-065 — consistent indentation and width
- **Rule:** Indentation style/width and max line length are set once in config and applied everywhere.
- **Defect prevented:** Mixed tabs/spaces and reflow churn.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-066 — deterministic formatting config committed
- **Rule:** Formatter/linter/editor config lives in the repo so every contributor and CI produces identical output.
- **Defect prevented:** "Works on my machine" formatting differences.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-067 — strict compiler/type settings on
- **Rule:** The strictest reasonable compiler/type-checker settings are enabled (TS `strict`, Java warnings) and kept green.
- **Defect prevented:** Whole classes of type/null bugs slipping through.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-068 — no linter disables without a reason
- **Rule:** An inline lint/type suppression carries a short justification comment and is scoped as narrowly as possible.
- **Defect prevented:** Blanket suppressions that hide real defects.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-069 — consistent line endings and encoding
- **Rule:** Files use LF line endings and UTF-8, enforced by editor/VCS config.
- **Defect prevented:** Cross-platform diff noise and encoding corruption.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-070 — trailing whitespace and final newline normalized
- **Rule:** No trailing whitespace; files end with a single newline, enforced automatically.
- **Defect prevented:** Noisy diffs and tooling quirks.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-071 — formatting change is a standalone commit
- **Rule:** Bulk reformatting is committed separately from behavioural changes.
- **Defect prevented:** Real changes buried in a reformat diff, defeating review.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-072 — lockfiles committed and consistent
- **Rule:** Dependency lockfiles are committed and match the manifest; CI verifies consistency.
- **Defect prevented:** Non-reproducible builds and drift between environments.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

---

## 8. Dead code & hygiene

### FMT-073 — no unused variables, parameters, or fields
- **Rule:** Unused symbols are removed; the linter flags them.
- **Defect prevented:** Misleading code and hidden intent.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-074 — no unreachable code
- **Rule:** Code after a return/throw, or behind a permanently false condition, is removed.
- **Defect prevented:** Confusing dead branches.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-075 — no debug/print statements committed
- **Rule:** Ad-hoc `console.log`/`printStackTrace`/debug prints are removed before merge; use the logging port.
- **Defect prevented:** Noisy, unstructured, sometimes sensitive output in production.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-076 — no skipped/focused tests committed
- **Rule:** No `.only`/`.skip`/`@Disabled`-without-reason tests reach main; CI rejects them.
- **Defect prevented:** Silently disabled coverage and accidentally narrowed test runs.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-077 — no unused dependencies
- **Rule:** Declared dependencies that are never imported are removed; new imports are declared.
- **Defect prevented:** Bloated install size and phantom/undeclared dependencies.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-078 — no duplicated code blocks
- **Rule:** Copy-pasted blocks above a threshold are extracted to a shared function/type once a second use appears.
- **Defect prevented:** Fixes applied to one copy and not the others.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-079 — no dead feature flags
- **Rule:** Flags for fully shipped or abandoned features are removed along with their dead branches.
- **Defect prevented:** Accumulating flag debt and confusing conditional paths.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-080 — consistent null/absence representation
- **Rule:** The project picks one way to represent absence (option type / nullable) and applies it consistently at boundaries.
- **Defect prevented:** Mixed null/undefined/empty conventions causing edge-case bugs.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-081 — no swallowed promises / ignored futures
- **Rule:** Every async result is awaited or explicitly handled; floating promises/ignored futures are build failures.
- **Defect prevented:** Silent unhandled rejections and lost work.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-082 — consistent error-throwing style
- **Rule:** Errors are thrown as typed error objects, never raw strings or numbers.
- **Defect prevented:** Un-catchable, un-inspectable failures.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-083 — public API surface is intentional
- **Rule:** Symbols are private/internal by default and made public only deliberately.
- **Defect prevented:** Accidental API that consumers depend on and that then can't change.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-084 — consistent async style
- **Rule:** The project uses one async idiom (async/await, reactive) consistently within a layer, not a mix.
- **Defect prevented:** Hard-to-follow control flow and subtle ordering bugs.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-085 — no shadowing of outer names
- **Rule:** Inner scopes do not shadow outer variable/parameter names.
- **Defect prevented:** Reading/assigning the wrong variable.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-086 — early return over deep nesting
- **Rule:** Guard clauses and early returns are preferred over deep `if` nesting.
- **Defect prevented:** Arrow-code that hides the happy path and edge cases.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-087 — function length and parameter count bounded
- **Rule:** Functions over a set length or parameter count are flagged for decomposition or an input object.
- **Defect prevented:** Untestable, hard-to-read mega-functions.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-088 — consistent export style
- **Rule:** The project uses one export convention (named vs default) consistently; prefer named exports for discoverability.
- **Defect prevented:** Rename drift and inconsistent import sites.
- **Severity:** Hardening
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** mechanical

### FMT-089 — no environment branching in committed code paths
- **Rule:** No `if (process.env.NODE_ENV === ...)` style branching in business code; environment differences are injected (see `ARC-118`).
- **Defect prevented:** Behaviour that only manifests in one stage.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-090 — committed files pass the full check suite
- **Rule:** No file is merged that fails format, lint, type-check, or the test gate; green-before-merge is mandatory.
- **Defect prevented:** A broken main branch blocking everyone.
- **Severity:** Blocking
- **Enabled:** true
- **Isolatable:** false
- **Enforced at:** merge-gate
- **Check:** mechanical

### FMT-091 — TypeScript: generic array types
- **Rule:** In TS, array types use the generic form `Array<T>` / `ReadonlyArray<T>`, never the bracket form `T[]` / `readonly T[]` — including nested and union element types.
- **Defect prevented:** Two array syntaxes drifting across the codebase; harder scanning and needless diff noise.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-092 — always brace a control-flow body
- **Rule:** Every `if` / `else` / `for` / `while` body is a brace block with the statement on its own line. A brace-less body (`if (x) doThing();`) or same-line body is forbidden — write `if (x) {` newline `doThing();` newline `}`.
- **Defect prevented:** The goto-fail class of bug — a second statement appended to a brace-less branch silently falls outside the condition.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical

### FMT-093 — names carry their role, not a bare type-noun
- **Rule:** A field, parameter, or variable is named for the role it plays, not shortened to a bare generic noun of its type. Prefer `vendorPipelineResolver` (or the fuller `directDebitVendorPipelineResolver` where context demands it) over `resolver`; `command` over `cmd`; `properties` over `props`. Abbreviations are already barred by [`FMT-007`](#fmt-007--no-abbreviations-that-arent-domain-terms); this rule bars the *under-specified generic* name.
- **Defect prevented:** Two `resolver`s in one constructor, ambiguous call sites, and names that force the reader back to the type to learn intent.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** code-review
- **Check:** judgment

### FMT-094 — TypeScript: one type declaration per file
- **Rule:** In TS (Express+TS and Nest+TS), one top-level type declaration per file — a class, enum, or interface each lives in its own file, mirroring the Java one-public-type-per-file convention. Tightens [`FMT-054`](#fmt-054--one-primary-export-per-file) by removing the "tightly-related helper" carve-out for these first-class declarations.
- **Defect prevented:** Grab-bag modules mixing a class, its enum, and its interface — hard to locate, and wide diffs when any one changes.
- **Severity:** Should-fix
- **Enabled:** true
- **Isolatable:** true
- **Enforced at:** pre-commit
- **Check:** mechanical
