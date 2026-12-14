#!/usr/bin/env node
/**
 * check-secrets.mjs — regex scan for hard-coded secrets. Dependency-free (Node 18+).
 *
 * Enforces (PARTIALLY):
 *   FMT-049  no hard-coded secrets or credentials
 *
 * HONEST LIMITS: a regex scan catches the common, high-signal shapes (AWS keys, private key
 * blocks, bearer tokens, connection strings with inline passwords, long base64/hex blobs
 * assigned to secret-named vars). It WILL miss cleverly-split or encoded secrets and WILL
 * occasionally false-positive on fixtures/tests. For real coverage add a dedicated tool
 * (gitleaks / trufflehog) in CI — this checker is the fast pre-commit tripwire, not the proof.
 *
 * Run: node enforcement/checkers/check-secrets.mjs
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const CONFIG = {
  scanPaths: ["src", "config", "."],
  ignoreDirs: ["node_modules", "dist", "build", ".git", "coverage", "target", ".next", "test-fixtures"],
  scanExtensions: [".ts", ".tsx", ".js", ".mjs", ".cjs", ".java", ".py", ".go", ".yml", ".yaml", ".env", ".json", ".properties"],
  // High-signal patterns. Each: [ruleNote, regex].
  patterns: [
    ["AWS access key id", /\bAKIA[0-9A-Z]{16}\b/],
    ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
    ["Bearer/JWT-ish token literal", /\b(?:bearer\s+)?eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/i],
    ["Password in connection string", /:\/\/[^:@\s/]+:[^@\s/]{6,}@/],
    ["Secret-named var with long literal", /\b(secret|passwd|password|api[_-]?key|token|private[_-]?key)\b\s*[:=]\s*['"][A-Za-z0-9/+_=-]{16,}['"]/i],
    ["Slack token", /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/],
    ["Generic hex/base64 blob assigned to key", /\b[A-Za-z0-9_]*key[A-Za-z0-9_]*\s*[:=]\s*['"][A-Fa-f0-9]{32,}['"]/],
  ],
  // Lines containing any of these are treated as intentional placeholders (skipped).
  allowMarkers: ["EXAMPLE", "PLACEHOLDER", "dummy", "changeme", "<your-", "{{", "test-key", "fake"],
};

function walk(paths) {
  const files = [];
  const visit = (p) => {
    if (!existsSync(p)) return;
    const st = statSync(p);
    if (st.isDirectory()) {
      if (CONFIG.ignoreDirs.includes(p.split("/").pop())) return;
      for (const e of readdirSync(p)) visit(join(p, e));
    } else if (CONFIG.scanExtensions.includes(extname(p)) || p.endsWith(".env")) {
      files.push(p);
    }
  };
  for (const p of paths) visit(p);
  return [...new Set(files)];
}

const hits = [];
for (const f of walk(CONFIG.scanPaths)) {
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (CONFIG.allowMarkers.some((m) => line.includes(m))) return;
    for (const [note, re] of CONFIG.patterns) {
      if (re.test(line)) hits.push(`FMT-049  ${f}:${i + 1}  possible ${note}`);
    }
  });
}

if (hits.length) {
  console.error(`check-secrets: ${hits.length} possible hard-coded secret(s) (FMT-049):`);
  for (const h of hits) console.error("  - " + h);
  console.error("\nReview each. If a match is an intentional placeholder, add an allow-marker or move it to a secrets manager.");
  process.exit(1);
}
console.log("check-secrets: OK — no high-signal secret patterns found (regex scan; not a proof — see file header).");
