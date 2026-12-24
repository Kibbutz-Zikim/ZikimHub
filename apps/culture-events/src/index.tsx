import { useMemo, useState } from 'react';
import { useApp, useAppT, useRecords, useSettings } from '@zikim/sdk';
import { Page, PageHeader, SegmentedControl, Stack, Text } from '@zikim/ui';
import { useSide, type Side } from './access';
import { EVENTS, MAX_RECORDS, validEvents, type CultureEvent } from './data';
import type { EventList } from './parts';
import { CheckIn } from './screens/CheckIn';
import { MemberView } from './screens/MemberView';
import { FIRST_VIEW, TeamSide } from './screens/TeamSide';
import { useOpenTicket } from './tickets';

/** Culture events: the team sells tickets and checks them at the door; members see their own. */
export default function App() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const { side, canSwitch, setSide } = useSide();
  const [openSaleId, openTicket] = useOpenTicket();
  const [teamView, setTeamView] = useState(FIRST_VIEW);
  const loaded = useRecords<CultureEvent>(EVENTS, { limit: MAX_RECORDS });
  const events: EventList = {
    status: loaded.status,
    reload: loaded.reload,
    full: loaded.records.length >= MAX_RECORDS,
    list: useMemo(() => validEvents(loaded.records), [loaded.records]),
  };

  return (
    <Page>
      <PageHeader title={manifest.name[locale]} description={manifest.description[locale]} />
      {canSwitch && (
        <Stack gap={4}>
          <Text c="dimmed" fz="sm" fw={600}>
            {t('testing.title')}
          </Text>
          <SegmentedControl
            fullWidth
            aria-label={t('testing.title')}
            value={side}
            onChange={(value) => setSide(value as Side)}
            data={[
              { value: 'team', label: t('testing.team') },
              { value: 'resident', label: t('testing.resident') },
            ]}
          />
        </Stack>
      )}
      {side === 'resident' ? (
        <MemberView
          events={events}
          onTryScan={
            canSwitch
              ? (saleId) => {
                  setSide('team');
                  openTicket(saleId);
                }
              : undefined
          }
        />
      ) : openSaleId ? (
        <CheckIn
          key={openSaleId}
          saleId={openSaleId}
          events={events}
          onBack={() => openTicket(null)}
        />
      ) : (
        <TeamSide events={events} view={teamView} onView={setTeamView} canSellToSelf={canSwitch} />
      )}
    </Page>
  );
}
