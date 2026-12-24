import { expect, it } from 'vitest';
import { toText } from '../src/shared-candidate/exportTable';

it('writes rows as CSV, quoting only where needed', () => {
  expect(
    toText(
      [
        ['שם', 'Amount'],
        ['Lemon, the first', '40.50'],
        ['Says "hi"', 'two\nlines'],
      ],
      ',',
    ),
  ).toBe('שם,Amount\r\n"Lemon, the first",40.50\r\n"Says ""hi""","two\nlines"');
});

it('keeps a number with a leading zero as text', () => {
  expect(toText([['012', '120', '0']], ',')).toBe('"=""012""",120,0');
});

it('stops text from running as a formula', () => {
  expect(toText([['=SUM(A1)', '+1', '-2', '@x']], '\t')).toBe("'=SUM(A1)\t'+1\t'-2\t'@x");
});
