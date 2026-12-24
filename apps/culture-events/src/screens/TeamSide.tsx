import {
  useAppT,
  useChargeablePeople,
  useCurrentUser,
  type ChargeablePeopleState,
} from '@zikim/sdk';
import { Stack, Tabs, Text } from '@zikim/ui';
import type { EventList } from '../parts';
import { Entry, type EntrySearch } from './Entry';
import { Events } from './Events';
import { Sell } from './Sell';
import { Summary } from './Summary';

const TABS = ['sell', 'entry', 'events', 'summary'] as const;
type Tab = (typeof TABS)[number];
const ICONS: Record<Tab, string> = { sell: '🎟️', entry: '🚪', events: '🎭', summary: '📋' };

/** Where the team is. Kept above this screen, so coming back from a purchase returns to it. */
export type TeamView = { tab: Tab; entry: EntrySearch };
export const FIRST_VIEW: TeamView = { tab: 'sell', entry: { eventId: null, name: '' } };

export function TeamSide({
  events,
  view,
  onView,
  canSellToSelf,
}: {
  events: EventList;
  view: TeamView;
  onView: (view: TeamView) => void;
  /** TEMPORARY, for testing: without access to the hub's list, the only customer is yourself. */
  canSellToSelf: boolean;
}) {
  const { t } = useAppT();
  const { tab } = view;
  const setTab = (next: Tab) => onView({ ...view, tab: next });
  const me = useCurrentUser();
  const hubPeople = useChargeablePeople();
  const onlyMe = canSellToSelf && hubPeople.status === 'notAllowed' && me !== null;
  const people: ChargeablePeopleState = onlyMe
    ? {
        status: 'ready',
        reload: hubPeople.reload,
        people: [
          { id: me.id, displayName: me.displayName, avatarEmoji: me.avatarEmoji, chargeNumber: '' },
        ],
      }
    : hubPeople;

  return (
    <Tabs value={tab} onChange={(value) => setTab((value as Tab | null) ?? 'sell')}>
      {/* Picture over word, so four tabs fit one row on a phone, also in the longer languages. */}
      <Tabs.List grow mb="lg" style={{ flexWrap: 'nowrap' }}>
        {TABS.map((id) => (
          <Tabs.Tab key={id} value={id} mih={56} miw={0} px={2}>
            <Stack gap={2} align="center">
              <Text span fz="xl" lh={1} aria-hidden>
                {ICONS[id]}
              </Text>
              <Text span fz="sm" fw={600}>
                {t(`tabs.${id}`)}
              </Text>
            </Stack>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value="sell">
        <Sell events={events} people={people} onlyMe={onlyMe} onAddEvent={() => setTab('events')} />
      </Tabs.Panel>
      {/* Not kept in the background, so who already came in is always fresh. */}
      <Tabs.Panel value="entry">
        {tab === 'entry' && (
          <Entry
            events={events}
            search={view.entry}
            onSearch={(entry) => onView({ ...view, entry })}
          />
        )}
      </Tabs.Panel>
      <Tabs.Panel value="events">
        <Events events={events} />
      </Tabs.Panel>
      {/* Not kept in the background: sales and charge numbers are loaded fresh each time. */}
      <Tabs.Panel value="summary">{tab === 'summary' && <Summary events={events} />}</Tabs.Panel>
    </Tabs>
  );
}
