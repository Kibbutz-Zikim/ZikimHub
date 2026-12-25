/** Where the device is now. The browser asks the person for permission first. */
export type Position = {
  latitude: number;
  longitude: number;
  /** The real place is within about this many metres. */
  accuracy: number;
};

/** `denied`: the person, or their device's settings, said no. `failed`: it couldn't be found. */
export type PositionProblem = 'denied' | 'failed';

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
      (error) => resolve(error.code === PERMISSION_DENIED ? 'denied' : 'failed'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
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
