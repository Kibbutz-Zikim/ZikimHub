#!/usr/bin/env node
// Prints a one-time sign-in code for an allowlisted person, without sending an email. For the DEV
// project only, while the email sender isn't set up (runbooks/people-and-access.md).
//
// 1. Run: node scripts/dev-sign-in-code.mjs person@example.com
// 2. In the hub: enter the email, press "I already have a code" and type the printed code.
//    (Not "Email me a code": that replaces the printed one.)
//
// It needs Supabase CLI access to the project (`npx supabase login`, `supabase link`), so only
// people who already control the database can use it. Treat the code like a password: anyone who
// has it can sign in as that person until it is used or an hour passes.

import { execFileSync } from 'node:child_process';
import { createHash, randomInt } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEV_REF = 'dqwmzqmlarepxeldwheg';
const linkedRefFile = join(ROOT, 'supabase', '.temp', 'project-ref');

const linkedRef = existsSync(linkedRefFile) ? readFileSync(linkedRefFile, 'utf8').trim() : '';
if (linkedRef !== DEV_REF) {
  console.error(`Refusing: the linked Supabase project is "${linkedRef || 'none'}", not dev.`);
  process.exit(1);
}

const email = (process.argv[2] ?? '').trim().toLowerCase();
// Strict on purpose: the address goes into SQL.
if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
  console.error('Usage: node scripts/dev-sign-in-code.mjs person@example.com');
  process.exit(1);
}

const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
// How Supabase Auth stores a code: only the hash of email + code, never the code itself.
const hash = createHash('sha224')
  .update(email + code)
  .digest('hex');

const sql = readFileSync(join(ROOT, 'supabase', 'scripts', 'dev-sign-in-code.sql'), 'utf8')
  .replaceAll('{{EMAIL}}', email)
  .replaceAll('{{HASH}}', hash);
const dir = mkdtempSync(join(tmpdir(), 'zikim-code-'));
const file = join(dir, 'code.sql');
try {
  writeFileSync(file, sql, { mode: 0o600 });
  execFileSync('npx', ['supabase', 'db', 'query', '--remote', '--yes', '-f', `"${file}"`], {
    cwd: ROOT,
    stdio: 'pipe',
    shell: true,
  });
  console.log(`\nOne-time code: ${code}\n`);
  console.log('In the hub: enter the email, press "I already have a code", and type it.');
  console.log('It works once, within an hour.');
} catch (error) {
  const output = `${error.stdout ?? ''}${error.stderr ?? ''}`;
  console.error(
    output.includes('not on the ZikimHub allowlist')
      ? 'That email is not on the allowlist. A hub admin has to add it first.'
      : `That didn't work:\n${output}`,
  );
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
