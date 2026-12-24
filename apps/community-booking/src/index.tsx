import { useApp, useAppT, useSettings } from '@zikim/sdk';
import { Page, PageHeader, StateMessage } from '@zikim/ui';

/** The home screen. The community's services will be listed here. */
export default function App() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  return (
    <Page>
      <PageHeader title={manifest.name[locale]} description={manifest.description[locale]} />
      <StateMessage icon="📅" title={t('home.emptyTitle')} message={t('home.emptyMessage')} />
    </Page>
  );
}
