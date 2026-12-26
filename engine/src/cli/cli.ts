#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ParsedArguments } from './ParsedArguments.ts';
import type { PipelineProfile } from '../domain/PipelineProfile.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { ExitCodeValue } from './ExitCode.ts';
import type { HookReply } from './hooks/HookReply.ts';
import { ApproveRoom } from '../application/ApproveRoom.ts';
import { AdvanceRun } from '../application/AdvanceRun.ts';
import { CheckBranch } from '../application/CheckBranch.ts';
import { CheckHistory } from '../application/CheckHistory.ts';
import { CheckMessage } from '../application/CheckMessage.ts';
import { CheckStaged } from '../application/CheckStaged.ts';
import { CheckUpgradeBranch } from '../application/CheckUpgradeBranch.ts';
import { CheckAllRuns } from '../application/CheckAllRuns.ts';
import { WireFramework } from '../application/WireFramework.ts';
import type { WiringResult } from '../application/WireFramework.ts';
import { CheckWrite } from '../application/CheckWrite.ts';
import { GuardWrite } from '../application/GuardWrite.ts';
import { InstallHooks } from '../application/InstallHooks.ts';
import { ReadRoomContext } from '../application/ReadRoomContext.ts';
import { RecordDrift } from '../application/RecordDrift.ts';
import { ResolveViolation } from '../application/ResolveViolation.ts';
import { ViolationIds } from '../domain/ViolationIds.ts';
import { WatchShellCommand } from '../application/WatchShellCommand.ts';
import { ConstraintGateRunner } from '../application/ConstraintGateRunner.ts';
import { EnterAlignment } from '../application/EnterAlignment.ts';
import { EvaluatorRegistry } from '../application/EvaluatorRegistry.ts';
import { JudgeConstraint } from '../application/JudgeConstraint.ts';
import { ResolveConstraint } from '../application/ResolveConstraint.ts';
import { RunRepository } from '../application/RunRepository.ts';
import { EscapeRun } from '../application/EscapeRun.ts';
import { InitRun } from '../application/InitRun.ts';
import { ParkItem } from '../application/ParkItem.ts';
import { RecordTestRun } from '../application/RecordTestRun.ts';
import { StartSlice } from '../application/StartSlice.ts';
import { ResolveParkedItem } from '../application/ResolveParkedItem.ts';
import { ShowStatus } from '../application/ShowStatus.ts';
import { HookSettings } from '../domain/HookSettings.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { FileApprovalStore } from '../infrastructure/FileApprovalStore.ts';
import { FileClaudeSettings } from '../infrastructure/FileClaudeSettings.ts';
import { FileConstraintCatalogue } from '../infrastructure/FileConstraintCatalogue.ts';
import { FileHumanRecords } from '../infrastructure/FileHumanRecords.ts';
import { FilePassedCommits } from '../infrastructure/FilePassedCommits.ts';
import { FrameworkGeneratedFiles } from '../infrastructure/FrameworkGeneratedFiles.ts';
import { GitBranchHistory } from '../infrastructure/GitBranchHistory.ts';
import { GitFileHistory } from '../infrastructure/GitFileHistory.ts';
import { GitHooksInstaller } from '../infrastructure/GitHooksInstaller.ts';
import { GitRoomDocuments } from '../infrastructure/GitRoomDocuments.ts';
import { GitStagedChange } from '../infrastructure/GitStagedChange.ts';
import { FileHostWiring } from '../infrastructure/FileHostWiring.ts';
import { frameworkCacheRoot, GitFrameworkSource } from '../infrastructure/GitFrameworkSource.ts';
import { FrameworkNotices } from '../infrastructure/FrameworkNotices.ts';
import { VersionNotice } from '../domain/VersionNotice.ts';
import { MemoryPassedCommits } from '../infrastructure/MemoryPassedCommits.ts';
import { WorktreeCommitSuite } from '../infrastructure/WorktreeCommitSuite.ts';
import { FileJudgmentStore } from '../infrastructure/FileJudgmentStore.ts';
import { FileProfileSource } from '../infrastructure/FileProfileSource.ts';
import { FileReportWriter } from '../infrastructure/FileReportWriter.ts';
import { FileResolutionStore } from '../infrastructure/FileResolutionStore.ts';
import { FileRunRecordStore } from '../infrastructure/FileRunRecordStore.ts';
import { FileSliceInspector } from '../infrastructure/FileSliceInspector.ts';
import { ShellTestCommandRunner } from '../infrastructure/ShellTestCommandRunner.ts';
import { DefaultEvaluators } from '../infrastructure/evaluators/DefaultEvaluators.ts';
import { FileRoadmapSink } from '../infrastructure/FileRoadmapSink.ts';
import { FileRoomBriefSource } from '../infrastructure/FileRoomBriefSource.ts';
import { FileSnapshotStore } from '../infrastructure/FileSnapshotStore.ts';
import { GitWorkingTree } from '../infrastructure/GitWorkingTree.ts';
import { FileStateStore } from '../infrastructure/FileStateStore.ts';
import { GitCliRepository } from '../infrastructure/GitCliRepository.ts';
import { HostPath } from '../infrastructure/HostPath.ts';
import { RoomModelFile } from '../infrastructure/RoomModelFile.ts';
import { SystemClock } from '../infrastructure/SystemClock.ts';
import { ApprovalPrinter } from './ApprovalPrinter.ts';
import { AdvancePrinter } from './AdvancePrinter.ts';
import { CiPrinter } from './CiPrinter.ts';
import { CheckPrinter } from './CheckPrinter.ts';
import { ArgumentParser } from './ArgumentParser.ts';
import { ExitCode } from './ExitCode.ts';
import { StatusPrinter } from './StatusPrinter.ts';
import { TerminalConfirmation } from './TerminalConfirmation.ts';
import { UsageError } from './UsageError.ts';
import { ContextHook } from './hooks/ContextHook.ts';
import { PostToolUseHook } from './hooks/PostToolUseHook.ts';
import { PreToolUseHook } from './hooks/PreToolUseHook.ts';
import { RoomContextPrinter } from './RoomContextPrinter.ts';
import { ShellWatchPrinter } from './ShellWatchPrinter.ts';

const ROOMS_JSON = fileURLToPath(new URL('../../data/rooms.json', import.meta.url));
const CONSTRAINTS_JSON = fileURLToPath(new URL('../../data/constraints.json', import.meta.url));
const CLI_PATH = fileURLToPath(import.meta.url);
// HK-FR-09 — what the harness runs; $CLAUDE_PROJECT_DIR pins the host whatever directory the session is in.
// DST-FR-05 — a host with the committed shim gets repo-relative hook commands; one without keeps this machine's engine path.
function hookSettings(root: string): HookSettings {
    return existsSync(join(root, '.pipeline', 'bin', 'pipeline'))
        ? new HookSettings((event) => `"$CLAUDE_PROJECT_DIR"/.pipeline/bin/pipeline hook ${event} --root "$CLAUDE_PROJECT_DIR"`)
        : new HookSettings((event) => `node "${CLI_PATH}" hook ${event} --root "$CLAUDE_PROJECT_DIR"`);
}
const FRAMEWORK_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const REGISTRY_JSON = fileURLToPath(new URL('../../../milestones/06-pipeline-rules/registry.json', import.meta.url));
const CONFIGURATION_REFUSALS: ReadonlySet<string> = new Set(['invalid-room-model', 'unknown-state-schema', 'profile-missing', 'profile-incomplete', 'no-base']);
const USAGE = [
    'Usage: pipeline <command> [--root <host>] [--json]',
    '  init | status | advance',
    '  escape --to <room> --reason "<text>" [--trigger <id>]',
    '  park "<item>" --for <room|roadmap> [--by human|agent]',
    '  park take PARK-NNN | park drop PARK-NNN --reason "<text>"',
    '  can-write <path>',
    '  gate                              run the current room\'s gate, no move',
    '  judge <ID> --pass | --concern "<text>"',
    '  resolve <ID> --as passed|tradeoff --reason "<text>"   (human only; also settles VIO-NNN — several, or VIO-NNN..VIO-NNN, at once)',
    '  approve [--note "<text>"]         approve the room\'s document, in Design and Architecture (human only; asks y/n in your terminal)',
    '  slice start <requirement-id>      open one slice (one requirement) in Testing',
    '  test | align                      record a test run and move the mode · start an alignment pass',
    '  hooks install [--check]           write (or check) the hook entries in .claude/settings.json — RS-06',
    '  drift "<summary>" --belongs <room>   log a drift flag (never moves or blocks)',
    '  hook pre-tool-use|post-tool-use|session-start|user-prompt-submit   Claude Code hooks: read the harness JSON on stdin',
    '  check                             audit every run in the tree: completed runs in full, unfinished ones up to the rooms they passed (read-only)',
    '  ci [--branch <name>] [--base <ref>] [--cache <file>] [--in-progress]   the CI verdict: run at Final, history, every gate re-run, every commit green (exit 0/1/2)',
    '  setup <repository> <version|latest>   wire this repo to a framework version: shim, lock, profile row, skills, registry, hooks',
    '  upgrade <version|latest>          move to another framework version, on its own infra/ branch (shows the notes first)',
    '  notices [--refresh]               is a newer framework release out? (checked at most once a day)',
    '  githooks install [--check]        point core.hooksPath at the pipeline git hooks (feedback only; CI is the authority)',
    '  githook pre-commit|commit-msg <file>|pre-push   what the installed git hooks run',
].join('\n');
const PARK_ID = /^PARK-\d{3,}$/;
const HOOK_EVENTS: ReadonlySet<string> = new Set(['pre-tool-use', 'post-tool-use', 'session-start', 'user-prompt-submit']);

// ENG-FR-18 — the composition root: the only place concrete adapters are named (ARC-133).
class CommandLine {
    private readonly parser = new ArgumentParser();

    public run(argv: ReadonlyArray<string>): ExitCodeValue {
        try {
            const parsed = this.parser.parse(argv);
            return this.dispatch(parsed);
        } catch (error: unknown) {
            return this.fail(error);
        }
    }

    private dispatch(parsed: ParsedArguments): ExitCodeValue {
        if (parsed.command === null || parsed.flags.has('help')) {
            process.stdout.write(`${USAGE}\n`);
            return parsed.command === null && !parsed.flags.has('help') ? ExitCode.UsageError : ExitCode.Done;
        }
        if (parsed.command === 'hook') {
            return this.hook(parsed);
        }
        const root = parsed.options.get('root') ?? GitCliRepository.topLevel(process.cwd());
        const model: RoomModel = new RoomModelFile(ROOMS_JSON).load();
        const store = new FileStateStore(root);
        const git = new GitCliRepository(root);
        const clock = new SystemClock();
        const json = parsed.flags.has('json');

        switch (parsed.command) {
            case 'init': {
                const snapshot = new InitRun(store, git, model, clock, this.gateRunner(root, model, clock), new FileProfileSource(root)).execute(null);
                const ladder = snapshot.ladder.map((room) => model.title(room)).join(' → ');
                const where = snapshot.opened ? `RunStart passed. Now in ${model.title(snapshot.room)}.` : "ValidationRun::RunStart hasn't passed — no room is open. See 'pipeline gate', fix the profile, then 'pipeline advance'.";
                this.print(json, snapshot, `Pipeline run created on ${snapshot.branch} (${snapshot.branchType}): ${ladder}. ${where}`);
                return snapshot.opened ? ExitCode.Done : ExitCode.Refused;
            }
            case 'status': {
                const view = new ShowStatus(store, git, model).execute();
                const notice = this.notice(root, 'background');
                this.print(json, { ...view, notice }, [new StatusPrinter(model).format(view), ...(notice === null ? [] : ['', notice])].join('\n'));
                return ExitCode.Done;
            }
            case 'check': {
                return this.check(root, store, model, clock, json);
            }
            case 'notices': {
                return this.notices(parsed, root, json);
            }
            case 'advance': {
                const result = new AdvanceRun(store, git, model, this.gateRunner(root, model, clock), clock, new FileRoadmapSink(root), new FileProfileSource(root)).execute();
                this.print(json, result, new AdvancePrinter(model).format(result));
                return result.moved ? ExitCode.Done : ExitCode.Refused;
            }
            case 'escape': {
                const record = new EscapeRun(store, git, model, clock).execute({
                    to: this.parser.required(parsed, 'to'),
                    reason: this.parser.required(parsed, 'reason'),
                    trigger: parsed.options.get('trigger') ?? null,
                });
                this.print(json, record, `${record.id}: ${model.title(record.from)} → ${model.title(record.to)}. Advance re-runs every gate back up to ${model.title(record.from)}.`);
                return ExitCode.Done;
            }
            case 'can-write': {
                const target = parsed.positionals[0];
                if (target === undefined || parsed.positionals.length > 1) {
                    throw new UsageError('can-write takes exactly one path.');
                }
                const hostRelative = new HostPath(root).relativeOf(process.cwd(), target);
                const decision = new CheckWrite(store, git, model, new FileProfileSource(root)).execute(hostRelative);
                this.print(json, decision, `${decision.allowed ? 'allowed' : 'refused'}: ${decision.path} — ${decision.reason}`);
                return decision.allowed ? ExitCode.Done : ExitCode.Refused;
            }
            case 'gate': {
                const run = new RunRepository(store, git, model).current().snapshot();
                const runner = this.gateRunner(root, model, clock);
                const outcome = run.opened ? runner.runGate(run, run.room) : runner.runRunStart(run);
                const report = outcome.report === undefined ? '' : readFileSync(join(root, outcome.report), 'utf8').trimEnd();
                this.print(json, outcome, `${report}\n(report: ${outcome.report ?? 'none'})`);
                return outcome.verdict === 'GatePassed' ? ExitCode.Done : ExitCode.Refused;
            }
            case 'judge': {
                const id = this.single(parsed, 'judge <ID>');
                const pass = parsed.flags.has('pass');
                const concern = parsed.options.get('concern');
                if (pass === (concern !== undefined)) {
                    throw new UsageError('judge takes exactly one of --pass or --concern "<text>".');
                }
                const judgment = new JudgeConstraint(store, git, model, this.catalogue(), new FileJudgmentStore(root), clock)
                    .execute({ constraintId: id, concern: concern ?? null });
                this.print(json, judgment, `${judgment.constraintId}: ${judgment.verdict}${judgment.concern === null ? '' : ` — ${judgment.concern}`}`);
                return ExitCode.Done;
            }
            case 'resolve': {
                if (ViolationIds.isList(parsed.positionals)) {
                    const ids = ViolationIds.expand(parsed.positionals);
                    const violations = new ResolveViolation(store, git, model, clock).executeAll(ids, this.parser.required(parsed, 'reason'));
                    this.print(json, violations.length === 1 ? violations[0] : violations,
                        violations.map((violation) => `${violation.id} resolved: ${violation.resolution}`).join('\n'));
                    return ExitCode.Done;
                }
                const id = this.single(parsed, 'resolve <ID> (several VIO-NNN, or VIO-NNN..VIO-NNN, for violations)');
                const as = this.parser.required(parsed, 'as');
                if (as !== 'passed' && as !== 'tradeoff') {
                    throw new UsageError('--as is passed or tradeoff.');
                }
                const resolution = new ResolveConstraint(store, git, model, this.catalogue(), this.gateRunner(root, model, clock), new FileResolutionStore(root), clock)
                    .execute({ constraintId: id, as, reason: this.parser.required(parsed, 'reason') });
                this.print(json, resolution, `${resolution.constraintId} resolved as ${resolution.as}: ${resolution.reason}`);
                return ExitCode.Done;
            }
            case 'approve': {
                return this.approve(parsed, root, store, git, model, clock, json);
            }
            case 'slice': {
                const [action, id, ...extra] = parsed.positionals;
                if (action !== 'start' || id === undefined || extra.length > 0) {
                    throw new UsageError('Usage: pipeline slice start <requirement-id>');
                }
                const slice = new StartSlice(store, git, model, new FileSliceInspector(root, new FileProfileSource(root).load()), clock).execute(id);
                this.print(json, slice, `Slice ${slice.id} opened. Write its wrappers (test paths only), then 'pipeline test'.`);
                return ExitCode.Done;
            }
            case 'test': {
                const profile = new FileProfileSource(root).load();
                const result = new RecordTestRun(store, git, model, new FileProfileSource(root), new ShellTestCommandRunner(root), new FileRunRecordStore(root),
                    new FileSliceInspector(root, profile), clock).execute();
                const ran = result.records.map((record) => `${record.id} ${record.kind} ${record.passed ? 'passed' : 'failed'} (exit ${record.exitCode}): ${record.command}`);
                this.print(json, result, [...ran, result.message, `Mode: ${result.mode ?? '—'} · Slice: ${result.slice ?? 'none'}`].join('\n'));
                return ExitCode.Done;
            }
            case 'align': {
                new EnterAlignment(store, git, model, new FileSliceInspector(root, new FileProfileSource(root).load()), clock).execute();
                this.print(json, { mode: 'alignment' }, "Alignment pass started: test + production paths are writable; it ends on a green 'pipeline test'.");
                return ExitCode.Done;
            }
            case 'hooks': {
                return this.hooks(parsed, root, json);
            }
            case 'drift': {
                if (parsed.positionals.length === 0) {
                    throw new UsageError('drift needs the summary: drift "<summary>" --belongs <room>.');
                }
                const flag = new RecordDrift(store, git, model, clock).execute(parsed.positionals.join(' '), this.parser.required(parsed, 'belongs'));
                this.print(json, flag, `Drift flag ${flag.count} logged: ${flag.summary} → ${model.title(flag.belongs)}. The run did not move.`);
                return ExitCode.Done;
            }
            case 'park': {
                return this.park(parsed, store, git, model, clock, json);
            }
            case 'ci': {
                return this.ci(parsed, root, store, git, model, clock, json);
            }
            case 'githooks': {
                return this.githooks(parsed, root, json);
            }
            case 'setup':
            case 'upgrade': {
                return this.wire(parsed, root, store, git, json);
            }
            case 'githook': {
                return this.githook(parsed, root, store, git, model, clock);
            }
            default:
                throw new UsageError(`Unknown command '${parsed.command}'. ${USAGE}`);
        }
    }

    // ENG-FR-20 — `pipeline approve [--note "<text>"]`: the human approves the room's document.
    private approve(parsed: ParsedArguments, root: string, store: FileStateStore, git: GitCliRepository, model: RoomModel, clock: SystemClock, json: boolean): ExitCodeValue {
        if (parsed.positionals.length > 0) {
            throw new UsageError('Usage: pipeline approve [--note "<text>"]');
        }
        const profile = new FileProfileSource(root).load();
        if (profile.docsHome === null) {
            throw new PipelineRefusal('profile-incomplete', 'pipeline.profile names no Documentation home, so the document to approve cannot be found.');
        }
        const documents = new GitRoomDocuments(root, profile.docsHome, profile.baseBranch);
        const result = new ApproveRoom(store, git, model, documents, new FileApprovalStore(root), new TerminalConfirmation(), clock).execute(parsed.options.get('note') ?? null);
        this.print(json, result, new ApprovalPrinter().result(result));
        return result.outcome === 'declined' ? ExitCode.Refused : ExitCode.Done;
    }

    // ENG-FR-07 / ENG-FR-08 — `park "<item>" --for <target>`, `park take <id>`, `park drop <id> --reason`.
    private park(parsed: ParsedArguments, store: FileStateStore, git: GitCliRepository, model: RoomModel, clock: SystemClock, json: boolean): ExitCodeValue {
        const [first, second, ...extra] = parsed.positionals;
        const resolving = (first === 'take' || first === 'drop') && second !== undefined && PARK_ID.test(second) && extra.length === 0;
        if (resolving) {
            const resolver = new ResolveParkedItem(store, git, model, clock);
            const resolved = first === 'take' ? resolver.take(second) : resolver.drop(second, this.parser.required(parsed, 'reason'));
            this.print(json, resolved, `${resolved.id} ${resolved.status}${resolved.resolution === null ? '' : `: ${resolved.resolution}`}.`);
            return ExitCode.Done;
        }
        if (parsed.positionals.length === 0) {
            throw new UsageError('park needs the item text: park "<item>" --for <room|roadmap>.');
        }
        const parked = new ParkItem(store, git, model, clock).execute({
            item: parsed.positionals.join(' '),
            belongsTo: this.parser.required(parsed, 'for'),
            raisedBy: parsed.options.get('by') ?? 'unspecified',
        });
        this.print(json, parked, `${parked.id} parked for ${parked.belongsTo === 'roadmap' ? 'the roadmap' : model.title(parked.belongsTo)}: ${parked.item}`);
        return ExitCode.Done;
    }

    // CI-FR-01 — `pipeline ci [--branch <name>]`. CI checks out a PR as a detached HEAD, so the branch is named explicitly there.
    // Gate reports go to a scratch directory: ci never writes into the host (a pre-push run must leave the tree as it was).
    private ci(parsed: ParsedArguments, root: string, store: FileStateStore, git: GitCliRepository, model: RoomModel, clock: SystemClock, json: boolean): ExitCodeValue {
        if (parsed.positionals.length > 0) {
            throw new UsageError('Usage: pipeline ci [--branch <name>] [--base <ref>] [--cache <file>] [--in-progress]');
        }
        const branch = parsed.options.get('branch') ?? git.currentBranch();
        if (branch === 'HEAD') {
            throw new UsageError('detached HEAD — pass --branch <name> (the pull request\'s head branch).');
        }
        const scratch = mkdtempSync(join(tmpdir(), 'pipeline-ci-'));
        const base = parsed.options.get('base');
        const cache = parsed.options.get('cache');
        const source = new FileProfileSource(root);
        // CI-FR-01 — --base overrides the profile's Base branch for this run only.
        const profiles = { load: () => (base === undefined ? source.load() : { ...source.load(), baseBranch: base }) };
        const history = new CheckHistory(model, new GitBranchHistory(root), new WorktreeCommitSuite(root),
            cache === undefined ? new MemoryPassedCommits() : new FilePassedCommits(cache), new FileHumanRecords(root));
        const gates = this.gateRunner(root, model, clock, new FileReportWriter(scratch), true);
        const result = new CheckBranch(store, model, gates, new FrameworkGeneratedFiles(FRAMEWORK_ROOT, root), history, profiles, new CheckUpgradeBranch(new GitBranchHistory(root))).execute(branch, parsed.flags.has('in-progress'));
        const reportText = (path: string): string => readFileSync(join(scratch, path), 'utf8').trimEnd();
        // CI-FR-12 — in JSON the failed gate reports travel as text: the scratch directory is gone once the job ends.
        const data = { ...result, checks: result.checks.map((check) => check.verdict === 'GateFailed' && check.report !== undefined ? { ...check, reportText: reportText(check.report) } : check) };
        // DST-FR-17 — a newer framework is news, never a failure. Pre-push (--in-progress) must not wait on the network.
        const notice = this.notice(root, parsed.flags.has('in-progress') ? 'background' : 'sync');
        this.print(json, { ...data, notice }, [new CiPrinter().format(result, reportText), ...(notice === null ? [] : ['', `Notice: ${notice}`])].join('\n'));
        return result.verdict === 'GatePassed' ? ExitCode.Done : ExitCode.Refused;
    }

    // SKL-FR-01 (OP-S1) — `pipeline check`: every run, read-only. Reports go to a scratch folder; run records are not asked (CI mode).
    private check(root: string, store: FileStateStore, model: RoomModel, clock: SystemClock, json: boolean, stream: NodeJS.WritableStream = process.stdout): ExitCodeValue {
        const scratch = mkdtempSync(join(tmpdir(), 'pipeline-check-'));
        const result = new CheckAllRuns(store, model, this.gateRunner(root, model, clock, new FileReportWriter(scratch), true)).execute();
        const reportText = (path: string): string => readFileSync(join(scratch, path), 'utf8').trimEnd();
        const data = { ...result, runs: result.runs.map((run) => ({ ...run, checks: run.checks.map((check) => check.verdict === 'GateFailed' && check.report !== undefined ? { ...check, reportText: reportText(check.report) } : check) })) };
        stream.write(`${json ? JSON.stringify(data, null, 2) : new CheckPrinter().format(result, reportText)}\n`);
        return result.verdict === 'GatePassed' ? ExitCode.Done : ExitCode.Refused;
    }

    // DST-FR-09 / DST-FR-10 — `pipeline setup <repository> <version|latest>` and `pipeline upgrade <version|latest>`.
    private wire(parsed: ParsedArguments, root: string, store: FileStateStore, git: GitCliRepository, json: boolean): ExitCodeValue {
        const wiring = new WireFramework(store, git, new GitFrameworkSource(), new FileHostWiring(root));
        let result: WiringResult;
        if (parsed.command === 'setup') {
            const [repository, ref, ...extra] = parsed.positionals;
            if (repository === undefined || ref === undefined || extra.length > 0) {
                throw new UsageError('Usage: pipeline setup <repository> <version|latest>');
            }
            result = wiring.setup(repository, ref);
        } else {
            const [ref, ...extra] = parsed.positionals;
            if (ref === undefined || extra.length > 0) {
                throw new UsageError('Usage: pipeline upgrade <version|latest>');
            }
            result = wiring.upgrade(ref);
        }
        const short = result.lock.commit.slice(0, 7);
        if (result.already) {
            this.print(json, result, `Already on ${result.lock.ref} (${short}) — nothing to do.`);
            return ExitCode.Done;
        }
        const failed = result.installs.filter((install) => !install.ok);
        const next = parsed.command === 'setup'
            ? "Next: fill the {{placeholders}} in pipeline.profile, run cl-pipeline-init for the rest, then commit (each clone then runs '.pipeline/bin/pipeline githooks install' once)."
            : `Next: commit on this branch${result.crossesMajor ? " with a 'Breaking-Changes: <how each breaking change was handled>' trailer (a major version was crossed)" : ''}, then open a PR — CI checks it as an upgrade-only branch (DST-FR-10).`;
        const text = [
            ...(result.preview === null ? [] : [result.preview, '']),
            `${parsed.command === 'setup' ? 'Set up' : 'Upgraded to'} ${result.lock.ref} (${short}) from ${result.repository}.`,
            `Wrote: ${result.written.join(', ')}`,
            ...result.installs.map((install) => `${install.name}: ${install.ok ? 'ok' : `FAILED — ${install.detail}`}`),
            ...this.ignoredWarning(result.ignored),
            next,
        ].join('\n');
        this.print(json, result, text);
        return failed.length === 0 ? ExitCode.Done : ExitCode.Refused;
    }

    // DST-FR-09 — a hidden shim or lock is never committed, and every other clone breaks. A warning: the files are written.
    private ignoredWarning(ignored: WiringResult['ignored']): Array<string> {
        if (ignored.length === 0) {
            return [];
        }
        const folder = ignored.map((item) => /'(.*)'$/.exec(item.rule)?.[1] ?? '').find((pattern) => /^\/?\.pipeline\/?$/.test(pattern));
        const fix = folder === undefined
            ? 'Fix: change the rule(s) above so these paths are committed (check with git check-ignore -v <path>).'
            : `Fix: change '${folder}' to '.pipeline/*' and add '!.pipeline/bin/', '!.pipeline/framework.lock', '!.pipeline/registry.json' — the run records under .pipeline/ stay ignored.`;
        return ['Warning: .gitignore hides files that must be committed:', ...ignored.map((item) => `  ${item.path} — ${item.rule}`), fix];
    }

    // DST-FR-17 (OP-D10) — the new-version notice. 'sync' checks the repository when the memory is a day old (notices, CI);
    // 'background' shows what is remembered and, if it's old, checks in a detached process (session start, status, pre-push).
    // Never throws, never blocks: no pin, no network, any error → no notice.
    private notice(root: string, mode: 'sync' | 'background', force = false): string | null {
        try {
            const wiring = new FileHostWiring(root);
            const lock = wiring.lock();
            const pin = wiring.pin();
            if (lock === null || pin === null) {
                return null;
            }
            const notices = new FrameworkNotices(frameworkCacheRoot(), new GitFrameworkSource(), () => new Date());
            if (force || notices.stale(pin.repository)) {
                if (mode === 'sync') {
                    notices.refresh(pin.repository);
                } else {
                    spawn(process.execPath, [CLI_PATH, 'notices', '--refresh', '--quiet', '--root', root], { detached: true, stdio: 'ignore' }).unref();
                }
            }
            return VersionNotice.compose(lock.ref, notices.read(pin.repository)?.releases ?? []);
        } catch {
            return null;
        }
    }

    // DST-FR-17 — `pipeline notices [--refresh] [--quiet]`.
    private notices(parsed: ParsedArguments, root: string, json: boolean): ExitCodeValue {
        const wiring = new FileHostWiring(root);
        const lock = wiring.lock();
        const notice = this.notice(root, 'sync', parsed.flags.has('refresh'));
        if (parsed.flags.has('quiet')) {
            return ExitCode.Done;
        }
        const text = lock === null
            ? 'There is no framework pin (.pipeline/framework.lock) to compare — run pipeline setup first.'
            : notice ?? `${lock.ref} is the newest release.`;
        this.print(json, { pinned: lock?.ref ?? null, notice }, text);
        return ExitCode.Done;
    }

    // CI-FR-11 — `pipeline githooks install [--check]`.
    private githooks(parsed: ParsedArguments, root: string, json: boolean): ExitCodeValue {
        if (parsed.positionals.length !== 1 || parsed.positionals[0] !== 'install') {
            throw new UsageError('Usage: pipeline githooks install [--check]');
        }
        const installer = new GitHooksInstaller(root, process.execPath, CLI_PATH);
        const checkOnly = parsed.flags.has('check');
        const changed = checkOnly ? false : installer.install();
        const problems = installer.check();
        const where = installer.directory();
        if (installer.portable() && !checkOnly && problems.length === 0) {
            // DST-FR-06 — committed hooks: say so, and what each clone needs.
            this.print(json, { installed: true, changed, problems }, changed
                ? 'Git hooks installed in .githooks/ (pre-commit, commit-msg, pre-push) — commit them; each clone runs \'pipeline githooks install\' once. Feedback only — CI is the authority.'
                : 'Git hooks already installed in .githooks/.');
            return ExitCode.Done;
        }
        const headline = checkOnly
            ? (problems.length === 0 ? `Git hooks installed in ${where}.` : 'Git hooks not installed:')
            : (changed ? `Git hooks installed in ${where}: pre-commit, commit-msg, pre-push (core.hooksPath). Feedback only — CI is the authority.` : `Git hooks already installed in ${where}.`);
        this.print(json, { installed: problems.length === 0, changed, problems }, [headline, ...problems.map((problem) => `  ${problem}`)].join('\n'));
        return problems.length === 0 ? ExitCode.Done : ExitCode.Refused;
    }

    // CI-FR-11 — what the installed git hooks run. Non-zero stops the git command; anything the engine can't answer stops it too.
    private githook(parsed: ParsedArguments, root: string, store: FileStateStore, git: GitCliRepository, model: RoomModel, clock: SystemClock): ExitCodeValue {
        const [name, ...rest] = parsed.positionals;
        const staged = new GitStagedChange(root);
        const profiles = new FileProfileSource(root);
        const skip = '(feedback — --no-verify skips this hook; CI does not)';
        switch (name) {
            case 'pre-commit': {
                const problems = new CheckStaged(store, git, model, profiles, staged).execute();
                if (problems.length === 0) {
                    return ExitCode.Done;
                }
                process.stderr.write(`pipeline pre-commit: refused ${skip}\n${problems.map((problem) => `  ${problem}`).join('\n')}\n`);
                return ExitCode.Refused;
            }
            case 'commit-msg': {
                const file = rest[0];
                if (file === undefined) {
                    throw new UsageError('Usage: pipeline githook commit-msg <message-file>');
                }
                const problem = new CheckMessage(git, model, profiles, staged).execute(readFileSync(file, 'utf8'));
                if (problem === null) {
                    return ExitCode.Done;
                }
                process.stderr.write(`pipeline commit-msg: ${problem} ${skip}\n`);
                return ExitCode.Refused;
            }
            case 'pre-push': {
                const cache = new GitHooksInstaller(root, process.execPath, CLI_PATH).cachePath();
                const branchResult = this.ci({ command: 'ci', positionals: [], options: new Map([['cache', cache]]), flags: new Set(['in-progress']) }, root, store, git, model, clock, false);
                // SKL-FR-08 (OP-S1) — then the audit of every run in the tree.
                const result = branchResult === ExitCode.Done ? this.check(root, store, model, clock, false, process.stderr) : branchResult;
                if (result !== ExitCode.Done) {
                    process.stderr.write(`pipeline pre-push: refused ${skip}\n`);
                }
                return result;
            }
            default:
                throw new UsageError('Usage: pipeline githook pre-commit | commit-msg <message-file> | pre-push');
        }
    }

    // HK-FR-09 — `pipeline hooks install [--check]`. Install merges and then checks, so a hook switched off is still reported.
    private hooks(parsed: ParsedArguments, root: string, json: boolean): ExitCodeValue {
        if (parsed.positionals.length !== 1 || parsed.positionals[0] !== 'install') {
            throw new UsageError('Usage: pipeline hooks install [--check]');
        }
        const installer = new InstallHooks(new FileClaudeSettings(root, 'settings.json'), new FileClaudeSettings(root, 'settings.local.json'), hookSettings(root));
        const checkOnly = parsed.flags.has('check');
        const changed = checkOnly ? false : installer.install();
        const problems = installer.check();
        const where = join(root, '.claude', 'settings.json');
        const headline = checkOnly
            ? (problems.length === 0 ? `Hooks installed in ${where}: all four entries run this engine.` : `Hooks not installed in ${where}:`)
            : (changed ? `Hooks installed in ${where}: SessionStart, UserPromptSubmit, PreToolUse, PostToolUse. Commit it with the branch.` : `Hooks already installed in ${where}.`);
        this.print(json, { installed: problems.length === 0, changed, problems }, [headline, ...problems.map((problem) => `  ${problem}`)].join('\n'));
        return problems.length === 0 ? ExitCode.Done : ExitCode.Refused;
    }

    // HK-FR-01 / HK-FR-05 / HK-FR-06 / HK-FR-07 — `pipeline hook <event>`: the harness pipes its JSON to stdin. For the tool
    // events exit 0 lets the call through and exit 2 blocks it (PreToolUse) or reports to the agent (PostToolUse); the context
    // events always exit 0 with additionalContext.
    private hook(parsed: ParsedArguments): ExitCodeValue {
        const [event, ...extra] = parsed.positionals;
        if (event === undefined || !HOOK_EVENTS.has(event) || extra.length > 0) {
            throw new UsageError(`Usage: pipeline hook ${[...HOOK_EVENTS].join('|')} [--root <host>]   (reads the harness JSON from stdin)`);
        }
        const raw = readFileSync(0, 'utf8');
        const reply = this.hookHandler(parsed, event).handle(raw);
        process.stdout.write(reply.stdout);
        process.stderr.write(reply.stderr);
        return reply.exitCode;
    }

    private hookHandler(parsed: ParsedArguments, event: string): { handle(raw: string): HookReply } {
        switch (event) {
            case 'pre-tool-use':
                return new PreToolUseHook(
                    (cwd, path) => this.engineCall(() => {
                        const root = this.hookRoot(parsed, cwd);
                        const guard = new GuardWrite(new FileStateStore(root), new GitCliRepository(root), new RoomModelFile(ROOMS_JSON).load(), new FileProfileSource(root));
                        return guard.execute(new HostPath(root).relativeOf(cwd, path));
                    }),
                    (cwd, toolUseId, command) => this.engineCall(() => this.shellWatch(this.hookRoot(parsed, cwd)).before(toolUseId, command)),
                );
            case 'post-tool-use':
                return new PostToolUseHook((cwd, toolUseId, command) => this.engineCall(() => {
                    const result = this.shellWatch(this.hookRoot(parsed, cwd)).after(toolUseId, command);
                    return new ShellWatchPrinter().format(result);
                }));
            default: {
                const sessionStart = event === 'session-start';
                return new ContextHook(sessionStart ? 'SessionStart' : 'UserPromptSubmit', (cwd) => this.engineCall(() => {
                    const root = this.hookRoot(parsed, cwd);
                    const model = new RoomModelFile(ROOMS_JSON).load();
                    const context = new ReadRoomContext(new FileStateStore(root), new GitCliRepository(root), model, new FileRoomBriefSource(FRAMEWORK_ROOT, model)).execute();
                    const printer = new RoomContextPrinter(model);
                    return sessionStart ? printer.sessionStart(context) : printer.everyPrompt(context);
                }), (cwd) => (sessionStart ? this.notice(this.hookRoot(parsed, cwd), 'background') : null));
            }
        }
    }

    private hookRoot(parsed: ParsedArguments, cwd: string): string {
        return parsed.options.get('root') ?? GitCliRepository.topLevel(cwd);
    }

    private shellWatch(root: string): WatchShellCommand {
        return new WatchShellCommand(new FileStateStore(root), new GitCliRepository(root), new RoomModelFile(ROOMS_JSON).load(), new FileProfileSource(root),
            new GitWorkingTree(root), new FileSnapshotStore(root), new SystemClock());
    }

    // HK-FR-03 — a refusal's code travels with its message, so the agent sees why the hook failed closed.
    private engineCall<T>(call: () => T): T {
        try {
            return call();
        } catch (error: unknown) {
            throw error instanceof PipelineRefusal ? new Error(`${error.code}: ${error.message}`) : error;
        }
    }

    private catalogue(): FileConstraintCatalogue {
        return new FileConstraintCatalogue(CONSTRAINTS_JSON);
    }

    // ENG-FR-12 — the real gate runner: constraints.json + today's validators + judgments + resolutions + reports.
    private gateRunner(root: string, model: RoomModel, clock: SystemClock, reports: FileReportWriter = new FileReportWriter(root), ci = false): ConstraintGateRunner {
        const profile = this.profileOf(root);
        return new ConstraintGateRunner(model, this.catalogue(), new EvaluatorRegistry(new DefaultEvaluators(REGISTRY_JSON, hookSettings(root), model).all()), new FileJudgmentStore(root),
            new FileResolutionStore(root), reports, clock,
            (run, full) => {
                const branchSlug = run.branch.replaceAll('/', '--');
                // B8 — a run from another branch (merged into this tree) is scoped to its own commits, not to this branch's diff.
                const base = run.branch === new GitCliRepository(root).currentBranch() ? undefined : new GitFileHistory(root).runRange(branchSlug) ?? undefined;
                return { hostRoot: root, branchSlug, run, docsHome: profile?.docsHome ?? null, full, profile, ci, ...(base === undefined ? {} : { base }) };
            });
    }

    private profileOf(root: string): PipelineProfile | null {
        try {
            return new FileProfileSource(root).load();
        } catch {
            return null;
        }
    }

    private single(parsed: ParsedArguments, usage: string): string {
        const value = parsed.positionals[0];
        if (value === undefined || parsed.positionals.length > 1) {
            throw new UsageError(`Usage: pipeline ${usage}`);
        }
        return value;
    }

    private print(json: boolean, data: unknown, text: string): void {
        process.stdout.write(`${json ? JSON.stringify(data, null, 2) : text}\n`);
    }

    private fail(error: unknown): ExitCodeValue {
        if (error instanceof UsageError) {
            process.stderr.write(`usage-error: ${error.message}\n`);
            return ExitCode.UsageError;
        }
        if (error instanceof PipelineRefusal) {
            process.stderr.write(`${error.code}: ${error.message}\n`);
            return CONFIGURATION_REFUSALS.has(error.code) ? ExitCode.UsageError : ExitCode.Refused;
        }
        process.stderr.write(`error: ${(error as Error).message}\n`);
        return ExitCode.UsageError;
    }
}

process.exitCode = new CommandLine().run(process.argv.slice(2));
