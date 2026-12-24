/** The number as stored: digits, maybe with a leading `+`. Null when it can't be a phone number. */
export function cleanPhone(typed: string): string | null {
  const clean = typed.replace(/[\s().\-\u2010-\u2015\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  return /^\+?[0-9]{9,15}$/.test(clean) ? clean : null;
}
