import { useState } from 'react';
import {
  SUPPORTED_LOCALES,
  directionOf,
  useAppT,
  useFormat,
  useSettings,
  type Locale,
} from '@zikim/sdk';
import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  UserText,
} from '@zikim/ui';
import { Demo, LocalePanel } from '../parts';
import { formatterFor } from '../shared-candidate/formatterFor';

const PRESETS = [0, 1, 2, 5, 21, 1_000_000];

const PLURAL_CODE = `// locales/he.json: Hebrew has a real form for two
"apples_zero": "אין תפוחים בסל",
"apples_one": "תפוח אחד בסל",
"apples_two": "שני תפוחים בסל",
"apples_other": "{{n}} תפוחים בסל"

// locales/en.json
"apples_zero": "No apples in the basket",
"apples_one": "One apple in the basket",
"apples_other": "{{n}} apples in the basket"

// es.json and pt.json may add "_many" (used for millions)

const { t } = useAppT();
const format = useFormat();
t('apples', { count, n: format.number(count) });`;

const DIR_CODE = `// Text that people type can be in any language:
<Text dir="auto">{typedText}</Text>`;

const USER_TEXT_CODE = `// What people write is shown as written, in any language.
// Where the device can translate on its own, a small button
// offers a translation into the reader's language, and back.
<UserText>{record.data.text}</UserText>

// If you saved the language it was written in, pass it:
<UserText lang={record.data.lang}>{record.data.text}</UserText>`;

const SAMPLES = ['he', 'en', 'es', 'pt'] as const;

const MISSING_CODE = `// typo: the screen shows the key itself
t('aples', { count })
// pnpm check:i18n can't see typos in code. Look at every screen.`;

/** Which plural form i18next picks: `_zero` wins for 0 when the key has one. */
function pluralForm(locale: Locale, count: number): string {
  if (count === 0) return 'zero';
  return new Intl.PluralRules(locale).select(count);
}

export function TranslationsSection() {
  const { t } = useAppT();
  const { locale } = useSettings();
  const format = useFormat();
  const [countField, setCountField] = useState<number | string>(2);
  const count = Number(countField) || 0;
  // Start with text in the "other" direction, so the difference shows right away.
  const [typed, setTyped] = useState(() =>
    t('translations.direction.sample', { lng: locale === 'he' ? 'en' : 'he' }),
  );

  return (
    <Stack gap="xl">
      <Demo
        icon="🍎"
        title={t('translations.plurals.title')}
        description={t('translations.plurals.description')}
        code={PLURAL_CODE}
      >
        <Stack gap="md">
          <Group gap="sm" role="group" aria-label={t('translations.plurals.presets')}>
            {PRESETS.map((n) => (
              <Button
                key={n}
                variant={n === count ? 'filled' : 'default'}
                aria-pressed={n === count}
                onClick={() => setCountField(n)}
              >
                {format.number(n)}
              </Button>
            ))}
          </Group>
          <NumberInput
            label={t('translations.plurals.howMany')}
            value={countField}
            min={0}
            max={10_000_000}
            allowDecimal={false}
            allowNegative={false}
            onChange={setCountField}
            maw="16rem"
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            {SUPPORTED_LOCALES.map((l) => (
              <LocalePanel key={l} locale={l} isCurrent={l === locale}>
                <Stack gap="xs">
                  <Text fz="lg" fw={500}>
                    {t('translations.plurals.apples', {
                      count,
                      n: formatterFor(l).number(count),
                      lng: l,
                    })}
                  </Text>
                  <Group gap="xs" dir={directionOf(locale)} lang={locale}>
                    <Text fz="sm" c="dimmed">
                      {t('translations.plurals.form')}
                    </Text>
                    <Badge variant="light" ff="monospace" dir="ltr">
                      {`_${pluralForm(l, count)}`}
                    </Badge>
                  </Group>
                </Stack>
              </LocalePanel>
            ))}
          </SimpleGrid>
        </Stack>
      </Demo>

      <Demo
        icon="↔️"
        title={t('translations.direction.title')}
        description={t('translations.direction.description')}
        code={DIR_CODE}
      >
        <Stack gap="md">
          <TextInput
            label={t('translations.direction.label')}
            description={t('translations.direction.hint')}
            value={typed}
            onChange={(e) => setTyped(e.currentTarget.value)}
          />
          <Group gap="sm">
            <Button
              variant="default"
              onClick={() => setTyped(t('translations.direction.sample', { lng: 'he' }))}
            >
              {t('translations.direction.tryHebrew')}
            </Button>
            <Button
              variant="default"
              onClick={() => setTyped(t('translations.direction.sample', { lng: 'en' }))}
            >
              {t('translations.direction.tryEnglish')}
            </Button>
          </Group>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <Paper p="md" bg="sand.0" shadow="none">
              <Stack gap="xs">
                <Badge variant="light" color="green">
                  {t('translations.direction.withAuto')}
                </Badge>
                <Text dir="auto" fz="lg" mih="1.6em">
                  {typed}
                </Text>
              </Stack>
            </Paper>
            <Paper p="md" bg="sand.0" shadow="none">
              <Stack gap="xs">
                <Badge variant="light" color="red">
                  {t('translations.direction.withoutAuto')}
                </Badge>
                <Text fz="lg" mih="1.6em">
                  {typed}
                </Text>
              </Stack>
            </Paper>
          </SimpleGrid>
        </Stack>
      </Demo>

      <Demo
        icon="🌐"
        title={t('translations.userText.title')}
        description={t('translations.userText.description')}
        code={USER_TEXT_CODE}
      >
        <Stack gap="md">
          {SAMPLES.map((lng) => (
            <Paper key={lng} p="md" bg="sand.0" shadow="none">
              <UserText lang={lng}>{t('translations.userText.sample', { lng })}</UserText>
            </Paper>
          ))}
          <Text c="dimmed" fz="sm">
            {t('translations.userText.note')}
          </Text>
        </Stack>
      </Demo>

      <Demo
        icon="🔍"
        title={t('translations.missing.title')}
        description={t('translations.missing.description')}
        code={MISSING_CODE}
      >
        <Alert color="yellow" title={t('translations.missing.alertTitle')}>
          <Box ff="monospace" dir="ltr">
            {t('translations.missing.typo')}
          </Box>
        </Alert>
      </Demo>
    </Stack>
  );
}
