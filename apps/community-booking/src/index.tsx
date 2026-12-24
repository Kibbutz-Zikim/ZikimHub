import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppT } from '@zikim/sdk';
import { Page, PageHeader, StateMessage } from '@zikim/ui';
import { LIST_LIMIT } from './store';
import { isService, type ServiceRecord } from './data';
import { useBooking, useLoad } from './hooks';
import { Loaded } from './parts';
import { canCreateService, canManageService } from './permissions';
import { Home } from './screens/Home';
import { ManageBooking } from './screens/ManageBooking';
import { ManageHome } from './screens/ManageHome';
import { ManageService } from './screens/ManageService';
import { MyBookings } from './screens/MyBookings';
import { NewService } from './screens/NewService';
import { RequestBooking } from './screens/RequestBooking';
import { ServiceScreen } from './screens/ServiceScreen';
import { SettingsScreen } from './settings-screens/SettingsScreen';
import { parentOf, type View } from './view';

export default function App() {
  const context = useBooking();
  const { services: collection } = context.store;
  const services = useLoad(
    useCallback(async () => {
      const records = await collection.list({ order: 'oldest', limit: LIST_LIMIT });
      return records.filter((record) => isService(record.data));
    }, [collection]),
  );
  const [view, setView] = useState<View>({ name: 'home' });
  const top = useRef<HTMLDivElement>(null);
  const isFirst = useRef(true);

  // A new screen starts at its top, for the eyes and for the keyboard.
  useEffect(() => {
    if (isFirst.current) isFirst.current = false;
    else top.current?.focus();
  }, [view]);

  return (
    <Page>
      <div ref={top} tabIndex={-1} style={{ outline: 'none', scrollMarginTop: '6rem' }}>
        <Loaded load={services}>
          {(list) => (
            <Screen
              key={JSON.stringify(view)}
              {...{ view, context, services: list }}
              go={setView}
              reloadServices={services.reload}
            />
          )}
        </Loaded>
      </div>
    </Page>
  );
}

export type ScreenProps = {
  context: ReturnType<typeof useBooking>;
  services: ServiceRecord[];
  go: (view: View) => void;
  onBack: () => void;
};

function Screen({
  view,
  context,
  services,
  go,
  reloadServices,
}: Omit<ScreenProps, 'onBack'> & { view: View; reloadServices: () => void }) {
  const onBack = () => go(parentOf(view) ?? { name: 'home' });
  const props = { context, services, go, onBack };
  const { me } = context;
  const service =
    'serviceId' in view ? services.find((record) => record.id === view.serviceId) : undefined;

  switch (view.name) {
    case 'home':
      return <Home {...props} />;
    case 'mine':
      return <MyBookings {...props} />;
    case 'manageHome':
      return canCreateService(me) ? (
        <ManageHome {...props} onChanged={reloadServices} />
      ) : (
        <Closed onBack={onBack} />
      );
    case 'newService':
      return canCreateService(me) ? (
        <NewService {...props} onCreated={reloadServices} />
      ) : (
        <Closed onBack={onBack} />
      );
    case 'service':
      return service ? (
        <ServiceScreen {...props} service={service} date={view.date} />
      ) : (
        <Closed onBack={onBack} />
      );
    case 'request':
      return service ? (
        <RequestBooking {...props} service={service} first={view} />
      ) : (
        <Closed onBack={onBack} />
      );
    case 'manage':
      return service && canManageService(service, me) ? (
        <ManageService
          {...props}
          service={service}
          tab={view.tab}
          date={view.date}
          onChanged={reloadServices}
        />
      ) : (
        <Closed onBack={onBack} />
      );
    case 'settings':
      return service && canManageService(service, me) ? (
        <SettingsScreen {...props} service={service} part={view.part} onChanged={reloadServices} />
      ) : (
        <Closed onBack={onBack} />
      );
    case 'manageBooking':
      return service && canManageService(service, me) ? (
        <ManageBooking {...props} service={service} bookingId={view.bookingId} />
      ) : (
        <Closed onBack={onBack} />
      );
  }
}

/** A screen this person can't open, or a service that is gone. */
function Closed({ onBack }: { onBack: () => void }) {
  const { t } = useAppT();
  return (
    <>
      <PageHeader title={t('closed.title')} onBack={onBack} />
      <StateMessage icon="🚪" title={t('closed.message')} />
    </>
  );
}
