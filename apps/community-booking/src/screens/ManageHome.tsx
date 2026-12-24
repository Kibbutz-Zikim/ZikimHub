import { useCallback, useState } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import {
  AppTile,
  Button,
  Group,
  PageHeader,
  Section,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import type { Refusal } from '../actions';
import { useLoad } from '../hooks';
import type { ScreenProps } from '../index';
import { ConfirmButton, RefusalAlert, isolate } from '../parts';
import { canManageService, canTakeOverService } from '../permissions';
import { loadReminders } from '../reminders';
import { takeOverService } from '../settings';

/** The services this person manages, and a way to take over one whose manager left. */
export function ManageHome({
  context,
  services,
  go,
  onBack,
  onChanged,
}: ScreenProps & { onChanged: () => void }) {
  const { t } = useAppT();
  const { textSize } = useSettings();
  const mine = services.filter((service) => canManageService(service, context.me));
  const reminders = useLoad(
    useCallback(() => loadReminders(context, services), [context, services]),
  );
  const waiting = (id: string) =>
    reminders.data?.waiting.find((w) => w.service.id === id)?.count ?? 0;
  const others = services.filter((service) => canTakeOverService(service, context.me));
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  async function takeOver(id: string) {
    const result = await takeOverService(context, id);
    setRefusal(result.ok ? null : result);
    onChanged();
  }
  const create = () => go({ name: 'newService' });
  return (
    <Stack gap="xl">
      <PageHeader title={t('manage.title')} description={t('manage.subtitle')} onBack={onBack} />
      <RefusalAlert refusal={refusal} />
      {mine.length === 0 ? (
        <StateMessage
          icon="🗝️"
          title={t('manage.emptyTitle')}
          message={t('manage.emptyMessage')}
          action={{ label: t('newService.title'), onClick: create }}
        />
      ) : (
        <>
          <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, sm: 3 }} spacing="md">
            {mine.map(({ id, data }) => (
              <AppTile
                key={id}
                icon={data.icon}
                label={isolate(data.name)}
                description={
                  waiting(id) > 0
                    ? `⏳ ${t('reminders.waiting', { count: waiting(id) })}`
                    : t(data.active ? `approval.${data.approval}` : 'manage.inactive')
                }
                onClick={() => go({ name: 'manage', serviceId: id })}
              />
            ))}
          </SimpleGrid>
          <div>
            <Button variant="light" onClick={create}>
              {t('newService.title')}
            </Button>
          </div>
        </>
      )}
      {others.length > 0 && (
        <Section title={t('manage.others.title')} icon="🤝">
          <Text>{t('manage.others.about')}</Text>
          <Stack gap="lg" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
            {others.map(({ id, data }) => (
              <Group key={id} component="li" justify="space-between" gap="sm">
                <Text fw={600}>{`${data.icon} ${isolate(data.name)}`}</Text>
                <ConfirmButton
                  label={t('manage.others.button')}
                  about={isolate(data.name)}
                  title={t('manage.others.question', { name: isolate(data.name) })}
                  keep={t('manage.back')}
                  message={<Text>{t('manage.others.message')}</Text>}
                  onConfirm={() => takeOver(id)}
                />
              </Group>
            ))}
          </Stack>
        </Section>
      )}
    </Stack>
  );
}
