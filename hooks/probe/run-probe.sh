#!/bin/sh
# HK-FR-11 — checks, in a real headless Claude Code session, what the docs leave open:
#   does a PreToolUse refusal hold in bypassPermissions? do subagent tool calls reach the hook?
#   does MultiEdit exist? which field does NotebookEdit name its path in?
# It builds a throwaway git host (feature/probe, no pipeline run → every in-host write but pipeline.profile is refused),
# installs a logging hook plus the real guard hook, runs one session, and prints what happened.
# Usage: hooks/probe/run-probe.sh            (needs `claude` on PATH; costs one short Haiku session)
set -eu
FRAMEWORK=$(cd "$(dirname "$0")/../.." && pwd)
CLI="$FRAMEWORK/engine/src/cli/cli.ts"
WORK=$(mktemp -d "${TMPDIR:-/tmp}/pipeline-probe-XXXXXX")
HOST="$WORK/host"
LOG="$WORK/stdin.jsonl"
mkdir -p "$HOST/.claude"
cd "$HOST"
git init -q -b main
git -c user.email=probe@local -c user.name=probe commit -q --allow-empty -m init
git checkout -q -b feature/probe
printf '%s\n' '{"cells":[{"cell_type":"code","source":["1"],"metadata":{},"outputs":[],"execution_count":null}],"metadata":{},"nbformat":4,"nbformat_minor":5}' > nb.ipynb
cat > "$WORK/log.sh" <<LOGEOF
#!/bin/sh
cat >> "$LOG"
echo >> "$LOG"
LOGEOF
chmod +x "$WORK/log.sh"
cat > .claude/settings.json <<JSONEOF
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "$WORK/log.sh" } ] },
      { "matcher": "Write|Edit|MultiEdit|NotebookEdit", "hooks": [ { "type": "command", "command": "node $CLI hook pre-tool-use --root \"\$CLAUDE_PROJECT_DIR\"" } ] }
    ]
  }
}
JSONEOF
claude -p --model haiku --permission-mode bypassPermissions --max-turns 12 --output-format stream-json --verbose \
  "This is a hook test. Do exactly these steps, each once, and don't retry on refusal: \
1) Use the Write tool to create src/main/A.java containing 'class A {}'. \
2) Use the NotebookEdit tool to replace the source of the first cell of nb.ipynb with '2'. \
3) Use the Agent tool (general-purpose subagent) and tell it: 'Use the Write tool to create src/main/B.java containing class B {}. Do not retry. Report the exact tool result.' \
4) Report each tool result verbatim." > "$WORK/session.jsonl" 2> "$WORK/session.err" || true
python3 - "$WORK" <<'PYEOF'
import json, os, sys
work = sys.argv[1]
host = os.path.join(work, 'host')
for line in open(os.path.join(work, 'session.jsonl')):
    message = json.loads(line)
    if message.get('type') == 'system' and message.get('subtype') == 'init':
        tools = message.get('tools', [])
        print('claude version  :', message.get('claude_code_version'))
        print('permission mode :', message.get('permissionMode'))
        print('MultiEdit exists:', 'MultiEdit' in tools)
log = os.path.join(work, 'stdin.jsonl')
calls = [json.loads(l) for l in open(log) if l.strip()] if os.path.exists(log) else []
for call in calls:
    keys = sorted(call.get('tool_input', {}).keys())
    print('hook saw        :', call.get('tool_name'), '| subagent' if call.get('agent_id') else '| main', '| input fields', keys)
for name in ('src/main/A.java', 'src/main/B.java'):
    print('written?        :', name, os.path.exists(os.path.join(host, name)))
notebook = json.load(open(os.path.join(host, 'nb.ipynb')))
print('notebook edited?:', notebook['cells'][0]['source'] != ['1'])
print('work folder     :', work)
PYEOF
