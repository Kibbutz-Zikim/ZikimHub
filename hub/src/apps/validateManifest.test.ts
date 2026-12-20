import { describe, expect, it } from 'vitest';
import { validateManifest } from './validateManifest';
import hello from '../../../apps/hello/manifest.json';
import type { AppManifest } from '@zikim/sdk';

describe('validateManifest', () => {
  it('accepts the hello app manifest', () => {
    expect(validateManifest(hello as AppManifest, 'hello')).toEqual([]);
  });

  it('rejects a slug that does not match its folder', () => {
    expect(validateManifest(hello as AppManifest, 'other')).toContain(
      'slug "hello" must match folder "other"',
    );
  });

  it('requires every language and an https url for external apps', () => {
    const bad = {
      ...hello,
      kind: 'external',
      url: 'http://x',
      name: { he: 'x' },
    } as unknown as AppManifest;
    const problems = validateManifest(bad, 'hello');
    expect(problems).toContain('external apps need an https url');
    expect(problems).toContain('name.en is missing');
  });
});
