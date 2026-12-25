/** Where the device is now. The browser asks the person for permission first. */
export type Position = {
  latitude: number;
  longitude: number;
  /** The real place is within about this many metres. */
  accuracy: number;
};

/**
 * `denied`: this site has no permission. `blockedByDevice`: the site has it, but the device doesn't let
 * the browser itself use location. `failed`: the place couldn't be found.
 */
export type PositionProblem = 'denied' | 'blockedByDevice' | 'failed';

const PERMISSION_DENIED = 1;

export function currentPosition(): Promise<Position | PositionProblem> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve('failed');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: round(coords.latitude),
          longitude: round(coords.longitude),
          accuracy: Math.ceil(coords.accuracy),
        }),
      (error) => resolve(error.code === PERMISSION_DENIED ? whoDenied() : 'failed'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}

/** The browser gives the same error for both, so ask it whether this site has permission. */
async function whoDenied(): Promise<PositionProblem> {
  try {
    const { state } = await navigator.permissions.query({ name: 'geolocation' });
    return state === 'granted' ? 'blockedByDevice' : 'denied';
  } catch {
    return 'denied'; // older browsers can't tell
  }
}

/** Five decimals are about one metre. */
const round = (degrees: number) => Number(degrees.toFixed(5));

export function isPosition(value: unknown): value is Position {
  if (value === null || typeof value !== 'object') return false;
  const { latitude, longitude, accuracy } = value as Record<string, unknown>;
  return (
    typeof latitude === 'number' &&
    Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' &&
    Math.abs(longitude) <= 180 &&
    typeof accuracy === 'number'
  );
}

/** Opens the place in Google Maps, or in its app on a phone that has it. */
export const mapLink = ({ latitude, longitude }: Position): string =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
