/**
 * A pretend loader for the loading / empty / error demo. For records saved with the SDK,
 * `useRecords` handles these states for you (see the "Saving data" section and `items.ts`); keep a
 * pattern like this one for anything else you load asynchronously.
 */

export type Scenario = 'content' | 'empty' | 'error' | 'slow';

export interface Shape {
  id: string;
  /** An emoji that stands for the shape. */
  emoji: string;
  /** Translation key of the shape's name, under `states.shapes`. */
  nameKey: 'circle' | 'square' | 'triangle' | 'star' | 'heart';
  sides: number;
}

export const SHAPES: readonly Shape[] = [
  { id: 's1', emoji: '🔵', nameKey: 'circle', sides: 0 },
  { id: 's2', emoji: '🟧', nameKey: 'square', sides: 4 },
  { id: 's3', emoji: '🔺', nameKey: 'triangle', sides: 3 },
  { id: 's4', emoji: '⭐', nameKey: 'star', sides: 10 },
  { id: 's5', emoji: '💜', nameKey: 'heart', sides: 0 },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Pretends to fetch a list of shapes. `scenario` chooses what happens. */
export async function loadShapes(scenario: Scenario, delayMs = 700): Promise<Shape[]> {
  await wait(scenario === 'slow' ? delayMs * 4 : delayMs);
  if (scenario === 'error') throw new Error('Pretend network failure');
  if (scenario === 'empty') return [];
  return [...SHAPES];
}
