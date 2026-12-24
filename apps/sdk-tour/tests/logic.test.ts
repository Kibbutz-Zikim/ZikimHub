import { describe, expect, it } from 'vitest';
import { formatterFor } from '../src/shared-candidate/formatterFor';
import { SHAPES, loadShapes } from '../src/data';
import { COLOUR_IDS, SHAPE_IDS, emojiFor, isTourItem, whenAdded } from '../src/items';

describe('formatterFor', () => {
  it('formats numbers in the chosen language', () => {
    expect(formatterFor('en').number(1234.5)).toBe('1,234.5');
    expect(formatterFor('pt').number(1234.5)).toBe('1.234,5');
  });

  it('uses words for yesterday, like useFormat()', () => {
    expect(formatterFor('en').relative(-1, 'day')).toBe('yesterday');
    expect(formatterFor('he').relative(-1, 'hour')).toBe('לפני שעה');
  });
});

describe('loadShapes', () => {
  it('returns every shape for the content scenario', async () => {
    await expect(loadShapes('content', 0)).resolves.toHaveLength(SHAPES.length);
  });

  it('returns nothing for the empty scenario', async () => {
    await expect(loadShapes('empty', 0)).resolves.toEqual([]);
  });

  it('fails for the error scenario', async () => {
    await expect(loadShapes('error', 0)).rejects.toThrow();
  });
});

describe('tour items', () => {
  it('picks an emoji for every shape and colour', () => {
    expect(emojiFor({ shape: 'heart', colour: 'purple' })).toBe('💜');
    for (const shape of SHAPE_IDS) {
      for (const colour of COLOUR_IDS) expect(emojiFor({ shape, colour })).toBeTruthy();
    }
  });

  it('accepts only data it can show', () => {
    expect(isTourItem({ shape: 'circle', colour: 'blue' })).toBe(true);
    expect(isTourItem({ shape: 'hexagon', colour: 'blue' })).toBe(false);
    expect(isTourItem({ shape: 'circle' })).toBe(false);
    expect(isTourItem(null)).toBe(false);
  });

  it('says just now, then the time today, then days', () => {
    const now = new Date(2026, 11, 21, 15, 0);
    expect(whenAdded(new Date(2026, 11, 21, 14, 59, 30).toISOString(), now)).toEqual({
      kind: 'now',
    });
    expect(whenAdded(new Date(2026, 11, 21, 9, 5).toISOString(), now).kind).toBe('today');
    expect(whenAdded(new Date(2026, 11, 20, 23, 0).toISOString(), now)).toEqual({
      kind: 'days',
      days: 1,
    });
    expect(whenAdded(new Date(2026, 11, 18, 8, 0).toISOString(), now)).toEqual({
      kind: 'days',
      days: 3,
    });
  });
});
