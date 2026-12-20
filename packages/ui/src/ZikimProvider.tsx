import { useEffect, type ReactNode } from 'react';
import {
  DirectionProvider,
  MantineProvider,
  useDirection,
  type CSSVariablesResolver,
} from '@mantine/core';
import { directionOf, useSettings, type TextSize } from '@zikim/sdk';
import { highContrastTheme, normalTheme } from './theme';

/** Root font size per text-size setting. Everything in Mantine is in rem, so it all scales. */
const ROOT_FONT_SIZE: Record<TextSize, string> = {
  normal: '100%',
  large: '118.75%',
  xlarge: '137.5%',
};

/**
 * Colour variables Mantine doesn't take from the theme (values from the sand palette).
 * `--mantine-color-body` stays white because cards, inputs and menus use it; the warm page
 * background is `--zikim-page-bg`. Text: about 14:1, dimmed: about 6:1, control borders:
 * about 3.3:1 (WCAG AA). High contrast goes further.
 */
const normalColors: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--zikim-page-bg': '#faf6ef',
    '--mantine-color-text': '#2a2520',
    '--mantine-color-dimmed': '#655b4f',
    '--mantine-color-default-border': '#9c8b70',
    '--mantine-color-placeholder': '#7d7060',
  },
  dark: {},
});

const highContrastColors: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--zikim-page-bg': '#ffffff',
    '--mantine-color-text': '#000000',
    '--mantine-color-body': '#ffffff',
    '--mantine-color-dimmed': '#1a1a1a',
    '--mantine-color-default-border': '#000000',
    '--mantine-color-placeholder': '#333333',
  },
  dark: {},
});

/** Keeps <html lang dir> and Mantine's direction in step with the chosen language. */
function DocumentSettings() {
  const { locale, textSize, contrast } = useSettings();
  const { setDirection } = useDirection();
  const dir = directionOf(locale);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = dir;
    html.style.fontSize = ROOT_FONT_SIZE[textSize];
    html.dataset.contrast = contrast;
    html.dataset.textSize = textSize;
    setDirection(dir);
  }, [locale, dir, textSize, contrast, setDirection]);

  return null;
}

export interface ZikimProviderProps {
  children: ReactNode;
  /** Use 'test' in unit tests: turns off transitions and portals. */
  env?: 'default' | 'test';
}

/** Wraps the whole hub. Sub-apps never render this themselves. */
export function ZikimProvider({ children, env = 'default' }: ZikimProviderProps) {
  const { locale, contrast } = useSettings();
  return (
    <DirectionProvider initialDirection={directionOf(locale)} detectDirection={false}>
      <MantineProvider
        theme={contrast === 'high' ? highContrastTheme : normalTheme}
        cssVariablesResolver={contrast === 'high' ? highContrastColors : normalColors}
        forceColorScheme="light"
        env={env}
      >
        <DocumentSettings />
        {children}
      </MantineProvider>
    </DirectionProvider>
  );
}
