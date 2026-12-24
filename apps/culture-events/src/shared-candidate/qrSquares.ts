/**
 * SDK candidate: turns a short text, such as a link, into the squares of a QR code.
 * Byte mode, error correction level M, versions 1 to 10 (up to 213 bytes). No dependencies.
 */

/** Per version: error correction codewords per block, and the data codewords of each block. */
const VERSIONS: readonly (readonly [number, readonly number[]])[] = [
  [10, [16]],
  [16, [28]],
  [26, [44]],
  [18, [32, 32]],
  [24, [43, 43]],
  [16, [27, 27, 27, 27]],
  [18, [31, 31, 31, 31]],
  [22, [38, 38, 39, 39]],
  [22, [36, 36, 36, 37, 37]],
  [26, [43, 43, 43, 43, 44]],
];

/** Per version: where the centres of the small alignment squares are. */
const ALIGNMENT: readonly (readonly number[])[] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

const MASKS: readonly ((row: number, column: number) => boolean)[] = [
  (row, column) => (row + column) % 2 === 0,
  (row) => row % 2 === 0,
  (_row, column) => column % 3 === 0,
  (row, column) => (row + column) % 3 === 0,
  (row, column) => (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0,
  (row, column) => ((row * column) % 2) + ((row * column) % 3) === 0,
  (row, column) => (((row * column) % 2) + ((row * column) % 3)) % 2 === 0,
  (row, column) => (((row + column) % 2) + ((row * column) % 3)) % 2 === 0,
];

// Arithmetic in the field the error correction uses: GF(256) with the polynomial 0x11D.
const EXP: number[] = [];
const LOG: number[] = [];
for (let power = 0, value = 1; power < 255; power++) {
  EXP[power] = value;
  LOG[value] = power;
  value = (value * 2) ^ (value >= 128 ? 0x11d : 0);
}
const multiply = (a: number, b: number) =>
  a === 0 || b === 0 ? 0 : EXP[(LOG[a]! + LOG[b]!) % 255]!;

/** The error correction codewords for one block of data. */
function errorCorrection(data: readonly number[], length: number): number[] {
  let generator = [1];
  for (let degree = 0; degree < length; degree++) {
    const next = [...generator, 0];
    generator.forEach((coefficient, at) => {
      next[at + 1] = next[at + 1]! ^ multiply(coefficient, EXP[degree]!);
    });
    generator = next;
  }
  const remainder = new Array<number>(length).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift()!;
    remainder.push(0);
    for (let at = 0; at < length; at++) {
      remainder[at] = remainder[at]! ^ multiply(generator[at + 1]!, factor);
    }
  }
  return remainder;
}

/** The text as data codewords for this version, padded to its full size. */
function dataCodewords(bytes: Uint8Array, version: number, capacity: number): number[] {
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let at = length - 1; at >= 0; at--) bits.push((value >>> at) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach((byte) => push(byte, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  const codewords: number[] = [];
  for (let at = 0; at < bits.length; at += 8) {
    codewords.push(bits.slice(at, at + 8).reduce((byte, bit) => byte * 2 + bit, 0));
  }
  for (let pad = 0xec; codewords.length < capacity; pad ^= 0xec ^ 0x11) codewords.push(pad);
  return codewords;
}

/** Data and error correction, taken one codeword from each block in turn, as bits. */
function messageBits(data: readonly number[], version: number): number[] {
  const [correctionLength, blockSizes] = VERSIONS[version - 1]!;
  let start = 0;
  const blocks = blockSizes.map((size) => data.slice(start, (start += size)));
  const corrections = blocks.map((block) => errorCorrection(block, correctionLength));
  const ordered: number[] = [];
  for (let at = 0; at < Math.max(...blockSizes); at++) {
    blocks.forEach((block) => at < block.length && ordered.push(block[at]!));
  }
  for (let at = 0; at < correctionLength; at++) {
    corrections.forEach((block) => ordered.push(block[at]!));
  }
  return ordered.flatMap((byte) => Array.from({ length: 8 }, (_, bit) => (byte >>> (7 - bit)) & 1));
}

/** How hard a pattern is for a scanner to read. Lower is better. */
function penalty(squares: readonly boolean[][]): number {
  const size = squares.length;
  const lines = [...squares, ...squares.map((_, column) => squares.map((row) => row[column]!))];
  let total = 0;
  for (const line of lines) {
    let run = 1;
    for (let at = 1; at <= size; at++) {
      if (at < size && line[at] === line[at - 1]) run++;
      else {
        if (run >= 5) total += run - 2;
        run = 1;
      }
    }
    const text = line.map((dark) => (dark ? '1' : '0')).join('');
    for (const pattern of ['10111010000', '00001011101']) {
      for (let at = text.indexOf(pattern); at !== -1; at = text.indexOf(pattern, at + 1))
        total += 40;
    }
  }
  let dark = 0;
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const square = squares[row]![column]!;
      if (square) dark++;
      if (
        row + 1 < size &&
        column + 1 < size &&
        square === squares[row]![column + 1] &&
        square === squares[row + 1]![column] &&
        square === squares[row + 1]![column + 1]
      ) {
        total += 3;
      }
    }
  }
  return total + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
}

/**
 * The QR code for a text: rows of squares, true for dark. Draw it with a light margin of four
 * squares around it. Throws if the text is longer than 213 bytes.
 */
export function qrSquares(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const capacityOf = (at: number) => VERSIONS[at]![1].reduce((sum, size) => sum + size, 0);
  const version =
    VERSIONS.findIndex((_, at) => bytes.length + (at < 9 ? 2 : 3) <= capacityOf(at)) + 1;
  if (version === 0) throw new Error('The text is too long for a QR code.');

  const size = 17 + 4 * version;
  const squares = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  /** Squares that belong to the fixed patterns, so data and masks skip them. */
  const fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (column: number, row: number, dark: boolean) => {
    squares[row]![column] = dark;
    fixed[row]![column] = true;
  };

  for (let at = 0; at < size; at++) {
    set(6, at, at % 2 === 0);
    set(at, 6, at % 2 === 0);
  }
  for (const [centreColumn, centreRow] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    for (let down = -4; down <= 4; down++) {
      for (let across = -4; across <= 4; across++) {
        const [column, row] = [centreColumn + across, centreRow + down];
        if (column < 0 || column >= size || row < 0 || row >= size) continue;
        const ring = Math.max(Math.abs(across), Math.abs(down));
        set(column, row, ring !== 2 && ring !== 4);
      }
    }
  }
  const centres = ALIGNMENT[version - 1]!;
  for (const centreRow of centres) {
    for (const centreColumn of centres) {
      const onFinder =
        (centreRow === 6 && (centreColumn === 6 || centreColumn === size - 7)) ||
        (centreRow === size - 7 && centreColumn === 6);
      if (onFinder) continue;
      for (let down = -2; down <= 2; down++) {
        for (let across = -2; across <= 2; across++) {
          set(
            centreColumn + across,
            centreRow + down,
            Math.max(Math.abs(across), Math.abs(down)) !== 1,
          );
        }
      }
    }
  }

  function drawFormat(mask: number) {
    let remainder = mask;
    for (let step = 0; step < 10; step++)
      remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
    const bits = ((mask << 10) | remainder) ^ 0x5412;
    const bit = (at: number) => ((bits >>> at) & 1) === 1;
    for (let at = 0; at <= 5; at++) set(8, at, bit(at));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let at = 9; at < 15; at++) set(14 - at, 8, bit(at));
    for (let at = 0; at < 8; at++) set(size - 1 - at, 8, bit(at));
    for (let at = 8; at < 15; at++) set(8, size - 15 + at, bit(at));
    set(8, size - 8, true);
  }
  drawFormat(0);

  if (version >= 7) {
    let remainder = version;
    for (let step = 0; step < 12; step++)
      remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
    const bits = (version << 12) | remainder;
    for (let at = 0; at < 18; at++) {
      const dark = ((bits >>> at) & 1) === 1;
      const [far, near] = [size - 11 + (at % 3), Math.floor(at / 3)];
      set(far, near, dark);
      set(near, far, dark);
    }
  }

  const bits = messageBits(dataCodewords(bytes, version, capacityOf(version - 1)), version);
  let next = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      for (const column of [right, right - 1]) {
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? size - 1 - step : step;
        if (!fixed[row]![column]) squares[row]![column] = bits[next++] === 1;
      }
    }
  }

  const masked = (mask: number) => {
    const result = squares.map((row, rowAt) =>
      row.map((dark, column) =>
        fixed[rowAt]![column] ? dark : dark !== MASKS[mask]!(rowAt, column),
      ),
    );
    return result;
  };
  let best = { mask: 0, score: Infinity };
  for (let mask = 0; mask < MASKS.length; mask++) {
    drawFormat(mask);
    const score = penalty(masked(mask));
    if (score < best.score) best = { mask, score };
  }
  drawFormat(best.mask);
  return masked(best.mask);
}
