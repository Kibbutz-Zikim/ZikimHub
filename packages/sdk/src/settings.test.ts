import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  getSettings,
  resetSettingsCache,
  updateSettings,
  useSettings,
} from './settings';
import { directionOf } from './locales';

describe('settings', () => {
  beforeEach(() => resetSettingsCache());

  it('defaults to Hebrew, normal text and normal contrast', () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(getSettings().locale).toBe('he');
  });

  it('persists changes across reloads', () => {
    updateSettings({ locale: 'pt', textSize: 'xlarge' });
    resetSettingsCache();
    expect(getSettings()).toMatchObject({ locale: 'pt', textSize: 'xlarge', contrast: 'normal' });
  });

  it('ignores corrupted or unknown stored values', () => {
    localStorage.setItem('zikim.settings.v1', JSON.stringify({ locale: 'fr', textSize: 'huge' }));
    resetSettingsCache();
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem('zikim.settings.v1', '{not json');
    resetSettingsCache();
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('re-renders subscribers when settings change', () => {
    const { result } = renderHook(() => useSettings());
    act(() => updateSettings({ contrast: 'high' }));
    expect(result.current.contrast).toBe('high');
  });
});

describe('directionOf', () => {
  it('is right-to-left only for Hebrew', () => {
    expect(directionOf('he')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
    expect(directionOf('es')).toBe('ltr');
    expect(directionOf('pt')).toBe('ltr');
  });
});
