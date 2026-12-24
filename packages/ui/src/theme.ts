import { createTheme, type MantineColorsTuple, type MantineThemeOverride } from '@mantine/core';

/**
 * ZikimHub house style: coastal and neighbourly (see .claude/skills/zikim-ui-ux).
 * Contrast ratios below are against white unless noted; keep them at 4.5:1 or more for text.
 */

/** Sea blue: actions, links, selection, focus. Shade 7 on white is about 5.9:1. */
const zikim: MantineColorsTuple = [
  '#e6f4fb',
  '#cfe8f5',
  '#a2d2ec',
  '#71bae2',
  '#48a5d9',
  '#2b93cf',
  '#1a7fb8',
  '#0f6a9e',
  '#0a5781',
  '#064363',
];

/**
 * Warm neutrals: page background (0), soft fills (1-2), borders (5: about 3.3:1 for
 * controls), secondary text (7: about 6.6:1) and body text (9: about 14:1 on shade 0).
 */
const sand: MantineColorsTuple = [
  '#faf6ef',
  '#f3ebdd',
  '#e9dcc6',
  '#dccaa9',
  '#c9b48f',
  '#9c8b70',
  '#8a7a62',
  '#655b4f',
  '#4a4239',
  '#2a2520',
];

/** Sunset accent, used sparingly: highlights and badges. Shade 7 on shade 0 is about 5:1. */
const sunset: MantineColorsTuple = [
  '#fff1e8',
  '#fde3d3',
  '#fbc6a6',
  '#f8a577',
  '#f4854d',
  '#ee6d31',
  '#d95a20',
  '#b7410e',
  '#9a3a10',
  '#6e290b',
];

const FONT = 'Rubik, "Segoe UI", Arial, sans-serif';

/** Soft, warm shadows; light comes from above. */
const SHADOW = 'rgba(74, 66, 57,';
const shadows = {
  xs: `0 1px 2px ${SHADOW} 0.08)`,
  sm: `0 1px 2px ${SHADOW} 0.06), 0 4px 12px ${SHADOW} 0.08)`,
  md: `0 2px 4px ${SHADOW} 0.06), 0 8px 24px ${SHADOW} 0.12)`,
  lg: `0 4px 8px ${SHADOW} 0.08), 0 16px 40px ${SHADOW} 0.14)`,
  xl: `0 8px 16px ${SHADOW} 0.1), 0 24px 56px ${SHADOW} 0.16)`,
};

/**
 * Accessibility defaults (ADR 0009): large controls (at least 48px high),
 * clear focus, readable font. Sub-apps get these without doing anything.
 */
function baseTheme(highContrast: boolean): MantineThemeOverride {
  return createTheme({
    colors: { zikim, sand, sunset },
    primaryColor: 'zikim',
    primaryShade: highContrast ? 9 : 7,
    fontFamily: FONT,
    lineHeights: { xs: '1.4', sm: '1.5', md: '1.6', lg: '1.6', xl: '1.6' },
    headings: {
      fontFamily: FONT,
      fontWeight: '600',
      sizes: {
        h1: { fontSize: '1.875rem', lineHeight: '1.25' },
        h2: { fontSize: '1.375rem', lineHeight: '1.3' },
        h3: { fontSize: '1.125rem', lineHeight: '1.35' },
      },
    },
    radius: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '24px' },
    defaultRadius: 'md',
    shadows: highContrast
      ? { xs: 'none', sm: 'none', md: 'none', lg: 'none', xl: 'none' }
      : shadows,
    focusRing: 'always',
    cursorType: 'pointer',
    components: {
      Button: { defaultProps: { size: 'lg' } },
      TextInput: { defaultProps: { size: 'lg' } },
      PasswordInput: { defaultProps: { size: 'lg' } },
      Textarea: { defaultProps: { size: 'lg' } },
      Select: { defaultProps: { size: 'lg' } },
      NumberInput: { defaultProps: { size: 'lg' } },
      SegmentedControl: { defaultProps: { size: 'lg' } },
      Checkbox: { defaultProps: { size: 'md' } },
      Radio: { defaultProps: { size: 'md' } },
      Switch: { defaultProps: { size: 'lg' } },
      Text: { defaultProps: { size: 'md' } },
      Card: { defaultProps: { shadow: 'sm', radius: 'lg', padding: 'lg' } },
      Paper: { defaultProps: { shadow: 'xs', radius: 'lg' } },
      // tt: Mantine writes badges in capitals, which are harder to read and don't exist in Hebrew.
      Badge: { defaultProps: { radius: 'xl', tt: 'none' } },
    },
  });
}

export const normalTheme = baseTheme(false);
export const highContrastTheme = baseTheme(true);
