import { useApp, useAppT, useSettings } from '@zikim/sdk';
import {
  AppTile,
  Button,
  Group,
  Hero,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
  Title,
} from '@zikim/ui';
import type { ScreenProps } from '../index';
import { isolate } from '../parts';
import { canCreateService } from '../permissions';
import { RemindersCard } from './RemindersCard';

export function Home({ context, services, go }: Omit<ScreenProps, 'onBack'>) {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale, textSize } = useSettings();
  const { me } = context;
  const isManager = canCreateService(me);
  const active = services.filter((service) => service.data.active);

  return (
    <Stack gap="xl">
      <Hero title={manifest.name[locale]} subtitle={manifest.description[locale]} />
      {me ? (
        <Group gap="sm">
          <Button variant="light" onClick={() => go({ name: 'mine' })}>
            {t('mine.title')}
          </Button>
          {isManager && (
            <Button variant="light" onClick={() => go({ name: 'manageHome' })}>
              {t('manage.title')}
            </Button>
          )}
        </Group>
      ) : (
        <Text c="dimmed">{t('home.guest')}</Text>
      )}
      {me && <RemindersCard {...{ context, services, go }} />}
      {active.length === 0 ? (
        <StateMessage
          icon="📅"
          title={t('home.emptyTitle')}
          message={t(isManager ? 'home.emptyManager' : 'home.emptyMessage')}
          action={
            isManager
              ? { label: t('newService.title'), onClick: () => go({ name: 'newService' }) }
              : undefined
          }
        />
      ) : (
        <Stack gap="md">
          <Title order={2}>{t('home.choose')}</Title>
          <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, sm: 3 }} spacing="md">
            {active.map(({ id, data }) => (
              <AppTile
                key={id}
                icon={data.icon}
                label={isolate(data.name)}
                description={t(`approval.${data.approval}`)}
                onClick={() => go({ name: 'service', serviceId: id })}
              />
            ))}
          </SimpleGrid>
        </Stack>
      )}
    </Stack>
  );
}
