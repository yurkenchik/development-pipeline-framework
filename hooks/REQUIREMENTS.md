> **Status:** approved by the owner 2026-12-07 (OP-H1..H4 as proposed) · **H1–H4 built** (43 tests) — harness probe pending (HK-FR-11), awaiting owner validation.
> **Last updated at:** 2026-12-08 · **Gap G2 (harness hooks + drift detection).** Specs it implements: [`ENFORCEMENT-LAYERS.md`](../ENFORCEMENT-LAYERS.md) Layer 1 and Layer 3 · [`ROOMS.md`](../milestones/07-orchestrator/ROOMS.md) §2, §3.2, §5, §7. Builds on the engine: [`engine/REQUIREMENTS.md`](../engine/REQUIREMENTS.md) (OP-2). Decisions: FW-DEC-01, 11, 26, 27, 29.

# Harness Hooks — Requirements

- **Feature Code:** `HK`
- **Author / owner:** framework owner
- **Status:** approved
- **Last updated at:** 2026-12-08

---

## 0. Summary

The engine answers *may this be written now?*, but nothing asks it before the agent writes. G2 adds the Claude Code hooks that do. Every write the agent makes is checked first. The agent cannot run the human-only commands. The current room is put in front of the agent at session start and at every prompt.

The hooks are thin. Each one is a `pipeline hook <event>` command of the same engine, so the answer is the same whoever asks (ENG-BR-01). They never decide a write themselves; they translate the harness's JSON into an engine question and the engine's answer back into the harness's JSON.

**Out of scope for G2:** git hooks and GitHub CI (G7 — the authority; Layer 1 only prevents), validators (G6), distribution and the `pipeline` shim (G10), CI rebuilding state from history (tamper-resistance decision).

---

## 1. Business Requirements (`HK-BR-NN`)

### HK-BR-01: The agent cannot write outside the room, through any tool
- **Acceptance:** a write the engine refuses is refused before it happens for the file tools. A write through Bash is caught right after it happens, recorded, and blocks `advance` until the human settles it.
- **Tests:** `HK-BR-01-E2E-TST-01`
- **Linked to:** FW-DEC-26, ROOMS §2

### HK-BR-02: Human-only steps stay human-only
`approve`, `escape` and `resolve` can't be run by the agent, and the agent can't write attestations, run state or run records.
- **Acceptance:** each is refused from the agent with a reason that tells the human what to type.
- **Tests:** `HK-BR-02-E2E-TST-01`
- **Linked to:** FW-DEC-27, OP-2 (engine)

### HK-BR-03: The agent always knows the room
- **Acceptance:** session start and every prompt carry the room, mode, slice, parked items for the room, open violations and the brief's "Belongs here / Belongs elsewhere" lines. Each drift flag is logged in the run's history.
- **Tests:** `HK-BR-03-E2E-TST-01`
- **Linked to:** FW-DEC-29, ROOMS §5

### HK-BR-04: Fail closed
- **Acceptance:** if the engine can't answer (unreadable state, bad profile, crash, unparseable hook input), the action is refused with the engine's error. A broken pipeline never lets a write through.
- **Tests:** `HK-BR-04-UNIT-TST-01`

---

## 2. Technical / Functional Requirements (`HK-FR-NN`)

### Slice H1 — Write guard

### HK-FR-01: `pipeline hook pre-tool-use` checks every file-tool write
Reads the PreToolUse JSON from stdin. For `Write`, `Edit`, `MultiEdit` (if the build has it) and `NotebookEdit`, it takes the path, makes it relative to the host root and asks `can-write`. Refused → exit 2 with the engine's reason on stderr, which the harness feeds to the agent; the docs say exit 2 blocks even where a JSON body would allow. Allowed → exit 0, no output (normal permissions still apply). Paths outside the host are not the pipeline's to refuse.
- **Acceptance:** each tool's path field is read (`file_path`; `notebook_path` for NotebookEdit — to be confirmed by HK-FR-11); a refused path is blocked with the reason; `../` and symlinked paths resolve as `can-write` does.
- **Tests:** `HK-FR-01-UNIT-TST-01` (each tool), `HK-FR-01-UNIT-TST-02` (deny JSON shape), `HK-FR-01-INT-TST-01` (real harness probe, see HK-FR-11)

### HK-FR-02: No open run
| Branch | Writes the hook allows |
|--------|------------------------|
| Work branch (`feature/` … `infra/`), no run yet | `pipeline.profile` only — the reason says "run `pipeline init`" |
| Run started, RunStart not passed | what `can-write` allows before RunStart (profile + run-start evidence) |
| `main`, `development`, unknown prefix | **OP-H1** |
- **Tests:** `HK-FR-02-UNIT-TST-01`

### HK-FR-03: Fail closed
Any engine exception, unparseable stdin, or a write tool with no path → exit 2 with the error on stderr.
- **Tests:** `HK-FR-03-UNIT-TST-01`

### Slice H2 — Bash guard

### HK-FR-04: Human-only commands are refused from Bash
A Bash command that invokes the engine with `approve`, `escape` or `resolve` is denied, whatever the spelling (`node …/cli.ts`, `pipeline`, env prefixes, `&&` chains, `sh -c`). The reason names the command the human should type themselves (in their own terminal).
A heredoc's body is text, not a command (a file being written that mentions these words is not a call), unless the heredoc feeds a shell (`bash`, `sh`, `eval`, `source`, …).
- **Tests:** `HK-FR-04-UNIT-TST-01` (spellings), `HK-FR-04-UNIT-TST-02` (allowed commands pass: `status`, `advance`, `park`, `judge`, `gate`, `slice start`, `test`, `align`, `can-write`), `HK-FR-04-UNIT-TST-03` (heredoc bodies)

### HK-FR-05: Bash writes are caught by diff (**OP-H2**)
Before a Bash call, the hook records a snapshot of the working tree: `git status --porcelain -z --untracked-files=all` plus size and mtime of each listed path, and a hash of every file under `.pipeline/state`, `.pipeline/attestations` and `.pipeline/runs`. After the call, `pipeline hook post-tool-use` compares. Each changed path is asked `can-write`. Changes made by an allowed engine command to engine-owned paths are expected. A command is read as an engine call when every part of it, split on `;` `|` `&` `&&` `||` outside quotes, is an agent engine command or a read-only filter, with no file redirection (`2>&1` and `>/dev/null` write no file) and no command substitution; when it is not, the violation says why.
When the command moved HEAD (checkout, switch, merge, pull), a changed path whose content now equals the new HEAD's was written by git, not the agent, and is not charged; what the new commits contain is judged per commit by `CommitRooms` (pre-push, CI).
Each refused change:
1. becomes `VIO-NNN · date · path · room · command` in the run state and history;
2. is reported to the agent (`decision: block` with the list and the reasons);
3. keeps `advance` refused while open. Only the human settles it: `pipeline resolve VIO-NNN --as passed --reason "<text>"` after restoring or accepting the change. Several at once share one reason: list them or give a range (`VIO-036..VIO-113`); all are resolved or none.
The hook never reverts a file.
- **Tests:** `HK-FR-05-UNIT-TST-01` (diff), `HK-FR-05-UNIT-TST-02` (engine's own writes expected), `HK-FR-05-UNIT-TST-03` (open violation blocks advance), `HK-FR-05-UNIT-TST-05` (a HEAD move is not charged), `HK-FR-05-UNIT-TST-06` / `-07` (engine-call reading and its reason), `HK-FR-05-INT-TST-01`, `G3-UNIT-TST-02` (several at once), `HK-FR-05-E2E-TST-01`

### Slice H3 — Room awareness and drift

### HK-FR-06: Session start
`pipeline hook session-start` returns the `status` text as `additionalContext`, plus the room brief's purpose. No run → which command opens one.
- **Tests:** `HK-FR-06-UNIT-TST-01`

### HK-FR-07: Every prompt
`pipeline hook user-prompt-submit` returns: room · mode · slice, parked items for the room, open `NeedsConsideration` and violations, and the brief's "Belongs here / Belongs elsewhere" table, read from the brief file. Under 10,000 characters (the harness limit); trimmed from the table first, never from the room line.
- **Tests:** `HK-FR-07-UNIT-TST-01`, `HK-FR-07-UNIT-TST-02` (size cap)

### HK-FR-08: `pipeline drift "<summary>" --belongs <room>`
The agent logs each drift flag it raised. Adds a `drift` history line; `status` shows the run's drift count. Never moves the run, never blocks (FW-DEC-29).
- **Tests:** `HK-FR-08-UNIT-TST-01`

### Slice H4 — Install

### HK-FR-09: `pipeline hooks install [--check]`
Merges the four hook entries (`node "<engine>/src/cli/cli.ts" hook <event> --root "$CLAUDE_PROJECT_DIR"`) (SessionStart, UserPromptSubmit, PreToolUse on `Write|Edit|MultiEdit|NotebookEdit|Bash`, PostToolUse on `Bash`) into the host's `.claude/settings.json`. It is idempotent and keeps every other entry. `--check` exits 1 if any entry is missing or points at another framework path, or `disableAllHooks` is on in `settings.json` / `settings.local.json`. Both files are never-writable by the agent (rooms.json), so it can't unhook itself; a Bash edit becomes a violation (HK-FR-05).
- **Tests:** `HK-FR-09-UNIT-TST-01` (merge keeps others), `HK-FR-09-UNIT-TST-02` (idempotent), `HK-FR-09-UNIT-TST-03` (`--check`)

### HK-FR-10: RunStart checks the hooks are installed
New constraint `RS-06` (mechanical, Blocking): `hooks install --check` passes. (`RS-05` was already the Hardening set; IDs are never reused.) Without it, Layer 1 isn't there and the run must not open.
- **Tests:** `HK-FR-10-UNIT-TST-01`

### HK-FR-11: Harness facts verified, not assumed
These points aren't settled by the Claude Code docs. `hooks/probe/run-probe.sh` checks them in a real headless session (a logging hook beside the guard) before H1 is called done. The owner runs it: a nested bypass-permissions session is the owner's call, not the agent's. The results are recorded in `hooks/HARNESS-FACTS.md` with the Claude Code version:
- whether a PreToolUse `deny` holds in auto and bypassPermissions modes;
- whether subagent tool calls reach the hooks;
- whether the user's `!` commands reach the hooks;
- whether `MultiEdit` exists, and the `NotebookEdit` path field.

If a fact comes out against us (e.g. subagents bypass the hooks), it is recorded as a known hole with its backstop (G7 CI). It is never papered over.
- **Tests:** `HK-FR-11-INT-TST-01`

---

## 3. Points settled with the owner (2026-12-07)

| # | Point | Settled |
|---|-------|----------|
| OP-H1 | Writes on `main`, `development`, or an unknown branch prefix in a governed host. | Refuse every in-host write. Work happens only on a work branch (FW-DEC-31). |
| OP-H2 | Bash can write any file. Command parsing can't be complete. | Catch by diff after the call (HK-FR-05). Record a violation that blocks `advance` until the human settles it. Never auto-revert. |
| OP-H3 | Where the human types `escape` / `resolve`. | Their own terminal. If HK-FR-11 shows `!` commands skip the hooks, `!` works too. |
| OP-H4 | Adding the hooks check changes the RunStart gate (96 → 97 constraints). | Add it — as `RS-06`, since `RS-05` was taken. |

---

## 4. Delivery order

H1 → H2 → H3 → H4, each tests-first, each paused for owner validation.
