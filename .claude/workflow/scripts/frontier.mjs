#!/usr/bin/env node
// The frontier of a spec: the next actions of step 11 of the skill develop (coordinate.md).
// The script decides, the coordinator executes (R4-Q1, R5-Q1, R5-Q2 of spec #1). The script
// starts and archives nothing itself.
//
// Usage: node scripts/frontier.mjs <spec-n> [--root <dir>] [--fixture <file>] [--now <ISO time>] < sessions.json
//
// In a repository that uses the package, the script is .claude/workflow/scripts/frontier.mjs.
//
// Input:
//   <spec-n>          The number of the spec issue.
//   --root <dir>      The root of the repository with .claude/workflow/config.md. Default: the
//                     result of "git rev-parse --show-toplevel" in the working directory.
//   stdin             The states of the sessions as JSON, from the coordinator:
//                     [{ "ticket": 10, "session_id": "session_…", "status": "working",
//                        "last_push_at": "2026-12-19T10:00:00Z" }]
//                     "status" is the value of get_session as it is: "status_bucket" of a cloud
//                     session or "state" of a desktop session. Only "working" means "runs".
//                     "archived" means: the session is archived. "last_push_at" can be null: then
//                     the script reads the ticket branch with git.
//                     Optional fields of a session: "environment" ("cloud" or "desktop", default:
//                     the environment of the coordinator), "report" ("merged" or "blocked": the
//                     session sent this report), "started_at" (ISO time, used when the branch has
//                     no push), "asked" (true: the developer has the question of ask_developer
//                     already). Empty stdin is [].
//   --fixture <file>  Read the data of GitHub and git from a JSON file, not from the network.
//   --now <ISO time>  The current time. Default: the clock.
//   CLAUDE_CODE_REMOTE=true selects the cloud rules. Otherwise the desktop rules apply.
//
// Output: JSON on stdout with the field "actions". Each action has "action" and "reason":
//   start            A released ticket with a start prompt, without an open blocker and without a
//                    session that is not archived.
//   archive          A session of a ticket that is closed, with its PR merged into the spec branch.
//   archive_by_hand  The same, for a session of the other environment. The developer archives it.
//   ask_developer    A local session (environment "desktop") without a report, without "asked",
//                    and without a push for more than 2 hours (R5-Q2).
//   open_spec_pr     All tickets are closed and merged, and no spec PR is open (step 12).
//   wait             No start, ask_developer or open_spec_pr. The reason names what each open
//                    ticket waits for. It can follow an archive action.
// The field "check_in_minutes" is 60 when a cloud coordinator schedules the next check-in, else null.
//
// Exit codes: 0 done, 1 GitHub or git failed, 2 wrong usage.

import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STALE_PUSH_HOURS = 2;
export const CHECK_IN_MINUTES = 60;
export const READY_LABEL = 'ready-for-agent';
export const BLOCKED_LABEL = 'blocked';
const CONFIG_FILE = '.claude/workflow/config.md';
const HOUR_MS = 60 * 60 * 1000;

// "cloud" when CLAUDE_CODE_REMOTE is "true", else "desktop".
export function environmentOf(env) {
  return env.CLAUDE_CODE_REMOTE === 'true' ? 'cloud' : 'desktop';
}

// Returns the text of the section "## <heading>" of a Markdown body, or null.
export function sectionOf(body, heading) {
  const lines = String(body ?? '').split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

// The issue numbers of the section "Blocked by". A reference to another repository
// ("owner/repo#12") is not a blocker of this spec.
export function parseBlockers(body) {
  const section = sectionOf(body, 'Blocked by');
  if (section === null) return [];
  return [...section.matchAll(/(?<![\w/.-])#(\d+)\b/g)].map((match) => Number(match[1]));
}

// The spec branch and the ID of the coordinator from the section "Tickets" of the spec.
export function parseSpec(body) {
  const text = String(body ?? '');
  return {
    specBranch: text.match(/Spec branch:\s*`([^`]+)`/)?.[1] ?? null,
    coordinator: text.match(/Coordinator session:\s*`([^`]+)`/)?.[1] ?? null,
  };
}

// A slug from a title: lower case, at most 5 words, hyphens, never the word "claude" (.claude/skills/develop/rules.md).
export function slugOf(title) {
  return String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((word) => word && word !== 'claude')
    .slice(0, 5)
    .join('-');
}

// The start prompt of a ticket (first code block of "## Start prompt") with the ID of the
// coordinator filled in, and the ticket branch. Without a line "Ticket-Branch", the branch comes
// from the title and the prompt gets the line (coordinate.md, "Start a ticket session").
export function startPromptOf(ticket, coordinator) {
  const section = sectionOf(ticket.body, 'Start prompt') ?? '';
  let prompt = section.match(/```[^\n]*\n([\s\S]*?)```/)?.[1]?.trim() ?? null;
  let branch = prompt?.match(/^Ticket-Branch:\s*(\S+?)\.?(?:\s|$)/m)?.[1] ?? null;
  if (!branch) branch = `ticket/${ticket.number}-${slugOf(ticket.title)}`;
  if (prompt !== null) {
    if (coordinator) prompt = prompt.replaceAll('<session-id>', coordinator);
    if (!/^Ticket-Branch:/m.test(prompt)) {
      prompt += `\nTicket-Branch: ${branch}. Arbeite auf diesem Branch, auch wenn die Session einen anderen Branch nennt.`;
    }
  }
  return { prompt, branch };
}

function labelsOf(ticket) {
  return (ticket.labels ?? []).map((label) => (typeof label === 'string' ? label : label.name));
}

// The PR of a ticket into the spec branch: head "ticket/<n>-…" or a body with "Closes #<n>".
// A merged PR wins over an open one, an open one over a closed one.
export function prOf(ticket, pulls, specBranch) {
  const n = ticket.number;
  const closes = new RegExp(`\\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\\s+#${n}\\b`, 'i');
  const candidates = pulls.filter(
    (pr) =>
      pr.base?.ref === specBranch &&
      (String(pr.head?.ref ?? '').startsWith(`ticket/${n}-`) || closes.test(pr.body ?? '')),
  );
  const rank = (pr) => (pr.merged_at ? 0 : pr.state === 'open' ? 1 : 2);
  return candidates.sort((a, b) => rank(a) - rank(b) || b.number - a.number)[0] ?? null;
}

// A ticket is done when it is closed and its PR is merged into the spec branch, or when it is
// closed as not planned.
function doneOf(ticket, pr) {
  if (ticket.state !== 'closed') return false;
  return Boolean(pr?.merged_at) || ticket.state_reason === 'not_planned';
}

function hoursSince(time, now) {
  const at = Date.parse(time);
  if (Number.isNaN(at)) return null;
  return (now.getTime() - at) / HOUR_MS;
}

// The decision. world holds the data of GitHub and git:
//   { spec: {number, body}, tickets: [{number, title, state, state_reason, labels, body}],
//     issues: {<n>: "open"|"closed"} (blockers outside the spec), pulls: [...],
//     branches: {<branch>: <ISO time of the last commit>}, spec_pr: {number, html_url} | null }
export function decide(world, sessions, { environment, now }) {
  const { specBranch, coordinator } = parseSpec(world.spec.body);
  const tickets = [...world.tickets].sort((a, b) => a.number - b.number);
  const byNumber = new Map(tickets.map((ticket) => [ticket.number, ticket]));
  const pulls = world.pulls ?? [];
  const actions = [];
  const waits = [];

  const stateOf = (n) => byNumber.get(n)?.state ?? world.issues?.[n] ?? 'unknown';
  const info = new Map(
    tickets.map((ticket) => {
      const pr = prOf(ticket, pulls, specBranch);
      return [ticket.number, { pr, done: doneOf(ticket, pr) }];
    }),
  );

  for (const session of sessions) {
    const ticket = byNumber.get(session.ticket);
    if (!ticket || session.status === 'archived') continue;
    const { pr, done } = info.get(ticket.number);
    const env = session.environment ?? environment;
    if (done) {
      const how = pr?.merged_at
        ? `PR #${pr.number} is merged into ${specBranch} and the ticket is closed`
        : 'the ticket is closed as not planned';
      const action = env === environment ? 'archive' : 'archive_by_hand';
      const reason =
        action === 'archive'
          ? `Ticket #${ticket.number}: ${how}.`
          : `Ticket #${ticket.number}: ${how}. The session runs in the ${env} environment, the coordinator in the ${environment} environment: archive it by hand.`;
      actions.push({ action, ticket: ticket.number, session_id: session.session_id, environment: env, reason });
      continue;
    }
    if (env !== 'desktop' || session.report || session.asked || pr?.merged_at) continue;
    const branch = startPromptOf(ticket, coordinator).branch;
    const lastPush = session.last_push_at ?? world.branches?.[branch] ?? null;
    const reference = lastPush ?? session.started_at ?? null;
    const hours = reference ? hoursSince(reference, now) : null;
    if (hours !== null && hours > STALE_PUSH_HOURS) {
      const what = lastPush ? `the last push of ${branch} is` : `the session started, without a push,`;
      actions.push({
        action: 'ask_developer',
        ticket: ticket.number,
        session_id: session.session_id,
        environment: env,
        hours_since_push: Math.round(hours * 10) / 10,
        reason: `Ticket #${ticket.number}: no report, and ${what} ${hours.toFixed(1)} hours old (limit ${STALE_PUSH_HOURS}). Ask the developer whether to continue the ticket in a new session.`,
      });
    }
  }

  const withSession = new Set(
    sessions.filter((session) => session.status !== 'archived').map((session) => session.ticket),
  );
  for (const ticket of tickets) {
    if (ticket.state === 'closed') {
      const { pr, done } = info.get(ticket.number);
      if (!done) waits.push(`#${ticket.number} is closed, but no PR into ${specBranch} is merged${pr ? ` (PR #${pr.number})` : ''}`);
      continue;
    }
    if (withSession.has(ticket.number)) {
      waits.push(`#${ticket.number} has a session`);
      continue;
    }
    const labels = labelsOf(ticket);
    if (labels.includes(BLOCKED_LABEL)) {
      waits.push(`#${ticket.number} waits for the developer (label ${BLOCKED_LABEL})`);
      continue;
    }
    if (!labels.includes(READY_LABEL)) {
      waits.push(`#${ticket.number} is not released (no label ${READY_LABEL})`);
      continue;
    }
    const open = parseBlockers(ticket.body).filter((n) => stateOf(n) !== 'closed');
    if (open.length > 0) {
      waits.push(`#${ticket.number} waits for ${open.map((n) => `#${n}`).join(', ')}`);
      continue;
    }
    const { prompt, branch } = startPromptOf(ticket, coordinator);
    if (prompt === null) {
      waits.push(`#${ticket.number} has no section "Start prompt" with a code block`);
      continue;
    }
    actions.push({
      action: 'start',
      ticket: ticket.number,
      title: `Ticket #${ticket.number}: ${ticket.title}`,
      branch,
      prompt,
      reason: `Ticket #${ticket.number} is released, each blocker is closed, and it has no session.`,
    });
  }

  const allDone = tickets.length > 0 && tickets.every((ticket) => info.get(ticket.number).done);
  if (allDone) {
    if (world.spec_pr) {
      actions.push({
        action: 'wait',
        reason: `All tickets are merged. The spec PR #${world.spec_pr.number} is open: continue at step 13.`,
      });
    } else {
      actions.push({
        action: 'open_spec_pr',
        reason: `All ${tickets.length} tickets are closed and merged into ${specBranch}. Open the spec PR (step 12).`,
      });
    }
  } else if (!actions.some((action) => action.action !== 'archive' && action.action !== 'archive_by_hand')) {
    actions.push({
      action: 'wait',
      reason: tickets.length === 0 ? 'The spec has no tickets.' : `${waits.join('; ')}.`,
    });
  }

  const runs =
    sessions.some(
      (session) =>
        session.status === 'working' &&
        byNumber.has(session.ticket) &&
        !info.get(session.ticket).done,
    ) || actions.some((action) => action.action === 'start');
  return {
    spec: world.spec.number,
    spec_branch: specBranch,
    coordinator,
    environment,
    now: now.toISOString(),
    check_in_minutes: environment === 'cloud' && !allDone && runs ? CHECK_IN_MINUTES : null,
    actions,
  };
}

// --- Reading GitHub and git -------------------------------------------------------------------

function repoOf(root) {
  const config = readFileSync(join(root, CONFIG_FILE), 'utf8');
  const repo = config.match(/^- Owner\/repo: `([^`]+)`/m)?.[1];
  if (!repo) throw new Error(`${CONFIG_FILE}: no line "- Owner/repo"`);
  return repo;
}

function ghJson(path) {
  return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 64 << 20 }));
}

function lastCommitOf(root, branch) {
  try {
    execFileSync('git', ['fetch', '--quiet', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`], {
      cwd: root,
      stdio: 'ignore',
    });
    return execFileSync('git', ['log', '-1', '--format=%cI', `refs/remotes/origin/${branch}`], {
      cwd: root,
      encoding: 'utf8',
    }).trim();
  } catch {
    return null;
  }
}

// Reads the world of decide() from GitHub (REST) and git.
export function readWorld(root, specNumber, sessions) {
  const repo = repoOf(root);
  const spec = ghJson(`repos/${repo}/issues/${specNumber}`);
  const { specBranch, coordinator } = parseSpec(spec.body);
  if (!specBranch) throw new Error(`spec #${specNumber}: no line "Spec branch"`);
  const tickets = ghJson(`repos/${repo}/issues/${specNumber}/sub_issues?per_page=100`);
  const numbers = new Set(tickets.map((ticket) => ticket.number));
  const issues = {};
  for (const ticket of tickets) {
    for (const n of parseBlockers(ticket.body)) {
      if (!numbers.has(n) && !(n in issues)) issues[n] = ghJson(`repos/${repo}/issues/${n}`).state;
    }
  }
  const base = encodeURIComponent(specBranch);
  const pulls = ghJson(`repos/${repo}/pulls?state=all&base=${base}&per_page=100`);
  const owner = repo.split('/')[0];
  const specPulls = ghJson(`repos/${repo}/pulls?state=open&head=${owner}:${base}&per_page=100`);
  const branches = {};
  for (const session of sessions) {
    const ticket = tickets.find((item) => item.number === session.ticket);
    if (!ticket || session.last_push_at || session.status === 'archived') continue;
    const { branch } = startPromptOf(ticket, coordinator);
    const time = lastCommitOf(root, branch);
    if (time) branches[branch] = time;
  }
  const specPr = specPulls[0];
  return {
    spec: { number: spec.number, body: spec.body },
    tickets,
    issues,
    pulls,
    branches,
    spec_pr: specPr ? { number: specPr.number, html_url: specPr.html_url } : null,
  };
}

function readSessions(text) {
  if (!text.trim()) return [];
  const sessions = JSON.parse(text);
  if (!Array.isArray(sessions)) throw new Error('stdin: the sessions must be a JSON array');
  for (const session of sessions) {
    if (!Number.isInteger(session.ticket)) throw new Error('stdin: each session needs an integer "ticket"');
  }
  return sessions;
}

// The root of the repository: the directory --root, else the top level of the git repository of
// the working directory. The location of the script is not the root: a repository that uses the
// package has the script in .claude/workflow/scripts/ (finding #23).
export function rootOf(rootArg, cwd) {
  if (rootArg) return resolve(cwd, rootArg);
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    throw new Error(`${cwd}: not in a git repository. Run the script in the repository or give --root <dir>`);
  }
}

const USAGE = 'Usage: node scripts/frontier.mjs <spec-n> [--root <dir>] [--fixture <file>] [--now <ISO time>] < sessions.json\n';

export function main(argv, { env = process.env, stdin = '', cwd = process.cwd() } = {}) {
  const args = [...argv];
  let fixture = null;
  let nowText = null;
  let rootArg = null;
  const positional = [];
  while (args.length > 0) {
    const arg = args.shift();
    if (arg === '--fixture') fixture = args.shift();
    else if (arg === '--now') nowText = args.shift();
    else if (arg === '--root') rootArg = args.shift();
    else positional.push(arg);
  }
  if (
    positional.length !== 1 ||
    !/^\d+$/.test(positional[0]) ||
    fixture === undefined ||
    nowText === undefined ||
    rootArg === undefined
  ) {
    return { code: 2, stderr: USAGE };
  }
  const now = nowText ? new Date(nowText) : new Date();
  if (Number.isNaN(now.getTime())) return { code: 2, stderr: `--now: not a time: ${nowText}\n` };
  try {
    const sessions = readSessions(stdin);
    const world = fixture
      ? JSON.parse(readFileSync(fixture, 'utf8'))
      : readWorld(rootOf(rootArg, cwd), Number(positional[0]), sessions);
    const result = decide(world, sessions, { environment: environmentOf(env), now });
    return { code: 0, stdout: `${JSON.stringify(result, null, 2)}\n` };
  } catch (error) {
    return { code: 1, stderr: `frontier: ${error.message}\n` };
  }
}

// Compare the real paths: a path through a symlink (for example /tmp on macOS) must also run main.
function isEntryPoint() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  const stdin = process.stdin.isTTY ? '' : readFileSync(0, 'utf8');
  const result = main(process.argv.slice(2), { stdin });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exitCode = result.code;
}
