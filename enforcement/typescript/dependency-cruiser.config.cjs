/**
 * dependency-cruiser config — TypeScript vector of the Pipeline Rules enforcement layer.
 *
 * Enforces the mechanical DDD layering / import rules from the catalogue:
 *   ARC-002  dependencies point inward only
 *   ARC-003  domain knows no infrastructure
 *   ARC-004  application knows no infrastructure implementation
 *   ARC-005  presentation knows no infrastructure implementation
 *   ARC-010  framework/SDK types stay at the edge
 *   ARC-118  no if(env) branching in domain/application   (token heuristic — see note)
 *   ARC-135  consume shared modules via their published surface only
 *   FMT-021  no deep relative imports
 *   FMT-022  relative imports only within a leaf module
 *   FMT-023  no circular imports
 *   FMT-024  import from published entry points, not internals
 *   FMT-027  no wildcard/star imports  (partial — see note)
 *
 * ADOPT: adjust the four layer globs below to your repo, then:
 *   npx depcruise src --config enforcement/typescript/dependency-cruiser.config.cjs
 *
 * Layer convention assumed (change to match your tree):
 *   src/**\/domain/**          src/**\/application/**
 *   src/**\/infrastructure/**  src/**\/presentation/**
 */

const DOMAIN = "^(src/.*/)?domain/";
const APPLICATION = "^(src/.*/)?application/";
const INFRA = "^(src/.*/)?infrastructure/";
const PRESENTATION = "^(src/.*/)?presentation/";

module.exports = {
  forbidden: [
    // ARC-003 — domain must not import application / infrastructure / presentation.
    {
      name: "arc-003-domain-knows-no-infra",
      comment: "ARC-003: the domain layer imports only itself + shared kernel.",
      severity: "error",
      from: { path: DOMAIN },
      to: { path: [APPLICATION, INFRA, PRESENTATION] },
    },
    // ARC-004 — application must not import infrastructure or presentation (ports only, inward).
    {
      name: "arc-004-application-knows-no-infra",
      comment: "ARC-004 + ARC-002: application depends on domain (ports), never on infra/presentation.",
      severity: "error",
      from: { path: APPLICATION },
      to: { path: [INFRA, PRESENTATION] },
    },
    // ARC-005 — presentation must not import infrastructure implementations directly.
    {
      name: "arc-005-presentation-knows-no-infra-impl",
      comment: "ARC-005: presentation talks to application/domain, not concrete infrastructure.",
      severity: "error",
      from: { path: PRESENTATION },
      to: { path: [INFRA] },
    },
    // ARC-002 — inward-only: nothing below infrastructure may reach a more-outward layer.
    // (Covered by the three rules above; kept explicit for the reviewer's grep.)

    // ARC-010 — framework/cloud SDK types only inside infrastructure.
    // Adjust the module list to your stack (aws-sdk, express, @nestjs, typeorm, prisma, ...).
    {
      name: "arc-010-framework-types-at-the-edge",
      comment: "ARC-010: vendor/framework SDKs are an infrastructure concern only.",
      severity: "error",
      from: { path: [DOMAIN, APPLICATION] },
      to: {
        path: "node_modules",
        pathNot:
          "node_modules/(tslib|type-fest|zod|date-fns|decimal\\.js|uuid|@your-org/.*-contracts)",
        // NOTE: allow-list your pure/domain-safe deps above; everything else is edge-only.
      },
    },

    // FMT-023 — no circular dependencies.
    {
      name: "fmt-023-no-circular",
      comment: "FMT-023: cycles make layering unprovable and refactors unsafe.",
      severity: "error",
      from: {},
      to: { circular: true },
    },

    // FMT-021 / FMT-022 — no deep relative imports across module boundaries.
    {
      name: "fmt-021-no-deep-relative-imports",
      comment:
        "FMT-021/FMT-022: '../../..' reaches across boundaries; use path aliases or the package entry point.",
      severity: "error",
      from: {},
      to: { path: "\\.\\./\\.\\./\\.\\." },
    },

    // FMT-024 / ARC-135 — consume shared modules via their published entry point, not internals.
    // Rewrite '@your-org' to your scope; forbids reaching into a package's dist/src internals.
    {
      name: "fmt-024-arc-135-published-surface-only",
      comment:
        "FMT-024/ARC-135: import '@your-org/pkg', never '@your-org/pkg/dist/...' or '/src/...'.",
      severity: "error",
      from: {},
      to: { path: "node_modules/@your-org/[^/]+/(dist|src|lib)/" },
    },

    // ARC-118 — no if(env) branching in domain/application.
    // NOTE: dependency-cruiser inspects the module graph, not statement bodies, so it can only
    // flag the *import* of an env/config module into domain/application. True statement-level
    // detection lives in ESLint (no-restricted-syntax) / the traceability review. This catches
    // the common case: pulling process.env or a config singleton into the core.
    {
      name: "arc-118-no-env-in-core",
      comment: "ARC-118 (partial): domain/application must not import env/config access modules.",
      severity: "error",
      from: { path: [DOMAIN, APPLICATION] },
      to: { path: "(^|/)(config|env|process-env|dotenv)(/|\\.|$)" },
    },
  ],

  options: {
    doNotFollow: { path: "node_modules", dependencyTypes: ["npm", "npm-dev", "npm-optional"] },
    tsPreCompilationDeps: true,
    // FMT-027 (no wildcard imports) is enforced in ESLint; dependency-cruiser sees resolved
    // modules, not the import syntax, so it cannot see `import * as x`.
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require"] },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
