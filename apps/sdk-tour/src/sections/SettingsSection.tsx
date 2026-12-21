import {
  CONTRASTS,
  LOCALE_NATIVE_NAMES,
  SUPPORTED_LOCALES,
  TEXT_SIZES,
  directionOf,
  updateSettings,
  useAppT,
  useSettings,
} from '@zikim/sdk';
import { Alert, Badge, Box, Group, OptionCard, Paper, SimpleGrid, Stack, Text } from '@zikim/ui';
import { Demo, Fact } from '../parts';

const SETTINGS_CODE = `import { useSettings, updateSettings, directionOf } from '@zikim/sdk';

// re-renders on change
const { locale, textSize, contrast } = useSettings();
// 'rtl' for Hebrew, else 'ltr'
directionOf(locale);
// rarely needed: the hub has a Settings screen
updateSettings({ textSize: 'xlarge' });`;

const DIRECTION_CODE = `// Rows and grids flip on their own. Never use left/right:
// start → end
<Group justify="space-between">…</Group>
// padding-inline-start
<Box ps="md" />
// Only arrows and other "reading order" symbols need a manual flip:
const forward = directionOf(locale) === 'rtl' ? '←' : '→';`;

const SIZE_SAMPLE = { normal: 'md', large: 'lg', xlarge: 'xl' } as const;

export function SettingsSection() {
  const { t } = useAppT();
  const settings = useSettings();
  const { locale, textSize, contrast } = settings;
  const dir = directionOf(locale);

  return (
    <Stack gap="xl">
      <Alert color="blue" title={t('settings.note.title')}>
        {t('settings.note.message')}
      </Alert>

      <Demo
        icon="🗣️"
        title={t('settings.language.title')}
        description={t('settings.language.description')}
      >
        {/* Bigger text, fewer columns: the layout reacts to the setting too. */}
        <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, xs: 2, sm: 4 }} spacing="sm">
          {SUPPORTED_LOCALES.map((l) => (
            <OptionCard
              key={l}
              lang={l}
              selected={l === locale}
              onClick={() => updateSettings({ locale: l })}
            >
              <Text fw={600} fz="lg">
                {LOCALE_NATIVE_NAMES[l]}
              </Text>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Demo>

      <Demo
        icon="🔠"
        title={t('settings.textSize.title')}
        description={t('settings.textSize.description')}
      >
        <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
          {TEXT_SIZES.map((size) => (
            <OptionCard
              key={size}
              selected={size === textSize}
              onClick={() => updateSettings({ textSize: size })}
            >
              <Stack gap={4} align="center">
                <Text fw={600} fz={SIZE_SAMPLE[size]} aria-hidden>
                  {t('settings.textSize.sample')}
                </Text>
                <Text>{t(`settings.textSize.${size}`)}</Text>
              </Stack>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Demo>

      <Demo
        icon="🌓"
        title={t('settings.contrast.title')}
        description={t('settings.contrast.description')}
      >
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          {CONTRASTS.map((c) => (
            <OptionCard
              key={c}
              selected={c === contrast}
              onClick={() => updateSettings({ contrast: c })}
            >
              <Text fw={600}>{t(`settings.contrast.${c}`)}</Text>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Demo>

      <Demo
        icon="📡"
        title={t('settings.live.title')}
        description={t('settings.live.description')}
        code={SETTINGS_CODE}
      >
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="md">
          <Fact label={t('settings.live.locale')}>
            <Code>{locale}</Code>
          </Fact>
          <Fact label={t('settings.live.direction')}>
            <Code>{dir}</Code>
          </Fact>
          <Fact label={t('settings.live.textSize')}>
            <Code>{textSize}</Code>
          </Fact>
          <Fact label={t('settings.live.contrast')}>
            <Code>{contrast}</Code>
          </Fact>
        </SimpleGrid>
      </Demo>

      <Demo
        icon="🔁"
        title={t('settings.flip.title')}
        description={t('settings.flip.description')}
        code={DIRECTION_CODE}
      >
        <Group justify="space-between" gap="md" wrap="nowrap">
          <Paper p="md" bg="zikim.0" shadow="none">
            <Text fw={600}>{t('settings.flip.start')}</Text>
          </Paper>
          <Text fz="xl" aria-hidden>
            {dir === 'rtl' ? '←' : '→'}
          </Text>
          <Paper p="md" bg="sunset.0" shadow="none">
            <Text fw={600}>{t('settings.flip.end')}</Text>
          </Paper>
        </Group>
        <Text c="dimmed" fz="sm">
          {t(dir === 'rtl' ? 'settings.flip.nowRtl' : 'settings.flip.nowLtr')}
        </Text>
      </Demo>
    </Stack>
  );
}

function Code({ children }: { children: string }) {
  return (
    <Box component="span" ff="monospace" dir="ltr">
      <Badge variant="light" tt="none" ff="monospace" fz="sm">
        {children}
      </Badge>
    </Box>
  );
}
