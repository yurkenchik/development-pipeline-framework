import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { commit, requirementsWithRounds } from './requirementsDoc.ts';

// VAL-FR-08 — a host whose requirements trace both ways: wrappers quoting derived test IDs (committed first), then production
// code annotated with the requirement IDs.
export const TEST_FILE = 'src/test/feed.test.ts';
export const CODE_FILE = 'src/main/feed.ts';

export const WRAPPERS = ['// NEWS-BR-01-E2E-TST-01', 'it("a draft never reaches the feed", () => {});', '// NEWS-FR-01-UNIT-TST-01', 'it("the query filters status", () => {});',
    '// NEWS-FR-01-INT-TST-01', 'it("the endpoint filters status", () => {});', ''].join('\n');
export const CODE = ['// NEWS-BR-01 · NEWS-FR-01 — the feed shows published articles only', 'export const feed = 1;', ''].join('\n');

export function writeFile(host: string, path: string, content: string): void {
    mkdirSync(dirname(join(host, path)), { recursive: true });
    writeFileSync(join(host, path), content);
}

export function tracedHost(host: string): void {
    requirementsWithRounds(host);
    writeFile(host, TEST_FILE, WRAPPERS);
    commit(host, 'Added the NEWS wrappers');
    writeFile(host, CODE_FILE, CODE);
    commit(host, 'Implemented NEWS');
}
