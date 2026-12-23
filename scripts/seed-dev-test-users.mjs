#!/usr/bin/env node
// Creates (or refreshes) the fake test accounts in the DEV Supabase project (ADR 0005).
//
// The shared test password is kept in supabase/.dev-test-password, which git ignores. It is
// created on the first run. Share it with participants in person, never in the repo or an issue.
//
// Usage: node scripts/seed-dev-test-users.mjs    (needs `npx supabase login` and `supabase link`)

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const DEV_REF = 'dqwmzqmlarepxeldwheg';
const passwordFile = join(ROOT, 'supabase', '.dev-test-password');
const linkedRefFile = join(ROOT, 'supabase', '.temp', 'project-ref');

const linkedRef = existsSync(linkedRefFile) ? readFileSync(linkedRefFile, 'utf8').trim() : '';
if (linkedRef !== DEV_REF) {
  console.error(
    `Refusing: the linked Supabase project is "${linkedRef || 'none'}", not the dev project ${DEV_REF}.`,
  );
  process.exit(1);
}

if (!existsSync(passwordFile)) {
  writeFileSync(passwordFile, `${randomBytes(12).toString('base64url')}\n`, { mode: 0o600 });
  console.log('Created a new shared test password in supabase/.dev-test-password');
}
const password = readFileSync(passwordFile, 'utf8').trim();
if (!/^[A-Za-z0-9_-]{12,}$/.test(password)) {
  console.error('supabase/.dev-test-password must hold 12+ letters, digits, "-" or "_".');
  process.exit(1);
}

const sql = readFileSync(join(ROOT, 'supabase', 'scripts', 'dev-test-users.sql'), 'utf8').replace(
  '{{PASSWORD}}',
  password,
);
const dir = mkdtempSync(join(tmpdir(), 'zikim-seed-'));
const file = join(dir, 'seed.sql');
try {
  writeFileSync(file, sql, { mode: 0o600 });
  try {
    // Output is captured, not shown: a database error could echo the SQL, password included.
    execFileSync('npx', ['supabase', 'db', 'query', '--remote', '--yes', '-f', file], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
  } catch (error) {
    const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.replaceAll(password, '***');
    console.error(`Seeding failed:\n${output}`);
    process.exit(1);
  }
  console.log(
    'Test accounts ready: tester1..3@example.test (developers, not hub admins), testchild@example.test.',
  );
  console.log('Password: in supabase/.dev-test-password');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
