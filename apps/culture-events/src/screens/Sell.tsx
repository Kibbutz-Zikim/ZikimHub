import { useMemo, useState } from 'react';
import { useAppT, useRecords, type ChargeablePeopleState, type ChargeablePerson } from '@zikim/sdk';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Group,
  OptionCard,
  Section,
  Select,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import { MAX_RECORDS, SALES, validSales, type TicketSale, type TicketType } from '../data';
import { byWhen, cartLines, dateKey, groupOf, ticketsOf, totalOf, type Cart } from '../logic';
import {
  isolate,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  PeopleListClosed,
  PLAIN_LIST,
  SaveFailed,
  useEventWhen,
  useMoney,
  usePrice,
  useSaving,
  type EventList,
  type EventRecord,
} from '../parts';
import { useTicketDesk } from '../tickets';
import { RecentSales } from './RecentSales';

export function Sell({
  events,
  people,
  onlyMe,
  onAddEvent,
}: {
  events: EventList;
  people: ChargeablePeopleState;
  onlyMe: boolean;
  onAddEvent: () => void;
}) {
  const { t } = useAppT();
  const when = useEventWhen();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const today = dateKey(new Date());
  const upcoming = events.list
    .filter((event) => groupOf(event.data, today) === 'upcoming')
    .sort(byWhen);
  const onlyOne = upcoming.length === 1 ? upcoming[0]!.id : null;
  const event = upcoming.find(({ id }) => id === (chosenId ?? onlyOne));

  if (events.status === 'error' || people.status === 'error') {
    return (
      <LoadFailed
        onRetry={() => {
          events.reload();
          people.reload();
        }}
      />
    );
  }
  if (events.status === 'loading' && events.list.length === 0) return <LoadingRows />;
  if (people.status === 'loading') return <LoadingRows />;
  if (upcoming.length === 0) {
    return (
      <StateMessage
        icon="🎭"
        title={t('sell.noEvents')}
        message={t('sell.noEventsHint')}
        action={{ label: t('sell.toEvents'), onClick: onAddEvent }}
      />
    );
  }
  if (people.status === 'notAllowed') return <PeopleListClosed />;
  if (people.people.length === 0) {
    return <StateMessage icon="👥" title={t('sell.noPeople')} message={t('sell.noPeopleHint')} />;
  }

  return (
    <Stack gap="lg">
      {onlyMe && (
        <Alert color="yellow" variant="light">
          <Text>{t('testing.onlyMe')}</Text>
        </Alert>
      )}
      <Section title={t('sell.whichEvent')} icon="🎭">
        {events.full && <ListIsFull />}
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {upcoming.map(({ id, data }) => (
            <OptionCard key={id} selected={id === event?.id} onClick={() => setChosenId(id)}>
              <Text fz="xl" aria-hidden>
                {data.emoji}
              </Text>
              <Text fw={700} lang={data.lang}>
                <bdi>{data.name}</bdi>
              </Text>
              <Text fz="sm">{when(data)}</Text>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      {event ? (
        <SellTickets key={event.id} event={event} people={people.people} />
      ) : (
        <Text c="dimmed">{t('sell.chooseEvent')}</Text>
      )}
    </Stack>
  );
}

function SellTickets({
  event,
  people,
}: {
  event: EventRecord;
  people: readonly ChargeablePerson[];
}) {
  const { t } = useAppT();
  const money = useMoney();
  const desk = useTicketDesk();
  const loaded = useRecords<TicketSale>(SALES, {
    where: { eventId: event.id },
    limit: MAX_RECORDS,
  });
  const sales = useMemo(() => validSales(loaded.records), [loaded.records]);
  const { busy, failed, run } = useSaving();
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [cart, setCart] = useState<Cart>({});
  const [saved, setSaved] = useState<{ name: string; total: number } | null>(null);

  const customer = people.find((person) => person.id === customerId);
  const lines = cartLines(cart, event.data.ticketTypes);
  const total = totalOf(lines);
  const alreadyBought = sales
    .filter(({ data }) => data.customerId === customerId && !data.cancelled)
    .flatMap(({ data }) => data.lines);

  function change(typeId: string, by: number) {
    setSaved(null);
    setCart((now) => ({ ...now, [typeId]: Math.max(0, (now[typeId] ?? 0) + by) }));
  }

  async function save() {
    if (!customer || lines.length === 0) return;
    const sale: TicketSale = {
      eventId: event.id,
      customerId: customer.id,
      customerName: customer.displayName,
      lines,
      cancelled: false,
    };
    // On failure the person and the tickets stay chosen, to try again.
    if (!(await run(() => desk.sell(sale)))) return;
    setSaved({ name: customer.displayName, total });
    setCart({});
    setCustomerId(null);
    loaded.reload();
  }

  return (
    <>
      <Section title={t('sell.who')} icon="👤">
        <Select
          label={t('sell.customer')}
          description={t('sell.notInList')}
          placeholder={t('sell.customerPlaceholder')}
          searchable
          clearable={false}
          nothingFoundMessage={t('sell.noMatch')}
          data={people.map((person) => ({ value: person.id, label: person.displayName }))}
          value={customerId}
          onChange={(value) => {
            setSaved(null);
            setCustomerId(value);
          }}
        />
        {customer && (
          <Group gap="md" wrap="nowrap">
            <Avatar name={customer.displayName} seed={customer.id} emoji={customer.avatarEmoji} />
            <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
              <bdi>{customer.displayName}</bdi>
            </Text>
          </Group>
        )}
        {customer && alreadyBought.length > 0 && (
          <Alert color="blue" variant="light">
            <Text>
              {t('sell.alreadyHas', {
                count: ticketsOf(alreadyBought),
                name: isolate(customer.displayName),
                total: money(totalOf(alreadyBought)),
              })}
            </Text>
          </Alert>
        )}
      </Section>

      <Section title={t('sell.howMany')} icon="🎟️">
        <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
          {event.data.ticketTypes.map((type) => (
            <TicketTypeRow
              key={type.id}
              type={type}
              lang={event.data.lang}
              quantity={cart[type.id] ?? 0}
              onChange={(by) => change(type.id, by)}
            />
          ))}
        </Stack>
      </Section>

      <Card>
        <Stack gap="md">
          <Group justify="space-between" aria-live="polite">
            <Text fw={600} fz="lg">
              {t('sell.total')}
            </Text>
            <Text fw={700} fz="xl">
              {money(total)}
            </Text>
          </Group>
          {failed && <SaveFailed />}
          {(!customer || lines.length === 0) && (
            <Text c="dimmed">{t(customer ? 'sell.chooseTickets' : 'sell.chooseCustomer')}</Text>
          )}
          <Button
            loading={busy}
            disabled={!customer || lines.length === 0}
            onClick={() => void save()}
          >
            {t('sell.save')}
          </Button>
          <div aria-live="polite">
            {saved && (
              <Alert color="green" variant="light">
                <Text>
                  {t('sell.saved', { name: isolate(saved.name), total: money(saved.total) })}
                </Text>
              </Alert>
            )}
          </div>
        </Stack>
      </Card>

      <RecentSales
        sales={sales}
        status={loaded.status}
        full={loaded.records.length >= MAX_RECORDS}
        reload={loaded.reload}
      />
    </>
  );
}

function TicketTypeRow({
  type,
  lang,
  quantity,
  onChange,
}: {
  type: TicketType;
  lang: string;
  quantity: number;
  onChange: (by: number) => void;
}) {
  const { t } = useAppT();
  const price = usePrice();
  return (
    <Card component="li" shadow="none" bg="sand.0" padding="md">
      <Group justify="space-between" gap="md">
        <Stack gap={2} miw={0} style={{ flex: '1 1 6rem', overflowWrap: 'anywhere' }}>
          <Text fw={600} lang={lang}>
            <bdi>{type.name}</bdi>
          </Text>
          <Text c="dimmed">{price(type.priceAgorot)}</Text>
        </Stack>
        <Group gap="sm">
          {quantity > 0 && (
            <>
              <Button
                variant="default"
                aria-label={t('sell.lessOf', { name: type.name })}
                onClick={() => onChange(-1)}
              >
                {t('sell.less')}
              </Button>
              <Text fw={700} fz="lg" miw="2ch" ta="center" aria-live="polite">
                {quantity}
              </Text>
            </>
          )}
          <Button
            variant="light"
            aria-label={t('sell.moreOf', { name: type.name })}
            onClick={() => onChange(1)}
          >
            {t('sell.more')}
          </Button>
        </Group>
      </Group>
    </Card>
  );
}
