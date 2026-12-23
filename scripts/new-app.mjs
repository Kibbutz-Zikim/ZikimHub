#!/usr/bin/env node
// Creates a working sub-app in apps/<slug>/ from scripts/new-app-template/.
//
//   pnpm new-app library
//   pnpm new-app library --en "Library" --he "הספרייה" --es "Biblioteca" --pt "Biblioteca" --icon 📚
//
// The template is real code: type-checked, linted and tested with everything else.

import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { validateManifest } from '../hub/src/apps/validateManifest.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TEMPLATE = join(ROOT, 'scripts', 'new-app-template');
const LOCALES = ['he', 'en', 'es', 'pt'];
const USAGE =
  'Usage: pnpm new-app <name-in-english> [--en "Library"] [--he "הספרייה"] [--es "…"] [--pt "…"] [--icon 📚]\n' +
  'The name becomes the folder and the address: lower-case letters, digits and dashes, e.g. car-share.';

function stop(message) {
  console.error(`${message}\n\n${USAGE}`);
  process.exit(1);
}

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      ...Object.fromEntries(LOCALES.map((l) => [l, { type: 'string' }])),
      icon: { type: 'string' },
    },
  });
} catch (error) {
  stop(error.message);
}
const [slug, ...extra] = args.positionals;
if (!slug) stop('Please give your app a name.');
if (extra.length > 0) stop(`Only one name, please (got also: ${extra.join(', ')}).`);

const manifest = JSON.parse(readFileSync(join(TEMPLATE, 'manifest.json'), 'utf8'));
const fallback = slug.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase());
const missing = LOCALES.filter((l) => !args.values[l]?.trim());
manifest.slug = slug;
for (const l of LOCALES) {
  manifest.name[l] = args.values[l]?.trim() || args.values.en?.trim() || fallback;
}
if (args.values.icon?.trim()) manifest.icon = args.values.icon.trim();
manifest.sdkVersion = JSON.parse(
  readFileSync(join(ROOT, 'packages', 'sdk', 'package.json'), 'utf8'),
).version;

// Checked before anything is written, with the same rules as the build. This also keeps the slug
// from pointing outside apps/.
const problems = validateManifest(manifest, slug);
if (problems.length > 0) stop(`Can't create "${slug}": ${problems.join('; ')}.`);
const target = join(ROOT, 'apps', slug);
if (existsSync(target)) stop(`apps/${slug} already exists. Choose another name.`);

cpSync(TEMPLATE, target, { recursive: true });
// Short objects on one line, like Prettier formats them.
const json = JSON.stringify(manifest, null, 2).replace(
  /\[\n\s+([^\]]*?)\n\s+\]/g,
  (_, items) => `[${items.replace(/\s*\n\s*/g, ' ')}]`,
);
writeFileSync(join(target, 'manifest.json'), `${json}\n`);

console.log(`Created apps/${slug}. It already works, in four languages.

Next:
  1. Start the hub, or restart it if it was running:  pnpm dev
  2. Open  http://localhost:5173/apps/${slug}
  3. Make it yours: src/index.tsx (screens), src/data.ts (what you save), locales/ (texts)`);
const todo = [];
if (missing.length > 0) todo.push(`the app's name in: ${missing.join(', ')}`);
todo.push('the description in all four languages');
if (!args.values.icon) todo.push('the icon');
console.log(`  4. In manifest.json, write ${todo.join('; ')}.`);
