import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { CommandResult } from '../../domain/CommandResult.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import { scopeOf } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { ContextInventory } from './architecture/ContextInventory.ts';
import type { InventoryRow } from './architecture/InventoryRow.ts';
import { GlobPattern } from '../../domain/GlobPattern.ts';
import { HOST_TOOL_CONSTRAINTS } from '../../domain/HostToolConstraints.ts';
import { ArchitectureDocument } from './architecture/ArchitectureDocument.ts';
import { DocsTree } from './docs/DocsTree.ts';
import { HostToolEvaluator } from './HostToolEvaluator.ts';

const SHOWN = 12;
const LAYERS: ReadonlyArray<string> = ['domain', 'application', 'infrastructure', 'presentation'];
const MESSAGE_TRIGGER = /message|queue|event|topic/i;
const GENERIC_REPOSITORY = /^(Generic|Base|Crud)\w*Repository\b|Repository</;

type DocCheck = (doc: ArchitectureDocument, path: string) => Array<string>;

// VAL-FR-06 / VAL-FR-07 — the Milestone 3 checks a script can decide (slice V3, architecture half): the architecture doc's
// entries (evidence), the host's own tools (OP-V1) and the vendor-name scan (AR-11). What each leaves to judgment is named in
// milestones/03-architecture/CONSTRAINTS.md (OP-V3).
export class ArchitectureEvaluators {
    private readonly runs = new Map<string, CommandResult>();

    public all(): ReadonlyArray<CheckEvaluator> {
        return [
            this.evidence('AR-01', (doc) => this.layers(doc)),
            new HostToolEvaluator('AR-01', this.runs),
            this.evidence('AR-02', (doc) => this.contracts(doc)),
            this.evidence('AR-03', (doc) => this.forEach(doc, (inventory) => this.ports(inventory))),
            new HostToolEvaluator('AR-03', this.runs),
            this.evidence('AR-04', (doc) => this.forEach(doc, (inventory) => this.capabilities(inventory))),
            ...HOST_TOOL_CONSTRAINTS.filter((entry) => !['AR-01', 'AR-03'].includes(entry.id) && entry.id.startsWith('AR-')).map((entry) => new HostToolEvaluator(entry.id, this.runs)),
            this.evidence('AR-06', (doc) => this.forEach(doc, (inventory) => this.transactions(inventory))),
            this.evidence('AR-07', (doc) => this.forEach(doc, (inventory) => this.retrySafety(inventory))),
            this.evidence('AR-08', (doc) => this.compositionRoots(doc)),
            this.evidence('AR-09', (doc) => this.security(doc)),
            { constraintId: 'AR-11', kind: 'mechanical' as CheckKind, evaluate: (context: EvaluationContext): KindResult => this.vendorScan(context) },
            this.evidence('AR-12', (doc) => this.boundaries(doc)),
            this.evidence('AR-15', (doc) => this.forEach(doc, (inventory) => this.repositories(inventory))),
        ];
    }

    // VAL-FR-06 · AR-01 — every context lists the four layers and has its §2 inventory block; every block is a mapped context.
    private layers(doc: ArchitectureDocument): Array<string> {
        if (doc.contextMap.length === 0) {
            return ['the context map lists no context'];
        }
        const problems: Array<string> = [];
        const blocks = new Set(doc.inventories.map((inventory) => inventory.context));
        for (const row of doc.contextMap) {
            const name = row.cells[0] ?? '';
            const present = (row.cells[2] ?? '').toLowerCase();
            const missing = LAYERS.filter((layer) => !present.includes(layer));
            if (missing.length > 0) {
                problems.push(`context ${name} lacks layers ${missing.join(', ')}`);
            }
            if (!blocks.has(name)) {
                problems.push(`context ${name} has no design inventory block in §2`);
            }
        }
        const mapped = new Set(doc.contextMap.map((row) => row.cells[0] ?? ''));
        for (const inventory of doc.inventories.filter((entry) => !mapped.has(entry.context))) {
            problems.push(`§2 block ${inventory.context} is not in the context map`);
        }
        return problems;
    }

    // VAL-FR-06 · AR-02 — every context-to-context dependency names the published contract it goes through.
    private contracts(doc: ArchitectureDocument): Array<string> {
        const mapped = new Set(doc.contextMap.map((row) => row.cells[0] ?? ''));
        return doc.contextMap.flatMap((row) => {
            const name = row.cells[0] ?? '';
            const dependencies = ArchitectureDocument.list(row.cells[3] ?? '');
            const problems: Array<string> = [];
            if (dependencies.length > 0 && ArchitectureDocument.isNone(row.cells[4] ?? '')) {
                problems.push(`${name} depends on ${dependencies.join(', ')} but names no published contract`);
            }
            for (const dependency of dependencies.filter((entry) => !mapped.has(entry))) {
                problems.push(`${name} depends on ${dependency}, which is not in the context map`);
            }
            return problems;
        });
    }

    // VAL-FR-06 · AR-03 — every port names its adapter; every repository port is in Ports → adapters.
    private ports(inventory: ContextInventory): Array<string> {
        const problems: Array<string> = [];
        const ports = new Set(inventory.ports.map((row) => row.cells[0] ?? ''));
        for (const row of inventory.ports.filter((entry) => ArchitectureDocument.isNone(entry.cells[2] ?? ''))) {
            problems.push(`${inventory.context}: port ${row.cells[0]} names no adapter`);
        }
        for (const row of inventory.repositories.filter((entry) => !ports.has(entry.cells[0] ?? ''))) {
            problems.push(`${inventory.context}: repository port ${row.cells[0]} is not in Ports → adapters`);
        }
        return problems;
    }

    // VAL-FR-06 · AR-04 — every port names the capability it hides; a context that writes has at least one port.
    private capabilities(inventory: ContextInventory): Array<string> {
        const problems = inventory.ports.filter((row) => ArchitectureDocument.isNone(row.cells[1] ?? ''))
            .map((row) => `${inventory.context}: port ${row.cells[0]} names no capability (DB / queue / cache / external API / clock / ID generator)`);
        if (inventory.ports.length === 0 && this.writes(inventory).length > 0) {
            problems.push(`${inventory.context}: writes, but lists no port`);
        }
        return problems;
    }

    // VAL-FR-06 · AR-06 — each aggregate lists its invariants; each write use-case opens one aggregate of its own context.
    private transactions(inventory: ContextInventory): Array<string> {
        const aggregates = this.aggregateNames(inventory);
        const problems = inventory.aggregates.filter((row) => ArchitectureDocument.isNone(row.cells[1] ?? ''))
            .map((row) => `${inventory.context}: aggregate ${row.cells[0]} lists no invariant`);
        for (const row of this.writes(inventory)) {
            const opens = row.cells[2] ?? '';
            if (ArchitectureDocument.isNone(opens)) {
                problems.push(`${inventory.context}: write use-case ${row.cells[0]} opens no aggregate`);
            } else if (!aggregates.has(opens)) {
                problems.push(`${inventory.context}: write use-case ${row.cells[0]} opens ${opens}, which is not an aggregate of ${inventory.context}`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · AR-07 — write use-cases declare an idempotency key (or n/a); message-driven ones an ack strategy and a key;
    // every event is raised by an aggregate and dispatched after commit by a use-case of its context.
    private retrySafety(inventory: ContextInventory): Array<string> {
        const problems: Array<string> = [];
        for (const row of this.writes(inventory)) {
            const name = row.cells[0] ?? '';
            const key = row.cells[3] ?? '';
            const messageDriven = MESSAGE_TRIGGER.test(row.cells[4] ?? '');
            if (key.length === 0 || (messageDriven && ArchitectureDocument.isNone(key))) {
                problems.push(`${inventory.context}: write use-case ${name} declares no idempotency key`);
            }
            if (messageDriven && ArchitectureDocument.isNone(row.cells[5] ?? '')) {
                problems.push(`${inventory.context}: message-driven ${name} declares no ack strategy`);
            }
        }
        const aggregates = this.aggregateNames(inventory);
        const useCases = new Set(inventory.useCases.map((row) => row.cells[0] ?? ''));
        for (const row of inventory.events) {
            const event = row.cells[0] ?? '';
            if (!aggregates.has(row.cells[1] ?? '')) {
                problems.push(`${inventory.context}: event ${event} is raised by ${row.cells[1] || 'nothing'}, which is not an aggregate of ${inventory.context}`);
            }
            if (!useCases.has(row.cells[2] ?? '')) {
                problems.push(`${inventory.context}: event ${event} is dispatched by ${row.cells[2] || 'nothing'}, which is not a use-case of ${inventory.context}`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · AR-08 — exactly one composition root per deployable, each with its live / mock switch and singletons stated.
    private compositionRoots(doc: ArchitectureDocument): Array<string> {
        if (doc.compositionRoots.length === 0) {
            return ['§3 names no deployable and composition root'];
        }
        const problems: Array<string> = [];
        const deployables = doc.compositionRoots.map((row) => row.cells[0] ?? '');
        for (const deployable of new Set(deployables)) {
            const count = deployables.filter((entry) => entry === deployable).length;
            if (count > 1) {
                problems.push(`deployable ${deployable} has ${count} composition roots — one decides the wiring`);
            }
        }
        for (const row of doc.compositionRoots) {
            const deployable = row.cells[0] ?? '';
            const root = row.cells[1] ?? '';
            const toggle = row.cells[2] ?? '';
            const singletons = row.cells[3] ?? '';
            if (root.length === 0) {
                problems.push(`${deployable}: no composition root`);
            }
            if (toggle.length === 0) {
                problems.push(`${deployable}: no live / mock switch`);
            }
            if (singletons.length === 0) {
                problems.push(`${deployable}: singletons not stated (list them, or —)`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · AR-09 — authentication placed at the edge; every repository states its owner / tenant predicate (or n/a).
    private security(doc: ArchitectureDocument): Array<string> {
        const problems: Array<string> = [];
        if (doc.edgeAuthentication === null || doc.edgeAuthentication.length === 0) {
            problems.push('§4 places no authentication / coarse authorization at the edge');
        }
        for (const inventory of doc.inventories) {
            for (const row of inventory.repositories.filter((entry) => (entry.cells[2] ?? '').length === 0)) {
                problems.push(`${inventory.context}: repository ${row.cells[0]} states no owner / tenant predicate (or n/a)`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · AR-12 — each context once in the map; the shared kernel stated (its types, or "empty").
    private boundaries(doc: ArchitectureDocument): Array<string> {
        const problems: Array<string> = [];
        const names = doc.contextMap.map((row) => row.cells[0] ?? '');
        for (const name of new Set(names)) {
            const count = names.filter((entry) => entry === name).length;
            if (count > 1) {
                problems.push(`context ${name} appears ${count} times in the context map`);
            }
        }
        if (doc.sharedKernel === null || doc.sharedKernel.length === 0) {
            problems.push('Shared kernel is not stated (its types, or "empty")');
        }
        return problems;
    }

    // VAL-FR-06 · AR-15 — one repository per aggregate root, none generic; each aggregate states how it references others.
    private repositories(inventory: ContextInventory): Array<string> {
        const problems: Array<string> = [];
        const aggregates = this.aggregateNames(inventory);
        for (const row of inventory.aggregates.filter((entry) => (entry.cells[2] ?? '').length === 0)) {
            problems.push(`${inventory.context}: aggregate ${row.cells[0]} does not state how it references other aggregates (ids, or —)`);
        }
        for (const aggregate of aggregates) {
            const count = inventory.repositories.filter((row) => row.cells[1] === aggregate).length;
            if (count === 0) {
                problems.push(`${inventory.context}: aggregate ${aggregate} has no repository`);
            } else if (count > 1) {
                problems.push(`${inventory.context}: aggregate ${aggregate} has ${count} repositories — one per root`);
            }
        }
        for (const row of inventory.repositories) {
            if (!aggregates.has(row.cells[1] ?? '')) {
                problems.push(`${inventory.context}: repository ${row.cells[0]} is for ${row.cells[1] || 'nothing'}, which is not an aggregate root of ${inventory.context}`);
            }
            if (GENERIC_REPOSITORY.test(row.cells[0] ?? '')) {
                problems.push(`${inventory.context}: ${row.cells[0]} is a generic repository`);
            }
        }
        return problems;
    }

    // VAL-FR-07 · AR-11 — a declared vendor (Ports → adapters, Vendor column) named in production code outside
    // infrastructure/**/vendors/<vendor>/ and the composition root fails. The root is the first word of its cell; what follows explains it (B15).
    private vendorScan(context: EvaluationContext): KindResult {
        return this.withDocs(context, (docs, tree) => {
            const vendors = [...new Set(docs.flatMap(({ doc }) => doc.inventories.flatMap((inventory) => inventory.ports.map((row) => row.cells[3] ?? ''))))]
                .filter((vendor) => !ArchitectureDocument.isNone(vendor));
            const roots = new Set(docs.flatMap(({ doc }) => doc.compositionRoots.map((row) => (row.cells[1] ?? '').split(/[\s(,;:]/)[0] ?? '')).filter((root) => root.length > 0));
            const production = (context.profile?.productionGlobs ?? []).map((glob) => new GlobPattern(glob));
            const problems: Array<string> = [];
            for (const path of this.hostFiles(tree.root).filter((file) => production.some((glob) => glob.matches(file)))) {
                if (roots.has(posix.basename(path).replace(/\.[^.]+$/, ''))) {
                    continue;
                }
                const lines = readFileSync(join(tree.root, path), 'utf8').split('\n');
                for (const vendor of vendors) {
                    const slug = vendor.toLowerCase().replace(/\s+/g, '-');
                    if (path.includes('/infrastructure/') && path.includes(`/vendors/${slug}/`)) {
                        continue;
                    }
                    const at = lines.findIndex((line) => line.toLowerCase().includes(vendor.toLowerCase()));
                    if (at !== -1) {
                        problems.push(`${path}:${at + 1} names vendor ${vendor} outside infrastructure/**/vendors/${slug}/ and the composition root`);
                    }
                }
            }
            return problems;
        });
    }

    private evidence(constraintId: string, check: DocCheck): CheckEvaluator {
        return { constraintId, kind: 'evidence' as CheckKind, evaluate: (context: EvaluationContext): KindResult => this.withDocs(context, (docs) => docs.flatMap(({ path, doc }) => {
            const problems = check(doc, path);
            return problems.map((problem) => `${path}: ${problem}`);
        })) };
    }

    // The branch's ARCHITECTURE.md files (changed since the merge-base, OP-V4); none → GateFailed.
    private withDocs(context: EvaluationContext, check: (docs: Array<{ path: string; doc: ArchitectureDocument }>, tree: DocsTree) => Array<string>): KindResult {
        if (context.docsHome === null) {
            return { verdict: 'GateFailed', detail: 'pipeline.profile names no Documentation home' };
        }
        const tree = new DocsTree(context.hostRoot, context.docsHome, scopeOf(context));
        const docs = tree.branchWorkspaces().map((workspace) => `${workspace}/ARCHITECTURE.md`).filter((path) => tree.exists(path))
            .map((path) => ({ path, doc: new ArchitectureDocument(tree.read(path) ?? '') }));
        if (docs.length === 0) {
            return { verdict: 'GateFailed', detail: `no ARCHITECTURE.md under ${tree.home}/ changed on this branch (since its merge-base with ${tree.base})` };
        }
        const problems = check(docs, tree);
        if (problems.length === 0) {
            return { verdict: 'GatePassed', detail: '' };
        }
        const shown = problems.slice(0, SHOWN).join('; ');
        return { verdict: 'GateFailed', detail: problems.length > SHOWN ? `${shown}; … and ${problems.length - SHOWN} more` : shown };
    }

    private forEach(doc: ArchitectureDocument, check: (inventory: ContextInventory) => Array<string>): Array<string> {
        return doc.inventories.flatMap((inventory) => check(inventory));
    }

    private writes(inventory: ContextInventory): Array<InventoryRow> {
        return inventory.useCases.filter((row) => /write/i.test(row.cells[1] ?? ''));
    }

    private aggregateNames(inventory: ContextInventory): Set<string> {
        return new Set(inventory.aggregates.map((row) => row.cells[0] ?? '').filter((name) => name.length > 0));
    }

    private hostFiles(root: string): Array<string> {
        try {
            return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
                .split('\n').filter((path) => path.length > 0);
        } catch {
            return [];
        }
    }
}
