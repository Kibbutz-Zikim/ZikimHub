import { useAppT } from '@zikim/sdk';
import { Badge, Group, IconBubble, SimpleGrid, Stack, Text } from '@zikim/ui';
import { Demo, Fact } from '../parts';

const ITEMS = [
  { id: 'navigation', icon: '🧭' },
  { id: 'media', icon: '🖼️' },
  { id: 'notifications', icon: '🔔' },
  { id: 'components', icon: '🧱' },
] as const;

const STANDIN_CODE = `// src/shared-candidate/formatterFor.ts: a small piece other apps could use too,
// behind a clean interface, so the hub can move it into the SDK later.
import type { Locale } from '@zikim/sdk';

export function formatterFor(locale: Locale) {
  return {
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(locale, options).format(value),
    // … the same methods as useFormat(), for a language you choose
  };
}
// Then open an issue with the "SDK proposal" form.`;

export function SoonSection() {
  const { t } = useAppT();
  return (
    <Stack gap="xl">
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        {ITEMS.map((item) => (
          <Demo key={item.id} icon={item.icon} title={t(`soon.items.${item.id}.title`)}>
            <Stack gap="md">
              <Group>
                <Badge variant="light" color="sunset" tt="none">
                  {t('soon.badge')}
                </Badge>
              </Group>
              <Fact label={t('soon.coming')}>
                <Text fw={400}>{t(`soon.items.${item.id}.coming`)}</Text>
              </Fact>
              <Fact label={t('soon.meanwhile')}>
                <Text fw={400}>{t(`soon.items.${item.id}.meanwhile`)}</Text>
              </Fact>
            </Stack>
          </Demo>
        ))}
      </SimpleGrid>
      <Demo
        icon="🧪"
        title={t('soon.standins.title')}
        description={t('soon.standins.description')}
        code={STANDIN_CODE}
      >
        <Group gap="md" wrap="nowrap" align="flex-start">
          <IconBubble size="md" color="sand">
            💡
          </IconBubble>
          <Text>{t('soon.standins.tip')}</Text>
        </Group>
      </Demo>
    </Stack>
  );
}
