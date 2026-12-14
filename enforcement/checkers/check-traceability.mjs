#!/usr/bin/env node
/**
 * check-traceability.mjs — requirement -> code -> test traceability gate.
 * Dependency-free (Node 18+). Part of the Pipeline Rules enforcement layer.
 *
 * Enforces:
 *   REQ-011  every requirement has an identification code
 *   REQ-013  IDs are zero-padded to a fixed width
 *   REQ-060  code implementing a requirement is annotated with its ID
 *   REQ-065  annotation uses the canonical ID, verbatim
 *   REQ-067  trace is greppable
 *   FMT-031  every requirement has an identification code
 *   FMT-032  implementing code is annotated with its requirement id
 *   FMT-033  every test names its requirement/test id
 *   TST-021  traceability is greppable both ways
 *
 * What it does:
 *   1. Scans the requirements doc(s) for declared requirement IDs.
 *   2. Scans source files for those IDs in comments  (REQ-060/FMT-032).
 *   3. Scans test files for those IDs               (FMT-033/TST-021).
 *   4. Flags malformed (non-zero-padded) IDs        (REQ-013).
 *   5. Flags code annotations referencing an ID that is not declared (REQ-065 — reverse trace).
 *   Exits non-zero (=> fails pre-commit / CI) if any requirement is untraced.
 *
 * ADOPT: edit CONFIG below (or pass --config path/to/traceability.config.json).
 * Run: node enforcement/checkers/check-traceability.mjs
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const DEFAULT_CONFIG = {
  // Where requirements are declared (files or directories).
  requirementsPaths: ["docs/designs"],
  // Where implementation lives.
  sourcePaths: ["src"],
  // Where tests live (subset of source is fine; test files are matched by testFilePattern).
  testPaths: ["src", "test", "tests"],
  // Canonical requirement ID: FEATURE-(BR|FR)-NN  e.g. PAY-BR-01, ORD-FR-12.
  idPattern: "\\b([A-Z]{2,6})-(BR|FR)-(\\d{2,})\\b",
  // Zero-pad width required for the numeric suffix (REQ-013).
  zeroPadWidth: 2,
  // File extensions considered "source"/"test".
  sourceExtensions: [".ts", ".tsx", ".js", ".mjs", ".java", ".kt", ".py", ".go"],
  requirementExtensions: [".md"],
  testFilePattern: "(\\.spec\\.|\\.test\\.|_test\\.|Test\\.|/tests?/)",
  ignoreDirs: ["node_modules", "dist", "build", ".git", "coverage", "target", ".next"],
  // A requirement only needs a test if it is not marked out-of-scope in its doc line.
  outOfScopeMarker: "out-of-scope",
};

function loadConfig() {
  const i = process.argv.indexOf("--config");
  if (i !== -1 && process.argv[i + 1]) {
    return { ...DEFAULT_CONFIG, ...JSON.parse(readFileSync(process.argv[i + 1], "utf8")) };
  }
  if (existsSync("traceability.config.json")) {
    return { ...DEFAULT_CONFIG, ...JSON.parse(readFileSync("traceability.config.json", "utf8")) };
  }
  return DEFAULT_CONFIG;
}

function walk(paths, exts, cfg, matchTest = null) {
  const files = [];
  const seen = new Set();
  const visit = (p) => {
    if (!existsSync(p)) return;
    const st = statSync(p);
    if (st.isDirectory()) {
      if (cfg.ignoreDirs.includes(p.split("/").pop())) return;
      for (const e of readdirSync(p)) visit(join(p, e));
    } else {
      if (seen.has(p)) return;
      if (!exts.includes(extname(p))) return;
      if (matchTest === true && !new RegExp(cfg.testFilePattern).test(p)) return;
      if (matchTest === false && new RegExp(cfg.testFilePattern).test(p)) return;
      seen.add(p);
      files.push(p);
    }
  };
  for (const p of paths) visit(p);
  return files;
}

function collectIds(files, re) {
  const map = new Map(); // id -> Set(files)
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    let m;
    const r = new RegExp(re, "g");
    while ((m = r.exec(text)) !== null) {
      const id = m[0];
      if (!map.has(id)) map.set(id, new Set());
      map.get(id).add(f);
    }
  }
  return map;
}

function main() {
  const cfg = loadConfig();
  const re = cfg.idPattern;
  const violations = [];

  const reqFiles = walk(cfg.requirementsPaths, cfg.requirementExtensions, cfg);
  const srcFiles = walk(cfg.sourcePaths, cfg.sourceExtensions, cfg, false);
  const testFiles = walk(cfg.testPaths, cfg.sourceExtensions, cfg, true);

  const declared = collectIds(reqFiles, re);
  const inCode = collectIds(srcFiles, re);
  const inTests = collectIds(testFiles, re);

  if (declared.size === 0) {
    console.error("check-traceability: no requirement IDs found in", cfg.requirementsPaths.join(", "));
    console.error("  -> REQ-011/FMT-031: requirements must declare an identification code.");
    process.exit(2);
  }

  // Forward trace: every declared requirement -> code + test.
  for (const id of declared.keys()) {
    // REQ-013 — zero-padding.
    const num = id.split("-").pop();
    if (num.length < cfg.zeroPadWidth) {
      violations.push(`REQ-013  ${id}: numeric suffix not zero-padded to width ${cfg.zeroPadWidth}.`);
    }
    if (!inCode.has(id)) {
      violations.push(`REQ-060/FMT-032  ${id}: declared but never annotated in source code.`);
    }
    if (!inTests.has(id)) {
      violations.push(`FMT-033/TST-021  ${id}: declared but no test references it.`);
    }
  }

  // Reverse trace: any ID referenced in code/tests must be declared (REQ-065).
  for (const [id, files] of [...inCode, ...inTests]) {
    if (!declared.has(id)) {
      violations.push(`REQ-065  ${id}: referenced in ${[...files][0]} but not declared in any requirements doc.`);
    }
  }

  const total = declared.size;
  const traced = [...declared.keys()].filter((id) => inCode.has(id) && inTests.has(id)).length;
  console.log(`check-traceability: ${traced}/${total} requirements fully traced (code + test).`);

  if (violations.length) {
    console.error(`\n${violations.length} traceability violation(s):`);
    for (const v of violations.sort()) console.error("  - " + v);
    process.exit(1);
  }
  console.log("check-traceability: OK — REQ/FMT/TST traceability rules satisfied.");
}

main();
