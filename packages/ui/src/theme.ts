import { createTheme, type MantineColorsTuple, type MantineThemeOverride } from '@mantine/core';

/** Sea blue. Shade 7 on white has a contrast ratio of about 5.9:1 (WCAG AA). */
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

const FONT = 'Rubik, "Segoe UI", Arial, sans-serif';

/**
 * Accessibility defaults (ADR 0009): large controls (at least 48px high),
 * clear focus, readable font. Sub-apps get these without doing anything.
 */
function baseTheme(highContrast: boolean): MantineThemeOverride {
  return createTheme({
    colors: { zikim },
    primaryColor: 'zikim',
    primaryShade: highContrast ? 9 : 7,
    fontFamily: FONT,
    headings: { fontFamily: FONT, fontWeight: '600' },
    defaultRadius: 'md',
    focusRing: 'always',
    cursorType: 'pointer',
    components: {
      Button: { defaultProps: { size: 'lg' } },
      TextInput: { defaultProps: { size: 'lg' } },
      Textarea: { defaultProps: { size: 'lg' } },
      Select: { defaultProps: { size: 'lg' } },
      NumberInput: { defaultProps: { size: 'lg' } },
      SegmentedControl: { defaultProps: { size: 'lg' } },
      Checkbox: { defaultProps: { size: 'md' } },
      Radio: { defaultProps: { size: 'md' } },
      Switch: { defaultProps: { size: 'lg' } },
      Text: { defaultProps: { size: 'md' } },
    },
  });
}

export const normalTheme = baseTheme(false);
export const highContrastTheme = baseTheme(true);
