import { useApp, useAppT, useSettings } from '@zikim/sdk';
import { Page, PageHeader, StateMessage } from '@zikim/ui';
import { useIsPubAdmin } from './access';
import { SellerSide } from './screens/SellerSide';

/** The pub: its admins run sales here. The customers' side comes later. */
export default function App() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const isPubAdmin = useIsPubAdmin();

  return (
    <Page>
      <PageHeader title={manifest.name[locale]} description={manifest.description[locale]} />
      {isPubAdmin ? (
        <SellerSide />
      ) : (
        <StateMessage icon="🍻" title={t('staffOnly.title')} message={t('staffOnly.message')} />
      )}
    </Page>
  );
}
