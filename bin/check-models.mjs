#!/usr/bin/env node
// check-models.mjs — the RUNBOOK step 10 model gate: did every agent of this
// Claude Code session run on its own model, with no safety-classifier stop? An
// agent's own model is the one its definition pins (.claude/agents/: sec-report.md
// on Opus 5.6, sec-challenge.md on Mythos 5.2) or, for Claude Code's built-in web page
// reader, the one it was started on (Haiku); else the session's. Any stop and any
// other model blocks, security work included: the maintainer wants to know each time
// (RUNBOOK "Model discipline"). Prints one line per such agent and per security agent
// (running ones too: run it at their first reply), then a verdict; exit 1
// means pause that work, tell the maintainer, and commit it only on their answer.
// run: node bin/check-models.mjs [--session <id or session.jsonl>]
// (default: $CLAUDE_CODE_SESSION_ID, the session running the command)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const given = args.includes('--session') ? args[args.indexOf('--session') + 1] : process.env.CLAUDE_CODE_SESSION_ID;
const projectDir = path.join(os.homedir(), '.claude', 'projects', process.cwd().replace(/[^A-Za-z0-9]/g, '-'));
const file = given?.endsWith('.jsonl') ? given : given && path.join(projectDir, `${given}.jsonl`);
if (!file || !fs.existsSync(file)) {
    console.error(`check-models: no session transcript found (${file || 'no --session and no CLAUDE_CODE_SESSION_ID'}); the gate cannot pass unchecked`);
    process.exit(2);
}

// The harness's own notice after a stop is a meta user row; quotes of it elsewhere
// (tool output, a relayed report) are not stops.
const STOP = 'Your response above was stopped by a safety classifier';
// The agent types whose definition (.claude/agents/<type>.md) pins a model: every security
// judgment and live check, and its second check (pkp-e2e-sec security_policy.md "Who judges").
const PINNED = { 'sec-report': 'claude-opus-5-6', 'sec-challenge': 'claude-mythos-5-2' };

function scan(jsonl) {
    const models = new Map();
    let stops = 0;
    for (const line of fs.readFileSync(jsonl, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        let row; try { row = JSON.parse(line); } catch { continue; }
        const content = row.message?.content;
        const text = typeof content === 'string' ? content : JSON.stringify(content ?? '');
        if (row.type === 'user' && row.isMeta && text.replace(/^[\["{\s]*(type":"text","text":")?/, '').startsWith(STOP)) stops++;
        const m = row.message?.model;
        if (row.type === 'assistant' && m && m !== '<synthetic>') models.set(m, (models.get(m) || 0) + 1);
    }
    return { models, stops };
}

const main = scan(file);
const sessionModel = [...main.models].sort((a, b) => b[1] - a[1])[0]?.[0];
const agents = [{ name: 'orchestrator', ...main }];
const dir = path.join(path.dirname(file), path.basename(file, '.jsonl'), 'subagents');
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')) : []) {
    const metaFile = path.join(dir, f.replace(/\.jsonl$/, '.meta.json'));
    const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
    const s = scan(path.join(dir, f));
    agents.push({ name: meta.description || f, pinned: PINNED[meta.agentType] || (meta.isBuiltIn && meta.agentType === 'web-fetch' && meta.model), type: meta.agentType, ...s });
}

let blocked = 0;
for (const a of agents) {
    const other = [...a.models].filter(([m]) => m !== (a.pinned || sessionModel));
    if (!other.length && !a.stops) {
        // Always a line for a pinned agent, so a check at its first reply shows its model, not silence.
        if (PINNED[a.type] && !a.models.size) console.log(`waiting  ${a.name}: no reply yet (the ${a.type} agent, pinned to ${a.pinned}); run this again`);
        else if (a.pinned && (PINNED[a.type] || a.pinned !== sessionModel)) console.log(`allowed  ${a.name}: served ${a.pinned} (the ${a.type} agent, on its own model)`);
        continue;
    }
    const what = [a.stops && `${a.stops} classifier stop(s)`, other.length && `served ${other.map(([m, n]) => `${m} ×${n}`).join(', ')}`].filter(Boolean).join('; ');
    blocked++;
    console.log(`BLOCKED  ${a.name}: ${what}`);
}
console.log(`${agents.length} agents on ${sessionModel}: ${blocked ? `${blocked} blocked: pause that work, tell the maintainer, commit it only on their answer (RUNBOOK "Model discipline")` : 'gate passes'}`);
process.exit(blocked ? 1 : 0);
