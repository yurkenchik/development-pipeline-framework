/**
 * ESLint (classic config, .cjs for portability across toolchains) — TypeScript vector.
 *
 * Enforces the mechanical formatting / safety rules from the catalogue:
 *   ARC-158  no `any` across a port                 -> @typescript-eslint/no-explicit-any
 *   FMT-011  type/class names PascalCase             -> naming-convention
 *   FMT-012  functions/variables camelCase           -> naming-convention
 *   FMT-013  value objects carry a suffix            -> naming-convention (partial, see note)
 *   FMT-014  repositories named *Repository          -> naming-convention (partial)
 *   FMT-017  commands/DTOs suffixed clearly          -> naming-convention (partial)
 *   FMT-018  no Hungarian/type-encoding prefixes     -> naming-convention
 *   FMT-025  ordered, grouped imports                -> import/order
 *   FMT-026  no unused imports                       -> no-unused-vars / unused-imports
 *   FMT-027  no wildcard/star imports                -> no-restricted-syntax
 *   FMT-037  no commented-out code                   -> no-warning-comments (partial, see note)
 *   FMT-043  no magic numbers                        -> no-magic-numbers
 *   FMT-044  no magic strings for keys/statuses      -> partial; see note
 *   FMT-073  no unused variables/params/fields       -> no-unused-vars
 *   FMT-074  no unreachable code                     -> no-unreachable
 *   FMT-075  no debug/print statements               -> no-console
 *   FMT-081  no floating promises                    -> @typescript-eslint/no-floating-promises
 *   FMT-085  no shadowing                            -> @typescript-eslint/no-shadow
 *   FMT-091  generic array types Array<T>            -> @typescript-eslint/array-type
 *   FMT-092  always brace a control-flow body        -> curly + brace-style + nonblock-statement-body-position
 *   FMT-094  one type per file (classes)             -> max-classes-per-file (enum/interface via checker)
 *   ARC-118  no if(env) in core                      -> no-restricted-syntax (see note)
 *
 * Requires: eslint, @typescript-eslint/{parser,eslint-plugin}, eslint-plugin-import.
 * Run: npx eslint "src/**\/*.ts"
 */

module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: { project: ["./tsconfig.json"], sourceType: "module" },
  plugins: ["@typescript-eslint", "import"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:@typescript-eslint/recommended-requiring-type-checking",
  ],
  rules: {
    // ARC-158
    "@typescript-eslint/no-explicit-any": "error",
    // FMT-073 / FMT-026
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    // FMT-074
    "no-unreachable": "error",
    // FMT-075
    "no-console": "error",
    // FMT-081
    "@typescript-eslint/no-floating-promises": "error",
    // FMT-085
    "@typescript-eslint/no-shadow": "error",
    // FMT-043 — ignore -1,0,1,2 and array indices to cut false positives; tune per repo.
    "no-magic-numbers": [
      "warn",
      { ignore: [-1, 0, 1, 2], ignoreArrayIndexes: true, enforceConst: true, detectObjects: false },
    ],
    // FMT-025
    "import/order": [
      "warn",
      { "newlines-between": "always", groups: ["builtin", "external", "internal", ["parent", "sibling", "index"]] },
    ],
    // FMT-011 / FMT-012 / FMT-018 / FMT-013 / FMT-014 / FMT-017
    // NOTE: ESLint naming-convention keys off selectors, not domain roles, so *Repository /
    // *Command / *.vo suffix rules (FMT-013/014/017) are only partially expressible here —
    // the reliable form is the ARC/FMT review + optional custom rule. What IS enforced:
    "@typescript-eslint/naming-convention": [
      "error",
      { selector: "typeLike", format: ["PascalCase"] },                 // FMT-011
      { selector: "variableLike", format: ["camelCase", "UPPER_CASE", "PascalCase"], leadingUnderscore: "allow" }, // FMT-012
      { selector: "function", format: ["camelCase", "PascalCase"] },    // FMT-012
      { selector: "memberLike", modifiers: ["private"], format: ["camelCase"], leadingUnderscore: "allow" },
      // FMT-018 — forbid type-encoding prefixes like I* on interfaces / T* on type params
      { selector: "interface", format: ["PascalCase"], custom: { regex: "^I[A-Z]", match: false } },
      { selector: "typeParameter", format: ["PascalCase"], custom: { regex: "^T[A-Z]", match: false } },
    ],
    // FMT-027 (no wildcard imports) + ARC-118 (no env access in core — see override below)
    "no-restricted-syntax": [
      "error",
      { selector: "ImportNamespaceSpecifier", message: "FMT-027: no `import * as x` — import named bindings." },
    ],
    // FMT-037 — commented-out code can't be perfectly detected; flag stale markers instead.
    "no-warning-comments": ["warn", { terms: ["todo", "fixme", "xxx"], location: "anywhere" }],
    // FMT-091 — generic array types Array<T>/ReadonlyArray<T>, never T[]/readonly T[].
    "@typescript-eslint/array-type": ["error", { default: "generic", readonly: "generic" }],
    // FMT-092 — always brace a control-flow body (no brace-less/same-line body).
    curly: ["error", "all"],
    "brace-style": ["error", "1tbs", { allowSingleLine: false }],
    "nonblock-statement-body-position": ["error", "below"],
    // FMT-094 — one type declaration per file. Classes enforced here; enum/interface
    // separation needs the one-type checker (a single stock ESLint rule can't see it).
    "max-classes-per-file": ["error", 1],
  },
  overrides: [
    {
      // ARC-118 — the core layers must not read process.env or branch on environment.
      // Scoped so infrastructure/composition-root may still read env.
      files: ["**/domain/**/*.ts", "**/application/**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          "error",
          { selector: "ImportNamespaceSpecifier", message: "FMT-027: no `import * as x`." },
          {
            selector: "MemberExpression[object.object.name='process'][object.property.name='env']",
            message: "ARC-118: no process.env in domain/application — inject configuration instead.",
          },
        ],
        "no-console": "error",
      },
    },
    {
      // FMT-013/014/017 — role suffixes, enforced only in the layer where the role lives.
      files: ["**/domain/**/repositories/**/*.ts"],
      rules: {
        "@typescript-eslint/naming-convention": [
          "error",
          { selector: "interface", format: ["PascalCase"], suffix: ["Repository", "RepositoryPort"] }, // FMT-014
        ],
      },
    },
  ],
};
