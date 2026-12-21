import { describe, expect, it } from 'vitest';
import { formatterFor } from '../src/shared-candidate/formatterFor';
import { SHAPES, loadShapes } from '../src/data';

describe('formatterFor', () => {
  it('formats numbers in the chosen language', () => {
    expect(formatterFor('en').number(1234.5)).toBe('1,234.5');
    expect(formatterFor('pt').number(1234.5)).toBe('1.234,5');
  });

  it('uses words for yesterday, like useFormat()', () => {
    expect(formatterFor('en').relative(-1, 'day')).toBe('yesterday');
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
