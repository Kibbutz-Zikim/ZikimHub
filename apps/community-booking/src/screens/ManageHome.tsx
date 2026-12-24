import { useCallback } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import { AppTile, Button, PageHeader, SimpleGrid, Stack, StateMessage } from '@zikim/ui';
import { useLoad } from '../hooks';
import type { ScreenProps } from '../index';
import { isolate } from '../parts';
import { canManageService } from '../permissions';
import { loadReminders } from '../reminders';

/** The services this person manages, and only those. */
export function ManageHome({ context, services, go, onBack }: ScreenProps) {
  const { t } = useAppT();
  const { textSize } = useSettings();
  const mine = services.filter((service) => canManageService(service, context.me));
  const reminders = useLoad(
    useCallback(() => loadReminders(context, services), [context, services]),
  );
  const waiting = (id: string) =>
    reminders.data?.waiting.find((w) => w.service.id === id)?.count ?? 0;
  const create = () => go({ name: 'newService' });
  return (
    <Stack gap="xl">
      <PageHeader title={t('manage.title')} description={t('manage.subtitle')} onBack={onBack} />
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
    </Stack>
  );
}
