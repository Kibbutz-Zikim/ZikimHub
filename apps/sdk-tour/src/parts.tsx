import { useState, type ReactNode } from 'react';
import { useAppT, useSettings, type Locale, LOCALE_NATIVE_NAMES, directionOf } from '@zikim/sdk';
import { Badge, Box, Button, Group, Paper, Section, Stack, Text, Title } from '@zikim/ui';

/** Let long button labels wrap instead of being cut off (Portuguese at extra-large text). */
export const WRAP = {
  root: { height: 'auto', minHeight: '3rem', paddingBlock: '0.5rem' },
  label: { whiteSpace: 'normal', textAlign: 'center' },
} as const;

/** A block of code, always left-to-right, with a "Copy" button. */
export function CodeSample({ code }: { code: string }) {
  const { t } = useAppT();
  const { contrast } = useSettings();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 5000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Stack gap="xs">
      <Group justify="space-between" align="center" gap="sm">
        <Text fw={600} fz="sm" c="dimmed">
          {t('code.title')}
        </Text>
        <Button variant="subtle" onClick={copy} aria-live="polite">
          {copied ? t('code.copied') : t('code.copy')}
        </Button>
      </Group>
      <Box
        component="pre"
        dir="ltr"
        lang="en"
        tabIndex={0}
        aria-label={t('code.title')}
        p="md"
        m={0}
        ff="monospace"
        fz="sm"
        bg="sand.1"
        style={{
          overflowX: 'auto',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          lineHeight: 1.5,
          borderRadius: 'var(--mantine-radius-md)',
          border: contrast === 'high' ? '2px solid var(--mantine-color-text)' : undefined,
        }}
      >
        {code}
      </Box>
    </Stack>
  );
}

/** One demo: a titled card with the live part first and the code under it. */
export function Demo({
  icon,
  title,
  description,
  code,
  children,
}: {
  icon: string;
  title: string;
  description?: string;
  code?: string;
  children: ReactNode;
}) {
  return (
    <Section icon={icon} title={title} description={description}>
      {children}
      {code && <CodeSample code={code} />}
    </Section>
  );
}

/** A small panel that shows something in one specific language. */
export function LocalePanel({
  locale,
  isCurrent,
  children,
}: {
  locale: Locale;
  isCurrent: boolean;
  children: ReactNode;
}) {
  const { t } = useAppT();
  return (
    <Paper p="md" bg={isCurrent ? 'zikim.0' : 'sand.0'} shadow="none">
      <Stack gap="sm">
        <Group justify="space-between" gap="xs" wrap="wrap">
          <Title order={3} fz="md" lang={locale}>
            {LOCALE_NATIVE_NAMES[locale]}
          </Title>
          {isCurrent && (
            <Badge variant="light" tt="none">
              {t('common.yourLanguage')}
            </Badge>
          )}
        </Group>
        <Box lang={locale} dir={directionOf(locale)}>
          {children}
        </Box>
      </Stack>
    </Paper>
  );
}

/** A label and its value, the label quieter than the value. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap={2}>
      <Text fz="sm" c="dimmed">
        {label}
      </Text>
      <Box fw={500}>{children}</Box>
    </Stack>
  );
}
