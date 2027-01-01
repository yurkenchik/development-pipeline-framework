import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { CheckKind } from '../../src/domain/CheckKind.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { KindResult } from '../../src/domain/KindResult.ts';
import type { PipelineProfile } from '../../src/domain/PipelineProfile.ts';
import { ArchitectureEvaluators } from '../../src/infrastructure/evaluators/ArchitectureEvaluators.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { ARCHITECTURE_PATH, architectureDoc } from '../support/architectureDoc.ts';
import { hostRepo } from '../support/hostRepo.ts';
import { commit } from '../support/requirementsDoc.ts';

function check(host: string, id: string, kind: CheckKind, profile: PipelineProfile = DEFAULT_PROFILE): KindResult {
    const evaluator = new ArchitectureEvaluators().all().find((candidate) => candidate.constraintId === id && candidate.kind === kind);
    assert.ok(evaluator !== undefined, `${id} ${kind} is built`);
    const context: EvaluationContext = { hostRoot: host, branchSlug: 'feature--news-feed', run: {} as never, docsHome: 'docs', full: false, profile };
    return evaluator.evaluate(context);
}

function write(host: string, path: string, content: string): void {
    mkdirSync(dirname(join(host, path)), { recursive: true });
    writeFileSync(join(host, path), content);
}

function edit(host: string, from: string, to: string): void {
    const content = readFileSync(join(host, ARCHITECTURE_PATH), 'utf8');
    assert.ok(content.includes(from), from);
    write(host, ARCHITECTURE_PATH, content.replace(from, to));
}

describe('VAL-FR-06 — the architecture doc carries every entry the constraints read (AR-01..04, 06..09, 12, 15)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        write(host, ARCHITECTURE_PATH, architectureDoc());
        commit(host, 'Created the architecture');
    });

    // VAL-FR-06-UNIT-TST-01
    it('VAL-FR-06-UNIT-TST-01: the template-shaped doc passes every evidence check', () => {
        for (const id of ['AR-01', 'AR-02', 'AR-03', 'AR-04', 'AR-06', 'AR-07', 'AR-08', 'AR-09', 'AR-12', 'AR-15']) {
            assert.deepEqual(check(host, id, 'evidence'), { verdict: 'GatePassed', detail: '' }, id);
        }
        const none = hostRepo('feature/other');
        assert.match(check(none, 'AR-01', 'evidence').detail, /no ARCHITECTURE\.md under docs\/ changed on this branch/);
    });

    // VAL-FR-06-UNIT-TST-01 (contexts, layers, contracts)
    it('VAL-FR-06-UNIT-TST-01: AR-01 four layers and an inventory per context; AR-02 a contract per dependency; AR-12 unique contexts and a stated shared kernel', () => {
        edit(host, '| `catalog` | owns articles and their status | domain · application · infrastructure · presentation |', '| `catalog` | owns articles and their status | domain · infrastructure |');
        edit(host, '| `catalog` | `ListPublishedArticles` use-case |', '| `catalog`, `billing` | — |');
        edit(host, ': empty\n', ':\n');
        assert.match(check(host, 'AR-01', 'evidence').detail, /context catalog lacks layers application, presentation/);
        const contracts = check(host, 'AR-02', 'evidence').detail;
        assert.match(contracts, /feed depends on catalog, billing but names no published contract/);
        assert.match(contracts, /feed depends on billing, which is not in the context map/);
        assert.match(check(host, 'AR-12', 'evidence').detail, /Shared kernel is not stated/);
        edit(host, '### 2.2 `catalog`', '### 2.2 `catalogue`');
        assert.match(check(host, 'AR-01', 'evidence').detail, /context catalog has no design inventory block in §2/);
    });

    // VAL-FR-06-UNIT-TST-01 (ports)
    it('VAL-FR-06-UNIT-TST-01: AR-03 every port with an adapter, repository ports included; AR-04 every port names its capability', () => {
        edit(host, '| `PushNotifier` | external API | `OneSignalPushNotifier` | OneSignal |', '| `PushNotifier` | | | OneSignal |');
        edit(host, '| `ArticleRepository` | DB | `PostgresArticleRepository` | — |\n', '');
        const ports = check(host, 'AR-03', 'evidence').detail;
        assert.match(ports, /catalog: repository port ArticleRepository is not in Ports → adapters/);
        assert.match(ports, /feed: port PushNotifier names no adapter/);
        assert.match(check(host, 'AR-04', 'evidence').detail, /feed: port PushNotifier names no capability/);
    });

    // VAL-FR-06-UNIT-TST-01 (aggregates, use-cases, retry safety)
    it('VAL-FR-06-UNIT-TST-01: AR-06 a write use-case opens a listed aggregate; AR-07 keys, acks and event dispatch are declared', () => {
        edit(host, '| `RefreshFeed` | write | `Feed` | readerId + articleId | message | ack after commit |', '| `RefreshFeed` | write | `Reader` | | message | n/a |');
        edit(host, '| `FeedRefreshed` | `Feed` | `RefreshFeed` | push |', '| `FeedRefreshed` | `Feed` | `PublishFeed` | push |');
        edit(host, '| `Article` | a draft is never published | — |', '| `Article` | | — |');
        const aggregates = check(host, 'AR-06', 'evidence').detail;
        assert.match(aggregates, /feed: write use-case RefreshFeed opens Reader, which is not an aggregate of feed/);
        assert.match(aggregates, /catalog: aggregate Article lists no invariant/);
        const retry = check(host, 'AR-07', 'evidence').detail;
        assert.match(retry, /feed: write use-case RefreshFeed declares no idempotency key/);
        assert.match(retry, /feed: message-driven RefreshFeed declares no ack strategy/);
        assert.match(retry, /feed: event FeedRefreshed is dispatched by PublishFeed, which is not a use-case of feed/);
    });

    // VAL-FR-06-UNIT-TST-01 (wiring, security, repositories)
    it('VAL-FR-06-UNIT-TST-01: AR-08 one composition root per deployable; AR-09 edge auth and tenant predicates; AR-15 one repository per root, nothing generic', () => {
        edit(host, '| news-api | `AppModule` | NEWS_LIVE | PostgresFeedRepository, PostgresArticleRepository |', '| news-api | `AppModule` | NEWS_LIVE | PostgresFeedRepository |\n| news-api | `WorkerModule` | | x |');
        edit(host, ':** the HTTP gateway checks the reader token', ':**');
        edit(host, '| `FeedRepository` | `Feed` | readerId |', '| `FeedRepository` | `Feed` | |\n| `GenericRepository` | `Feed` | readerId |');
        assert.match(check(host, 'AR-08', 'evidence').detail, /deployable news-api has 2 composition roots/);
        assert.match(check(host, 'AR-08', 'evidence').detail, /news-api: no live \/ mock switch/);
        const security = check(host, 'AR-09', 'evidence').detail;
        assert.match(security, /§4 places no authentication \/ coarse authorization at the edge/);
        assert.match(security, /feed: repository FeedRepository states no owner \/ tenant predicate \(or n\/a\)/);
        const repositories = check(host, 'AR-15', 'evidence').detail;
        assert.match(repositories, /feed: aggregate Feed has 2 repositories/);
        assert.match(repositories, /feed: GenericRepository is a generic repository/);
    });
});

describe('VAL-FR-07 — skeleton checks: the host’s own tools (OP-V1) and the vendor-name scan (AR-11)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        write(host, ARCHITECTURE_PATH, architectureDoc());
        commit(host, 'Created the architecture');
    });

    // VAL-FR-07-UNIT-TST-01
    it('VAL-FR-07-UNIT-TST-01: AR-01 / AR-03 / AR-05 run the profile’s check command; exit 0 passes, anything else fails with its output; none declared fails', () => {
        const profile: PipelineProfile = { ...DEFAULT_PROFILE, checkCommands: [
            { constraints: ['AR-01', 'AR-03'], command: 'node -e "process.exit(0)"' },
            { constraints: ['AR-05'], command: 'node -e "console.log(\'domain imports typeorm\'); process.exit(3)"' },
        ] };
        assert.deepEqual(check(host, 'AR-01', 'mechanical', profile), { verdict: 'GatePassed', detail: '' });
        assert.equal(check(host, 'AR-03', 'mechanical', profile).verdict, 'GatePassed');
        const failed = check(host, 'AR-05', 'mechanical', profile);
        assert.equal(failed.verdict, 'GateFailed');
        assert.match(failed.detail, /exit 3: .*domain imports typeorm/);
        assert.match(check(host, 'AR-01', 'mechanical', { ...DEFAULT_PROFILE, checkCommands: [] }).detail, /no check command for AR-01 in pipeline\.profile §7/);
    });

    // VAL-FR-07-UNIT-TST-02
    it('VAL-FR-07-UNIT-TST-02: AR-11 — a declared vendor name outside its vendors/ folder and the composition root fails', () => {
        write(host, 'src/main/feed/infrastructure/vendors/onesignal/OneSignalPushNotifier.ts', 'export class OneSignalPushNotifier {}\n');
        write(host, 'src/main/AppModule.ts', 'import { OneSignalPushNotifier } from "./feed/infrastructure/vendors/onesignal/OneSignalPushNotifier";\n');
        assert.equal(check(host, 'AR-11', 'mechanical').verdict, 'GatePassed');
        write(host, 'src/main/feed/domain/Feed.ts', 'export class Feed {\n    // pushes through OneSignal\n}\n');
        const leaked = check(host, 'AR-11', 'mechanical');
        assert.equal(leaked.verdict, 'GateFailed');
        assert.match(leaked.detail, /src\/main\/feed\/domain\/Feed\.ts:2 names vendor OneSignal outside infrastructure\/\*\*\/vendors\/onesignal\//);
    });

    // B15-UNIT-TST-01
    it('B15-UNIT-TST-01: AR-11 — a composition-root cell with an explanation after the name still exempts that file, and only that file', () => {
        const text = architectureDoc();
        for (const cell of ['`AppModule` (`@Configuration` in the root package, beside Feed)', '`AppModule`, wires Feed', '`AppModule`']) {
            write(host, ARCHITECTURE_PATH, text.replace('| `AppModule` |', `| ${cell} |`));
            write(host, 'src/main/AppModule.ts', 'import { OneSignalPushNotifier } from "./vendors";\n');
            write(host, 'src/main/feed/domain/Feed.ts', 'export class Feed {}\n');
            assert.deepEqual(check(host, 'AR-11', 'mechanical'), { verdict: 'GatePassed', detail: '' }, cell);
            write(host, 'src/main/feed/domain/Feed.ts', '// pushes through OneSignal\n');
            const leaked = check(host, 'AR-11', 'mechanical').detail;
            assert.match(leaked, /^src\/main\/feed\/domain\/Feed\.ts:1 names vendor OneSignal/, cell);
            assert.doesNotMatch(leaked, /AppModule\.ts/);
        }
    });
});

describe('VAL-BR-02 — the V3 architecture checks claim only what they prove', () => {
    // VAL-BR-02-UNIT-TST-01 (V3)
    it('VAL-BR-02-UNIT-TST-01: the built AR checks, and the judgment each partial one leaves, named in the constraint text', () => {
        assert.deepEqual(new ArchitectureEvaluators().all().map((evaluator) => `${evaluator.constraintId}:${evaluator.kind}`), [
            'AR-01:evidence', 'AR-01:mechanical', 'AR-02:evidence', 'AR-03:evidence', 'AR-03:mechanical', 'AR-04:evidence', 'AR-05:mechanical',
            'AR-06:evidence', 'AR-07:evidence', 'AR-08:evidence', 'AR-09:evidence', 'AR-11:mechanical', 'AR-12:evidence', 'AR-15:evidence',
        ]);
        const constraints = readFileSync(new URL('../../../milestones/03-architecture/CONSTRAINTS.md', import.meta.url), 'utf8');
        assert.match(constraints, /AR-04[\s\S]*?\+ judgment\*\* — an external capability the design uses with no port/);
        assert.match(constraints, /\| AR-12 \|.*judgment \(one context per module/);
        assert.match(constraints, /\| AR-15 \|.*judgment \(optimistic concurrency/);
        assert.doesNotMatch(constraints, /### AR-0[135][\s\S]{0,600}?validator to build/);
    });
});
