import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { AppManifest, HubEnvironment } from '@zikim/sdk';
import { validateManifest } from '../src/apps/validateManifest.ts';

const VIRTUAL_ID = 'virtual:zikim-apps';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
const LOCALES = ['he', 'en', 'es', 'pt'];

/**
 * Generates `virtual:zikim-apps`: the list of sub-apps for this environment.
 * Apps not meant for this environment (e.g. dev-only demos) are not imported at
 * all, so their code never reaches the build. An invalid manifest fails the build.
 */
export function zikimApps(appsDir: string, env: HubEnvironment): Plugin {
  const toImportPath = (p: string) => p.replaceAll('\\', '/');

  return {
    name: 'zikim-apps',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const folders = existsSync(appsDir)
        ? readdirSync(appsDir, { withFileTypes: true }).filter((d) => d.isDirectory())
        : [];
      const entries: string[] = [];
      const problems: string[] = [];

      for (const { name: folder } of folders) {
        const manifestPath = join(appsDir, folder, 'manifest.json');
        if (!existsSync(manifestPath)) {
          problems.push(`apps/${folder}: manifest.json is missing`);
          continue;
        }
        this.addWatchFile(manifestPath);
        let manifest: AppManifest;
        try {
          manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as AppManifest;
        } catch (error) {
          problems.push(`apps/${folder}/manifest.json: invalid JSON (${String(error)})`);
          continue;
        }
        const invalid = validateManifest(manifest, folder);
        if (invalid.length > 0) {
          problems.push(...invalid.map((p) => `apps/${folder}/manifest.json: ${p}`));
          continue;
        }
        if (!manifest.environments.includes(env)) continue;

        const entryPath = join(appsDir, folder, 'src', 'index.tsx');
        const load =
          manifest.kind === 'internal' && existsSync(entryPath)
            ? `() => import(${JSON.stringify(toImportPath(entryPath))})`
            : 'undefined';
        const locales = LOCALES.filter((l) =>
          existsSync(join(appsDir, folder, 'locales', `${l}.json`)),
        )
          .map(
            (l) =>
              `${l}: () => import(${JSON.stringify(toImportPath(join(appsDir, folder, 'locales', `${l}.json`)))})`,
          )
          .join(', ');
        entries.push(
          `{ manifest: ${JSON.stringify(manifest)}, load: ${load}, locales: { ${locales} } }`,
        );
      }

      if (problems.length > 0) {
        this.error(`Invalid sub-app(s):\n  - ${problems.join('\n  - ')}`);
      }
      entries.sort();
      return `export const apps = [\n  ${entries.join(',\n  ')}\n];\n`;
    },
  };
}
