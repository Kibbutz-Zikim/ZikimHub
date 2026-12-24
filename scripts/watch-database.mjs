#!/usr/bin/env node
// Keeps the free Supabase projects awake and warns before they fill up (docs/cost-watch.md).
//
// Supabase pauses a free project after about a week with hardly any database requests. This asks
// each project a harmless question a few times, and compares its size with our own thresholds.
// It uses only the public key that ships inside the app, so there is no secret to keep.
//
// Runs on a schedule (.github/workflows/database-watch.yml), where a problem opens a GitHub issue
// labelled "cost-flag", once: while that issue is open, it isn't reported again.
//
// Usage: node scripts/watch-database.mjs        (locally: only prints; exits 1 if a project is down)

import { execFileSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { BACKENDS } from '../hub/src/backend.ts';

const MB = 1024 * 1024;
// Keep in step with the table in docs/cost-watch.md.
const LIMITS = [
  {
    key: 'database_bytes',
    what: 'The database',
    flag: 300 * MB,
    decide: 425 * MB,
    limit: 500 * MB,
  },
  { key: 'files_bytes', what: 'File storage', flag: 600 * MB, decide: 850 * MB, limit: 1024 * MB },
];
const REQUESTS = 3;
const ATTEMPTS = 4;
const RETRY_SECONDS = Number(process.env.WATCH_RETRY_SECONDS ?? 15);

const onGitHub = process.env.GITHUB_ACTIONS === 'true';
const mb = (bytes) => `${Math.round(bytes / MB)} MB`;

async function readUsage({ url, publishableKey }) {
  const response = await fetch(`${url}/rest/v1/rpc/hub_usage`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const usage = await response.json();
  for (const { key } of LIMITS) {
    if (!Number.isFinite(usage?.[key])) throw new Error(`the answer has no "${key}"`);
  }
  return usage;
}

/** Short outages are normal, so only give up after a few tries. */
async function readUsagePatiently(backend) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await readUsage(backend);
    } catch (error) {
      console.log(`  try ${attempt} of ${ATTEMPTS} failed: ${error.message}`);
      if (attempt === ATTEMPTS) throw error;
      await wait(attempt * RETRY_SECONDS * 1000);
    }
  }
}

function gh(...args) {
  return execFileSync('gh', args, { encoding: 'utf8' });
}

function report(title, body) {
  console.log(`! ${title}`);
  if (!onGitHub) return;
  const open = JSON.parse(
    gh(
      'issue',
      'list',
      '--label',
      'cost-flag',
      '--state',
      'open',
      '--limit',
      '100',
      '--json',
      'title',
    ),
  );
  if (open.some((issue) => issue.title === title)) {
    console.log('  Already reported in an open issue.');
    return;
  }
  const mention = process.env.NOTIFY ? `\n\ncc ${process.env.NOTIFY}` : '';
  gh('issue', 'create', '--title', title, '--label', 'cost-flag', '--body', body + mention);
}

for (const [env, backend] of Object.entries(BACKENDS)) {
  if (!backend) continue; // not created yet
  console.log(`${env}:`);
  let usage;
  try {
    for (let i = 0; i < REQUESTS; i++) usage = await readUsagePatiently(backend);
  } catch (error) {
    process.exitCode = 1;
    report(
      `The ${env} database isn't answering`,
      `The scheduled check got no useful answer after ${ATTEMPTS} tries (${error.message}).\n\n` +
        'It may be paused, or Supabase may have an outage. What to do: scenario E in ' +
        '`docs/runbooks/disaster-recovery.md`.\n\nClose this issue once it works again.',
    );
    continue;
  }
  for (const { key, what, flag, decide, limit } of LIMITS) {
    const used = usage[key];
    console.log(`  ${what}: ${mb(used)} of ${mb(limit)}`);
    if (used < flag) continue;
    const urgent = used >= decide;
    report(
      `${what} (${env}) is ${urgent ? 'nearly full' : 'filling up'}`,
      `${what} of the ${env} project uses ${mb(used)} of the free ${mb(limit)}.\n\n` +
        (urgent
          ? '🔴 A decision is needed now: clean up, accept the limit, or approve paying.'
          : `🟡 Nothing is broken yet. At ${mb(decide)} a decision is needed.`) +
        '\n\nThe rules are in `docs/cost-watch.md`. Never upgrade silently.',
    );
  }
}
