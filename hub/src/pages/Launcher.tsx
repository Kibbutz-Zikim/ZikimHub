import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { AppTile, Page, SimpleGrid, StateMessage, Title } from '@zikim/ui';
import { useSettings } from '@zikim/sdk';
import type { RegisteredApp } from '../apps/registeredApp';

export function Launcher({ apps }: { apps: RegisteredApp[] }) {
  const { t } = useTranslation('hub');
  const { locale } = useSettings();
  const navigate = useNavigate();

  if (apps.length === 0) {
    return (
      <Page>
        <StateMessage
          icon="🌱"
          title={t('launcher.emptyTitle')}
          message={t('launcher.emptyMessage')}
        />
      </Page>
    );
  }

  return (
    <Page>
      <Title order={1}>{t('launcher.title')}</Title>
      <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="md">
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
      </SimpleGrid>
    </Page>
  );
}
