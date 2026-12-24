import { useState } from 'react';
import { useApp, useAppT, useCurrentUser, useSettings } from '@zikim/sdk';
import { Page, PageHeader, SegmentedControl, StateMessage } from '@zikim/ui';
import { useIsPubAdmin } from './access';
import { MyPurchases } from './screens/MyPurchases';
import { SellerSide } from './screens/SellerSide';

type Side = 'seller' | 'mine';

/** The pub: residents see their own purchases, and its admins also run sales. */
export default function App() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const me = useCurrentUser();
  const isPubAdmin = useIsPubAdmin();
  const [side, setSide] = useState<Side>('seller');

  return (
    <Page>
      <PageHeader title={manifest.name[locale]} description={manifest.description[locale]} />
      {isPubAdmin && (
        <SegmentedControl
          fullWidth
          aria-label={t('sides.label')}
          data={[
            { value: 'seller', label: t('sides.seller') },
            { value: 'mine', label: t('sides.mine') },
          ]}
          value={side}
          onChange={(value) => setSide(value as Side)}
        />
      )}
      {!me ? (
        <StateMessage icon="🍻" title={t('signIn.title')} message={t('signIn.message')} />
      ) : (
        <>
          {/* Only hidden, not removed, so a sale in progress is still there on the way back. */}
          {isPubAdmin && (
            <div hidden={side !== 'seller'}>
              <SellerSide />
            </div>
          )}
          {!(isPubAdmin && side === 'seller') && <MyPurchases key={me.id} me={me} />}
        </>
      )}
    </Page>
  );
}
