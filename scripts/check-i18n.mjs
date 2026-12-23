#!/usr/bin/env node
// Translation completeness gate (ADR 0008).
//
// For every translation folder (hub, UI kit, each sub-app):
//   - he, en, es and pt files must all exist and be valid JSON;
//   - every key in one language must exist in all the others, with a non-empty value;
//   - plural keys (key_one, key_other, ...) must have the forms each language needs.
// Also checks that every sub-app manifest has its name and description in all four languages.
//
// Usage: node scripts/check-i18n.mjs        (exits 1 on any problem)

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const LOCALES = ['he', 'en', 'es', 'pt'];
const PLURAL_SUFFIXES = ['zero', 'one', 'two', 'few', 'many', 'other'];
// Plural forms we require. Spanish and Portuguese "many" is only used for
// millions ("1 millón de ..."), so it's optional; i18next falls back to "other".
const REQUIRED_PLURALS = {
  he: ['one', 'two', 'other'],
  en: ['one', 'other'],
  es: ['one', 'other'],
  pt: ['one', 'other'],
};

const problems = [];
const rel = (p) => relative(ROOT, p).replaceAll('\\', '/');

function flatten(obj, prefix = '') {
  const out = {};
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value))
      Object.assign(out, flatten(value, path));
    else out[path] = value;
  }
  return out;
}

function splitPlural(key) {
  const match = new RegExp(`^(.*)_(${PLURAL_SUFFIXES.join('|')})$`).exec(key);
  return match ? { base: match[1], form: match[2] } : null;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    problems.push(`${rel(file)}: invalid JSON (${error.message})`);
    return null;
  }
}

function checkFolder(dir) {
  const bundles = {};
  for (const locale of LOCALES) {
    const file = join(dir, `${locale}.json`);
    if (!existsSync(file)) {
      problems.push(`${rel(file)}: missing`);
      continue;
    }
    const json = readJson(file);
    if (json) bundles[locale] = flatten(json);
  }
  const present = Object.keys(bundles);
  if (present.length === 0) return;

  // Empty values.
  for (const [locale, keys] of Object.entries(bundles)) {
    for (const [key, value] of Object.entries(keys)) {
      if (typeof value !== 'string' || value.trim() === '') {
        problems.push(`${rel(dir)}/${locale}.json: "${key}" is empty or not text`);
      }
    }
  }

  // Normalise plural keys to their base so languages with different plural forms compare equal.
  const plainKeys = (keys) =>
    new Set(Object.keys(keys).map((k) => (splitPlural(k) ? `${splitPlural(k).base} (plural)` : k)));
  const union = new Set(present.flatMap((l) => [...plainKeys(bundles[l])]));
  for (const locale of present) {
    const mine = plainKeys(bundles[locale]);
    for (const key of union) {
      if (!mine.has(key)) problems.push(`${rel(dir)}/${locale}.json: missing "${key}"`);
    }
    // Required plural forms.
    for (const key of mine) {
      if (!key.endsWith(' (plural)')) continue;
      const base = key.slice(0, -' (plural)'.length);
      for (const form of REQUIRED_PLURALS[locale]) {
        if (!(`${base}_${form}` in bundles[locale])) {
          problems.push(`${rel(dir)}/${locale}.json: plural "${base}" needs "${base}_${form}"`);
        }
      }
    }
  }
}

function checkManifest(appDir) {
  const file = join(appDir, 'manifest.json');
  if (!existsSync(file)) return; // The manifest check reports missing manifests.
  const manifest = readJson(file);
  if (!manifest) return;
  for (const field of ['name', 'description']) {
    for (const locale of LOCALES) {
      if (typeof manifest[field]?.[locale] !== 'string' || !manifest[field][locale].trim()) {
        problems.push(`${rel(file)}: ${field}.${locale} is missing`);
      }
    }
  }
}

const folders = [join(ROOT, 'hub/src/locales'), join(ROOT, 'packages/ui/src/locales')];
const appsDir = join(ROOT, 'apps');
const apps = existsSync(appsDir)
  ? readdirSync(appsDir, { withFileTypes: true }).filter((d) => d.isDirectory())
  : [];
for (const app of apps) {
  folders.push(join(appsDir, app.name, 'locales'));
  checkManifest(join(appsDir, app.name));
}
const template = join(ROOT, 'scripts/new-app-template'); // what `pnpm new-app` copies
folders.push(join(template, 'locales'));
checkManifest(template);
for (const dir of folders) {
  if (existsSync(dir)) checkFolder(dir);
  else problems.push(`${rel(dir)}: translation folder missing`);
}

if (problems.length > 0) {
  console.error(`Translation check failed (${problems.length} problem(s)):\n`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`Translations complete: ${folders.length} folder(s) in ${LOCALES.join(', ')}.`);
