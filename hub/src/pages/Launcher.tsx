import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  AppTile,
  Card,
  Hero,
  IconBubble,
  Page,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
  Title,
} from '@zikim/ui';
import { useFormat, useSettings } from '@zikim/sdk';
import type { RegisteredApp } from '../apps/registeredApp';
import { InstallBanner } from '../install/InstallBanner';

/** Below this many apps, a "more on the way" tile keeps the grid from looking empty. */
const FEW_APPS = 4;

function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function Launcher({ apps }: { apps: RegisteredApp[] }) {
  const { t } = useTranslation('hub');
  const { locale, textSize } = useSettings();
  const format = useFormat();
  const navigate = useNavigate();
  const now = new Date();

  return (
    <Page>
      <Hero
        title={t(`launcher.greeting.${greetingKey(now.getHours())}`)}
        subtitle={format.date(now, { weekday: 'long', day: 'numeric', month: 'long' })}
      >
        <Text c="white" fz="md">
          {t('launcher.tagline')}
        </Text>
      </Hero>

      <InstallBanner />

      {apps.length === 0 ? (
        <StateMessage
          icon="🌱"
          title={t('launcher.emptyTitle')}
          message={t('launcher.emptyMessage')}
        />
      ) : (
        <Stack gap="md">
          <Title order={2}>{t('launcher.title')}</Title>
          <SimpleGrid
            cols={{ base: textSize === 'xlarge' ? 1 : 2, sm: 3, md: 4 }}
            spacing="md"
            verticalSpacing="md"
          >
            {apps.map(({ manifest }) => (
              <AppTile
                key={manifest.slug}
                icon={manifest.icon}
                label={manifest.name[locale]}
                description={manifest.description[locale]}
                onClick={() =>
                  manifest.kind === 'external' && manifest.url
                    ? window.open(manifest.url, '_blank', 'noopener,noreferrer')
                    : navigate(`/apps/${manifest.slug}`)
                }
              />
            ))}
            {apps.length < FEW_APPS && (
              <Card
                shadow="none"
                bg="transparent"
                style={{ border: '2px dashed var(--mantine-color-sand-4)' }}
              >
                <Stack align="center" ta="center" gap="sm" justify="center" h="100%">
                  <IconBubble size="lg" color="sunset">
                    ✨
                  </IconBubble>
                  <Text fw={600} fz="lg" lh={1.3}>
                    {t('launcher.moreTitle')}
                  </Text>
                  <Text c="dimmed" fz="sm" lh={1.4}>
                    {t('launcher.moreMessage')}
                  </Text>
                </Stack>
              </Card>
            )}
          </SimpleGrid>
        </Stack>
      )}
    </Page>
  );
}
