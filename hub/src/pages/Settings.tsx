import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { IconCode, IconContrast, IconLanguage, IconTextSize } from '@tabler/icons-react';
import { Box, OptionCard, Page, PageHeader, Section, SimpleGrid, Switch, Text } from '@zikim/ui';
import { InstallSection } from '../install/InstallSection';
import { useAuth } from '../auth/AuthProvider';
import { setDevMode, useDevMode } from '../devMode';
import {
  CONTRASTS,
  LOCALE_NATIVE_NAMES,
  SUPPORTED_LOCALES,
  TEXT_SIZES,
  updateSettings,
  useSettings,
  type TextSize,
} from '@zikim/sdk';

/** Preview glyph size for each text-size option, relative to the current text. */
const GLYPH_SIZE: Record<TextSize, string> = {
  normal: '1.25em',
  large: '1.5em',
  xlarge: '1.75em',
};

export function Settings() {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const settings = useSettings();
  const { isDeveloper } = useAuth();
  const devMode = useDevMode();
  // Bigger text needs wider options: fewer per row, so labels never break mid-word.
  const pairCols = settings.textSize === 'xlarge' ? 1 : 2;
  const sizeCols = settings.textSize === 'normal' ? 3 : 1;

  return (
    <Page>
      <PageHeader
        title={t('settings.title')}
        description={t('settings.autoSaved')}
        onBack={() => navigate('/')}
      />

      <Section
        title={t('settings.language')}
        description={t('settings.languageHint')}
        icon={<IconLanguage size={26} />}
        titleId="language-heading"
      >
        <SimpleGrid cols={pairCols} spacing="md" role="group" aria-labelledby="language-heading">
          {SUPPORTED_LOCALES.map((locale) => (
            <OptionCard
              key={locale}
              lang={locale}
              selected={settings.locale === locale}
              onClick={() => updateSettings({ locale })}
            >
              <Text component="span" fz="lg" fw={600}>
                {LOCALE_NATIVE_NAMES[locale]}
              </Text>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>

      <Section
        title={t('settings.textSize')}
        description={t('settings.textSizeHint')}
        icon={<IconTextSize size={26} />}
        titleId="text-size-heading"
      >
        <SimpleGrid cols={sizeCols} spacing="md" role="group" aria-labelledby="text-size-heading">
          {TEXT_SIZES.map((size) => (
            <OptionCard
              key={size}
              selected={settings.textSize === size}
              onClick={() => updateSettings({ textSize: size })}
            >
              <Text component="span" fz={GLYPH_SIZE[size]} fw={600} lh={1.1} aria-hidden>
                {t('settings.textSizeGlyph')}
              </Text>
              <Text component="span" fw={600}>
                {t(`settings.textSizes.${size}`)}
              </Text>
            </OptionCard>
          ))}
        </SimpleGrid>
        <Box bg="sand.0" p="md" style={{ borderRadius: 'var(--mantine-radius-md)' }}>
          <Text>{t('settings.textSizeSample')}</Text>
        </Box>
      </Section>

      <Section
        title={t('settings.contrast')}
        description={t('settings.contrastHint')}
        icon={<IconContrast size={26} />}
        titleId="contrast-heading"
      >
        <SimpleGrid cols={pairCols} spacing="md" role="group" aria-labelledby="contrast-heading">
          {CONTRASTS.map((contrast) => (
            <OptionCard
              key={contrast}
              selected={settings.contrast === contrast}
              onClick={() => updateSettings({ contrast })}
            >
              <Box
                aria-hidden
                px="md"
                py={4}
                fw={700}
                style={
                  contrast === 'high'
                    ? { background: '#fff', color: '#000', border: '2px solid #000' }
                    : {
                        background: 'var(--mantine-color-sand-1)',
                        color: 'var(--mantine-color-sand-8)',
                      }
                }
                bdrs="sm"
              >
                {t('settings.textSizeGlyph')}
              </Box>
              <Text component="span" fw={600}>
                {t(`settings.contrasts.${contrast}`)}
              </Text>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      <InstallSection />

      {isDeveloper && (
        <Section
          title={t('settings.developer')}
          description={t('settings.developerHint')}
          icon={<IconCode size={26} />}
        >
          <Switch
            label={t('settings.devMode')}
            checked={devMode}
            onChange={(e) => setDevMode(e.currentTarget.checked)}
          />
        </Section>
      )}
    </Page>
  );
}
