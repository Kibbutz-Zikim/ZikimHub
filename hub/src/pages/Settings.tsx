import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  Button,
  Card,
  Page,
  PageHeader,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@zikim/ui';
import {
  CONTRASTS,
  LOCALE_NATIVE_NAMES,
  SUPPORTED_LOCALES,
  TEXT_SIZES,
  updateSettings,
  useSettings,
  type Contrast,
  type TextSize,
} from '@zikim/sdk';

export function Settings() {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const settings = useSettings();

  return (
    <Page>
      <PageHeader title={t('settings.title')} onBack={() => navigate('/')} />

      <Card withBorder padding="lg" radius="lg">
        <Stack gap="md">
          <Title order={2} id="language-heading">
            {t('settings.language')}
          </Title>
          <SimpleGrid
            cols={{ base: 1, xs: 2 }}
            spacing="sm"
            role="group"
            aria-labelledby="language-heading"
          >
            {SUPPORTED_LOCALES.map((locale) => {
              const selected = settings.locale === locale;
              return (
                <Button
                  key={locale}
                  lang={locale}
                  variant={selected ? 'filled' : 'default'}
                  aria-pressed={selected}
                  onClick={() => updateSettings({ locale })}
                >
                  {LOCALE_NATIVE_NAMES[locale]}
                </Button>
              );
            })}
          </SimpleGrid>
        </Stack>
      </Card>

      <Card withBorder padding="lg" radius="lg">
        <Stack gap="md">
          <Title order={2} id="text-size-heading">
            {t('settings.textSize')}
          </Title>
          <SegmentedControl
            fullWidth
            aria-labelledby="text-size-heading"
            value={settings.textSize}
            onChange={(value) => updateSettings({ textSize: value as TextSize })}
            data={TEXT_SIZES.map((size) => ({
              value: size,
              label: t(`settings.textSizes.${size}`),
            }))}
          />
          <Text>{t('settings.textSizeSample')}</Text>
        </Stack>
      </Card>

      <Card withBorder padding="lg" radius="lg">
        <Stack gap="md">
          <Title order={2} id="contrast-heading">
            {t('settings.contrast')}
          </Title>
          <SegmentedControl
            fullWidth
            aria-labelledby="contrast-heading"
            value={settings.contrast}
            onChange={(value) => updateSettings({ contrast: value as Contrast })}
            data={CONTRASTS.map((c) => ({ value: c, label: t(`settings.contrasts.${c}`) }))}
          />
        </Stack>
      </Card>
    </Page>
  );
}
