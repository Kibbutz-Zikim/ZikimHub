import { describe, expect, it } from 'vitest';
import type { AppManifest, HubUser } from '@zikim/sdk';
import { builtInApps } from './builtIn';
import { createRegisteredApp } from './registeredApp';
import { validateManifest } from './validateManifest';
import { visibleApps } from './visibleApps';

const text = { he: 'א', en: 'a', es: 'a', pt: 'a' };
const app = (slug: string, overrides: Partial<AppManifest> = {}) =>
  createRegisteredApp({
    manifest: {
      slug,
      kind: 'internal',
      name: text,
      description: text,
      icon: '⭐',
      sdkVersion: '0.6.0',
      environments: ['dev'],
      roles: ['member'],
      ...overrides,
    },
    loadLocale: async () => ({}),
  });
const person = (overrides: Partial<HubUser> = {}): HubUser => ({
  id: 'u1',
  displayName: 'Tester',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
  ...overrides,
});
const apps = [
  app('library'),
  app('games', { roles: ['member', 'child'] }),
  app('tour', { developerOnly: true }),
  ...builtInApps,
];
const slugs = (user: HubUser | null, devMode = false) =>
  visibleApps(apps, user, devMode).map((a) => a.manifest.slug);

describe('visibleApps', () => {
  it('hides admin screens and developer apps from members', () => {
    expect(slugs(person())).toEqual(['library', 'games']);
  });
  it('shows developer apps in developer mode, but still no admin screens', () => {
    expect(slugs(person(), true)).toEqual(['library', 'games', 'tour']);
  });
  it('shows the people screen to hub admins', () => {
    expect(slugs(person({ isHubAdmin: true }))).toEqual(['library', 'games', 'people']);
  });
  it('shows children only the apps meant for them', () => {
    expect(slugs(person({ kind: 'child' }), true)).toEqual(['games']);
  });
  it('never shows admin screens when sign-in is off', () => {
    expect(slugs(null)).toEqual(['library', 'games', 'tour']);
  });
  it('reserves the built-in slugs', () => {
    for (const { manifest } of builtInApps)
      expect(validateManifest(manifest, manifest.slug).join()).toMatch(/reserved for the hub/);
  });
});
