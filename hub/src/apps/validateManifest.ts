// Type-only import: this file is also used by the Vite build plugin, which runs in Node.
import type { AppManifest, Locale } from '@zikim/sdk';

const LOCALES = ['he', 'en', 'es', 'pt'] as const satisfies readonly Locale[];

const SLUG = /^[a-z][a-z0-9-]{1,30}$/;
/** Used by the hub's own apps (builtIn.ts). */
const RESERVED_SLUGS = ['people'];

/** Checks a sub-app manifest (ADR 0010). Returns the problems found; empty means valid. */
export function validateManifest(m: Partial<AppManifest>, folder: string): string[] {
  const problems: string[] = [];
  if (!m.slug || !SLUG.test(m.slug))
    problems.push('slug must be lower-case letters, digits, dashes');
  if (m.slug !== folder) problems.push(`slug "${m.slug}" must match folder "${folder}"`);
  if (m.slug && RESERVED_SLUGS.includes(m.slug))
    problems.push(`slug "${m.slug}" is reserved for the hub`);
  if (m.developerOnly !== undefined && typeof m.developerOnly !== 'boolean')
    problems.push('developerOnly must be true or false');
  if (m.kind !== 'internal' && m.kind !== 'external')
    problems.push('kind must be internal or external');
  if (m.kind === 'external' && !m.url?.startsWith('https://'))
    problems.push('external apps need an https url');
  for (const field of ['name', 'description'] as const) {
    for (const locale of LOCALES) {
      if (!m[field]?.[locale]?.trim()) problems.push(`${field}.${locale} is missing`);
    }
  }
  if (!m.icon) problems.push('icon is missing');
  if (!m.environments?.length) problems.push('environments is empty');
  if (!m.roles?.length) problems.push('roles is empty');
  return problems;
}
