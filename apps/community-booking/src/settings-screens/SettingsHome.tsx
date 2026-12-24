import { useAppT } from '@zikim/sdk';
import { Button, Card, Group, Section, Stack, Text, Title } from '@zikim/ui';
import type { ServiceRecord } from '../data';
import type { ScreenProps } from '../index';
import { ConfirmButton } from '../parts';
import { updateService } from '../settings';
import { SETTINGS_PARTS, type SettingsPart } from '../view';
import { useSave } from './useSave';

const ICONS: Record<SettingsPart, string> = {
  info: '📝',
  hours: '🕐',
  booking: '🙋',
  closures: '🔒',
};

type Props = ScreenProps & { service: ServiceRecord; onChanged: () => void };

/** The list of settings, and whether the service takes bookings at all. */
export function SettingsHome({ context, service, go, onChanged }: Props) {
  const { t } = useAppT();
  const { busy, save, messages } = useSave(onChanged);
  const { active } = service.data;
  const setActive = (next: boolean) =>
    save((accepted) => updateService(context, service.id, { active: next }, accepted));

  return (
    <Stack gap="md">
      {SETTINGS_PARTS.map((part) => (
        <Card key={part} padding="md">
          <Stack gap="sm">
            <Group gap="sm" wrap="nowrap">
              <Text span fz="1.5rem" aria-hidden>
                {ICONS[part]}
              </Text>
              <div>
                <Title order={2} fz="lg">
                  {t(`settings.parts.${part}.title`)}
                </Title>
                <Text c="dimmed">{t(`settings.parts.${part}.about`)}</Text>
              </div>
            </Group>
            <div>
              <Button
                variant="light"
                aria-label={t('settings.openPart', { part: t(`settings.parts.${part}.title`) })}
                onClick={() => go({ name: 'settings', serviceId: service.id, part })}
              >
                {t('settings.open')}
              </Button>
            </div>
          </Stack>
        </Card>
      ))}
      <Section title={t('settings.active.title')} icon={active ? '🟢' : '⏸️'}>
        <Text>{t(active ? 'settings.active.on' : 'settings.active.off')}</Text>
        {messages}
        <div>
          {active ? (
            <ConfirmButton
              label={t('settings.active.stop')}
              title={t('settings.active.stopTitle')}
              keep={t('manage.back')}
              disabled={busy}
              message={<Text>{t('settings.active.stopMessage')}</Text>}
              onConfirm={() => setActive(false)}
            />
          ) : (
            <Button loading={busy} onClick={() => void setActive(true)}>
              {t('settings.active.start')}
            </Button>
          )}
        </div>
      </Section>
    </Stack>
  );
}
