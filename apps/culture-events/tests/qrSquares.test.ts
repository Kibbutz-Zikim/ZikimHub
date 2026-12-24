import { expect, it } from 'vitest';
import { qrSquares } from '../src/shared-candidate/qrSquares';

const picture = (text: string) =>
  qrSquares(text).map((row) => row.map((dark) => (dark ? '#' : '.')).join(''));

// Checked once with an independent QR reader, which read "ZIKIM" back from these squares.
const ZIKIM = [
  '#######....##.#######',
  '#.....#..#.#..#.....#',
  '#.###.#.####..#.###.#',
  '#.###.#.#####.#.###.#',
  '#.###.#.#.#.#.#.###.#',
  '#.....#.####..#.....#',
  '#######.#.#.#.#######',
  '........#.#..........',
  '#.#####...##..#####..',
  '##...#.#.#.####......',
  '#.##..#####.#.##.###.',
  '....##.#...####..##.#',
  '#..#..#...#.#..#..#.#',
  '........#...#..#...#.',
  '#######...##.#..##.#.',
  '#.....#.###....#####.',
  '#.###.#.#..#.#..#.##.',
  '#.###.#.########.....',
  '#.###.#.##..#.##.##..',
  '#.....#...#####..##..',
  '#######.##..#...#.##.',
];

it('draws the same code every time for the same text', () => {
  expect(picture('ZIKIM')).toEqual(ZIKIM);
});

it('grows with the text and stays square', () => {
  const link =
    'https://hub.example.test/apps/culture-events#ticket=3f0c2b1e-8a57-4c1b-9d2e-7a6b5c4d3e2f';
  const squares = qrSquares(link);
  expect(squares.length).toBeGreaterThan(ZIKIM.length);
  expect(squares.every((row) => row.length === squares.length)).toBe(true);
});

it('refuses a text that is too long', () => {
  expect(() => qrSquares('x'.repeat(214))).toThrow();
});
