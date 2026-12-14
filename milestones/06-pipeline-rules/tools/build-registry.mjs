#!/usr/bin/env node
/**
 * build-registry.mjs — regenerates registry.json from rules/*.md (the source of truth).
 * Dependency-free (Node 18+).
 *
 * Each rule's `earliest_milestone` (FW-DEC-05) is the first milestone at which the rule can be
 * evaluated. It is derived from `Enforced at` via EARLIEST_BY_ENFORCED_AT, unless the rule carries
 * an explicit `- **Earliest milestone:** N` line, which wins.
 *
 * Run (from the framework root):
 *   node milestones/06-pipeline-rules/tools/build-registry.mjs [--version YYYY-MM-DD] [--check]
 * --check exits non-zero if registry.json is out of date instead of writing it.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = join(ROOT, "registry.json");

// Area order is the registry order.
const AREAS = [
  { prefix: "REQ", area: "Requirements", file: "rules/requirements.md" },
  { prefix: "DSN", area: "System Design", file: "rules/system-design.md" },
  { prefix: "DOC", area: "Documentation", file: "rules/documentation.md" },
  { prefix: "ARC", area: "Architecture", file: "rules/architecture.md" },
  { prefix: "TST", area: "Testing", file: "rules/testing.md" },
  { prefix: "FMT", area: "Project Formatting", file: "rules/formatting.md" },
  { prefix: "ISO", area: "Feature Isolation", file: "rules/feature-isolation.md" },
];

// Code-facing review points can only run once code exists — Milestone 5 (tests, then implementation).
// Two points sit outside the host milestone ladder (FW-DEC-14): "framework" rules are checked in the
// framework's own release, never in a host run; "post-launch" rules are checked after shipping.
const EARLIEST_BY_ENFORCED_AT = {
  "run-start": 0,
  "framework-release": "framework",
  "post-launch-review": "post-launch",
  "requirements-review": 1,
  "design-review": 2,
  "architecture-review": 3,
  "documentation-review": 4,
  "code-review": 5,
  "pre-commit": 5,
  "pre-push": 5,
  "merge-gate": 5,
};

const FIELD = /^- \*\*([A-Za-z ]+):\*\*\s*(.*)$/;
const HEADING = /^### ([A-Z]{3}-\d{3}) — (.+)$/;

function parseArea({ prefix, area, file }) {
  const rules = [];
  let current = null;
  for (const line of readFileSync(join(ROOT, file), "utf8").split("\n")) {
    const h = line.match(HEADING);
    if (h) {
      current = { id: h[1], title: h[2].trim(), fields: {} };
      rules.push(current);
      continue;
    }
    const f = current && line.match(FIELD);
    if (f) current.fields[f[1]] = f[2].trim();
  }
  return rules.map(({ id, title, fields }) => {
    const enforcedAt = fields["Enforced at"];
    const earliest = fields["Earliest milestone"]
      ? Number(fields["Earliest milestone"])
      : EARLIEST_BY_ENFORCED_AT[enforcedAt];
    if (!id.startsWith(prefix)) throw new Error(`${file}: ${id} does not match prefix ${prefix}`);
    if (earliest === undefined) throw new Error(`${id}: cannot derive earliest milestone from "${enforcedAt}"`);
    return {
      id,
      area,
      prefix,
      title,
      severity: fields["Severity"],
      enabled: fields["Enabled"] === "true",
      isolatable: fields["Isolatable"] === "true",
      check: fields["Check"],
      enforced_at: enforcedAt,
      earliest_milestone: earliest,
    };
  });
}

function build(version) {
  const rules = AREAS.flatMap(parseArea);
  const count = (pred) => rules.filter(pred).length;
  return {
    version,
    source: "rules/*.md (authoritative)",
    totals: {
      rules: rules.length,
      mechanical: count((r) => r.check === "mechanical"),
      judgment: count((r) => r.check === "judgment"),
      by_severity: {
        Blocking: count((r) => r.severity === "Blocking"),
        "Should-fix": count((r) => r.severity === "Should-fix"),
        Hardening: count((r) => r.severity === "Hardening"),
      },
      isolatable: count((r) => r.isolatable),
    },
    rules,
  };
}

const MILESTONE_NAMES = {
  0: "Run start (Orchestrator)",
  1: "Requirements Compliance",
  2: "System Design",
  3: "Architecture",
  4: "Documentation Maintenance",
  5: "Testing",
  framework: "Framework release — not a host gate",
  "post-launch": "After launch — not a milestone gate",
};
// Ladder positions first (numeric), then the off-ladder points.
const milestoneOrder = (m) => (typeof m === "number" ? m : m === "post-launch" ? 100 : 101);

function renderMarkdown({ version, totals, rules }) {
  const stat = (rs) => {
    const n = (pred) => rs.filter(pred).length;
    return [
      rs.length,
      n((r) => r.severity === "Blocking"),
      n((r) => r.severity === "Should-fix"),
      n((r) => r.severity === "Hardening"),
      n((r) => r.isolatable),
      n((r) => r.check === "mechanical"),
      n((r) => r.check === "judgment"),
    ];
  };
  const out = [
    "> **Status:** the machine-navigable index of the whole rule catalogue — the Orchestrator reads this (and `registry.json`) to know which rules are active and which are machine-checkable.",
    `> **Last updated at:** ${version} · **Authority:** the per-area files under [\`rules/\`](./rules/) are the source of truth; this registry + [\`registry.json\`](./registry.json) are generated from them by [\`tools/build-registry.mjs\`](./tools/build-registry.mjs) — never edit by hand.`,
    "",
    "# Pipeline Rules — Registry",
    "",
    `**${totals.rules} rules** across ${AREAS.length} areas. **Check** = how a rule is verified: \`mechanical\` (a validator/linter/CI can decide it) or \`judgment\` (only an AI reviewer or human can). The mechanical subset is what the enforcement layer wires to pre-commit + CI; the judgment subset is what the \`cl-pipeline\` skill loads for the AI to consult. **Earliest** = the first milestone at which the rule can be evaluated (FW-DEC-05).`,
    "",
    "## Totals",
    "",
    "| Area | Prefix | File | Rules | Blocking | Should-fix | Hardening | Isolatable | Mechanical | Judgment |",
    "|------|--------|------|------:|---------:|-----------:|----------:|-----------:|-----------:|---------:|",
  ];
  for (const a of AREAS) {
    const s = stat(rules.filter((r) => r.prefix === a.prefix));
    out.push(`| ${a.area} | \`${a.prefix}-\` | [\`${a.file}\`](./${a.file}) | ${s.join(" | ")} |`);
  }
  out.push(`| **All** | | | ${stat(rules).map((v) => `**${v}**`).join(" | ")} |`);
  out.push(
    "",
    "- **Severity** — `Blocking` fails the gate; `Should-fix` must be fixed or waived; `Hardening` is advisory.",
    "- **Isolatable** — `true` = can be toggled off independently in a `pipeline.profile`; `false` = core, disable the whole area or nothing.",
    "- **Check** — `mechanical` = enforced deterministically (see [`../06-pipeline-rules`](./) enforcement layer); `judgment` = consulted by the AI via the `cl-pipeline` skill.",
    "",
    "## By earliest milestone",
    "",
    "| Earliest milestone | Rules | Blocking | Should-fix | Hardening | Isolatable | Mechanical | Judgment |",
    "|--------------------|------:|---------:|-----------:|----------:|-----------:|-----------:|---------:|",
  );
  for (const m of [...new Set(rules.map((r) => r.earliest_milestone))].sort((a, b) => milestoneOrder(a) - milestoneOrder(b))) {
    const s = stat(rules.filter((r) => r.earliest_milestone === m));
    out.push(`| ${typeof m === "number" ? `${m} · ` : ""}${MILESTONE_NAMES[m] ?? m} | ${s.join(" | ")} |`);
  }
  for (const a of AREAS) {
    const rs = rules.filter((r) => r.prefix === a.prefix);
    out.push(
      "",
      `## ${a.area} (\`${a.prefix}-\`) — ${rs.length} rules`,
      "",
      "| ID | Rule | Severity | Enabled | Isolatable | Check | Enforced at | Earliest |",
      "|----|------|----------|---------|------------|-------|-------------|:--------:|",
      ...rs.map(
        (r) =>
          `| \`${r.id}\` | ${r.title} | ${r.severity} | ${r.enabled} | ${r.isolatable} | ${r.check} | ${r.enforced_at} | ${r.earliest_milestone} |`,
      ),
    );
  }
  return out.join("\n") + "\n";
}

const REGISTRY_MD = join(ROOT, "REGISTRY.md");
const args = process.argv.slice(2);
const current = JSON.parse(readFileSync(REGISTRY, "utf8"));
const vi = args.indexOf("--version");
const version = vi !== -1 ? args[vi + 1] : current.version;
const next = build(version);

if (args.includes("--check")) {
  const expected = build(current.version);
  const stale =
    JSON.stringify(expected, null, 2) + "\n" !== readFileSync(REGISTRY, "utf8") ||
    renderMarkdown(expected) !== readFileSync(REGISTRY_MD, "utf8");
  console.log(stale ? "registry is OUT OF DATE — re-run build-registry.mjs" : "registry.json + REGISTRY.md are current");
  process.exit(stale ? 1 : 0);
}
writeFileSync(REGISTRY, JSON.stringify(next, null, 2) + "\n");
writeFileSync(REGISTRY_MD, renderMarkdown(next));
console.log(`registry.json + REGISTRY.md written — ${next.totals.rules} rules, version ${version}`);
