#!/usr/bin/env node
// Database gate (ADR 0010): do the migrations work on an empty database, and do the access rules hold?
//
// Starts a temporary Postgres inside Node (PGlite: no Docker, no network, gone when it ends), then:
//   1. adds the parts of Supabase we rely on   (supabase/tests/supabase_stub.sql);
//   2. applies every migration, in order       (supabase/migrations/);
//   3. checks rules every table must follow    (supabase/tests/structure_check.sql);
//   4. tries what each kind of person may do   (supabase/tests/hub_rls_check.sql).
// It never touches a real project.
//
// Usage: node scripts/check-db.mjs        (exits 1 on any problem)

import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';

const SUPABASE = new URL('../supabase/', import.meta.url);

const migrations = readdirSync(new URL('migrations/', SUPABASE))
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => `migrations/${name}`);

const steps = [
  'tests/supabase_stub.sql',
  ...migrations,
  'tests/structure_check.sql',
  'tests/hub_rls_check.sql',
];

const db = await PGlite.create({ extensions: { citext } });
for (const step of steps) {
  try {
    await db.exec(readFileSync(new URL(step, SUPABASE), 'utf8'));
  } catch (error) {
    console.error(`✗ supabase/${step}\n${error.message}`);
    if (error.where) console.error(`  (${error.where.split('\n')[0]})`);
    process.exitCode = 1;
    break; // later steps build on this one
  }
}
await db.close();
if (!process.exitCode) {
  console.log(
    `✓ Database: ${migrations.length} migrations apply cleanly and the access rules hold.`,
  );
}
