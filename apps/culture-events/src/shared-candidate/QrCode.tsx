import { useMemo } from 'react';
import { qrSquares } from './qrSquares';

/** The light margin a scanner needs around the code, in squares. */
const MARGIN = 4;

/**
 * SDK candidate: a QR code for a short text such as a link. Always dark on white, also in high
 * contrast and dark themes, because scanners need it that way. `label` says what it is for.
 */
export function QrCode({
  value,
  label,
  size = '14rem',
}: {
  value: string;
  label: string;
  size?: string;
}) {
  const { side, path } = useMemo(() => {
    const squares = qrSquares(value);
    const parts: string[] = [];
    squares.forEach((row, y) =>
      row.forEach((dark, x) => dark && parts.push(`M${x + MARGIN} ${y + MARGIN}h1v1h-1z`)),
    );
    return { side: squares.length + MARGIN * 2, path: parts.join('') };
  }, [value]);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${side} ${side}`}
      shapeRendering="crispEdges"
      style={{ width: size, maxWidth: '100%', height: 'auto', display: 'block', borderRadius: 8 }}
    >
      <rect width={side} height={side} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
