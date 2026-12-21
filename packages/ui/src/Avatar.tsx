import { useState } from 'react';
import { Box } from '@mantine/core';

const SIZES = { sm: '2rem', md: '2.75rem', lg: '4rem', xl: '6rem' } as const;

/** Tinted backgrounds with dark text, all well above 4.5:1 contrast. */
const PALETTE = [
  { bg: 'var(--mantine-color-zikim-1)', fg: 'var(--mantine-color-zikim-9)' },
  { bg: 'var(--mantine-color-sunset-1)', fg: 'var(--mantine-color-sunset-9)' },
  { bg: 'var(--mantine-color-sand-2)', fg: 'var(--mantine-color-sand-9)' },
  { bg: 'var(--mantine-color-green-1)', fg: 'var(--mantine-color-green-9)' },
  { bg: 'var(--mantine-color-violet-1)', fg: 'var(--mantine-color-violet-9)' },
  { bg: 'var(--mantine-color-pink-1)', fg: 'var(--mantine-color-pink-9)' },
] as const;

/** Up to two letters from a name: "Dana Levi" → "DL", "יעל" → "י". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((w) => Array.from(w)[0] ?? '');
  return letters.join('').toLocaleUpperCase() || '?';
}

/** The same person always gets the same colour. */
function colourFor(seed: string) {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return PALETTE[hash % PALETTE.length]!;
}

export interface AvatarProps {
  /** The person's display name: used for the initials and, when `label` is set, for screen readers. */
  name: string;
  /** A stable value (the person's ID) so their colour never changes. Defaults to the name. */
  seed?: string;
  /** A photo URL. Falls back to the emoji or initials if it fails to load. */
  src?: string | null;
  /** An emoji shown instead of initials. */
  emoji?: string | null;
  size?: keyof typeof SIZES;
  /**
   * Set when the avatar stands alone, so screen readers announce the name. Leave it off when the
   * name is already written next to the avatar (the usual case).
   */
  label?: boolean;
}

/**
 * A person's picture: their photo, their chosen emoji, or their initials on a colour that's
 * always the same for them.
 */
export function Avatar({ name, seed, src, emoji, size = 'md', label = false }: AvatarProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const colours = colourFor(seed ?? name);
  const showPhoto = !!src && broken !== src;
  const a11y = label ? { role: 'img', 'aria-label': name } : { 'aria-hidden': true };

  return (
    <Box
      component="span"
      className="zikim-avatar"
      {...a11y}
      style={{
        width: SIZES[size],
        height: SIZES[size],
        fontSize: `calc(${SIZES[size]} * ${emoji && !showPhoto ? 0.55 : 0.4})`,
        background: showPhoto ? 'transparent' : colours.bg,
        color: colours.fg,
      }}
    >
      {showPhoto ? (
        <img src={src} alt="" onError={() => setBroken(src)} />
      ) : (
        (emoji ?? initialsOf(name))
      )}
    </Box>
  );
}
