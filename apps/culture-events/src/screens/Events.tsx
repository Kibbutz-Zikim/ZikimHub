import { useState } from 'react';
import { useAppT, useCollection } from '@zikim/sdk';
import { Button, Card, Group, Modal, Section, Stack, StateMessage, Text, Title } from '@zikim/ui';
import { EVENTS, type CultureEvent } from '../data';
import { byWhen, dateKey, groupOf, type EventGroup } from '../logic';
import {
  EventDetails,
  isolate,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  PLAIN_LIST,
  SaveFailed,
  useSaving,
  type EventList,
  type EventRecord,
} from '../parts';
import { EventForm } from './EventForm';

const GROUPS: EventGroup[] = ['upcoming', 'past', 'cancelled'];

export function Events({ events }: { events: EventList }) {
  const { t } = useAppT();
  const collection = useCollection<CultureEvent>(EVENTS);
  const { busy, failed, run } = useSaving();
  /** 'new', the event being changed, or null when the form is closed. */
  const [editing, setEditing] = useState<EventRecord | 'new' | null>(null);
  const [cancelling, setCancelling] = useState<EventRecord | null>(null);
  const today = dateKey(new Date());

  const inGroup = (group: EventGroup) => {
    const soonestFirst = events.list
      .filter((event) => groupOf(event.data, today) === group)
      .sort(byWhen);
    return group === 'upcoming' ? soonestFirst : soonestFirst.reverse();
  };

  async function setCancelled(event: EventRecord, cancelled: boolean) {
    if (!(await run(() => collection.update(event.id, { ...event.data, cancelled })))) return;
    setCancelling(null);
    events.reload();
  }

  const form = (
    <Modal
      opened={editing !== null}
      onClose={() => setEditing(null)}
      title={t(editing === 'new' ? 'events.add' : 'events.editTitle')}
    >
      {editing && (
        <EventForm
          event={editing === 'new' ? null : editing}
          onDone={() => {
            setEditing(null);
            events.reload();
          }}
        />
      )}
    </Modal>
  );

  if (events.status === 'error') return <LoadFailed onRetry={events.reload} />;
  if (events.status === 'loading' && events.list.length === 0) return <LoadingRows />;
  if (events.list.length === 0) {
    return (
      <>
        <StateMessage
          icon="🎭"
          title={t('events.empty')}
          message={t('events.emptyHint')}
          action={{ label: t('events.add'), onClick: () => setEditing('new') }}
        />
        {form}
      </>
    );
  }

  return (
    <Stack gap="lg">
      <Button onClick={() => setEditing('new')}>{t('events.add')}</Button>
      {events.full && <ListIsFull />}
      {failed && !cancelling && <SaveFailed />}
      {GROUPS.map((group) => {
        const list = inGroup(group);
        if (list.length === 0 && group !== 'upcoming') return null;
        return (
          <Section key={group} title={t(`events.${group}`)} icon={GROUP_ICONS[group]}>
            {list.length === 0 && <Text c="dimmed">{t('events.noUpcoming')}</Text>}
            <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
              {list.map((event) => (
                <Card key={event.id} component="li" shadow="none" bg="sand.0" padding="md">
                  <Stack gap="md">
                    <EventDetails event={event.data} />
                    <Group gap="sm">
                      <Button
                        variant="default"
                        aria-label={t('events.editOf', { name: event.data.name })}
                        onClick={() => setEditing(event)}
                      >
                        {t('events.edit')}
                      </Button>
                      {event.data.cancelled ? (
                        <Button
                          variant="subtle"
                          disabled={busy}
                          aria-label={t('events.restoreOf', { name: event.data.name })}
                          onClick={() => void setCancelled(event, false)}
                        >
                          {t('events.restore')}
                        </Button>
                      ) : (
                        <Button
                          variant="subtle"
                          color="red"
                          aria-label={t('events.cancelOf', { name: event.data.name })}
                          onClick={() => setCancelling(event)}
                        >
                          {t('events.cancel')}
                        </Button>
                      )}
                    </Group>
                  </Stack>
                </Card>
              ))}
            </Stack>
          </Section>
        );
      })}
      {form}
      <Modal
        opened={cancelling !== null}
        onClose={() => setCancelling(null)}
        title={t('events.cancelConfirm.heading')}
      >
        {cancelling && (
          <Stack gap="lg">
            <Title order={3}>
              {t('events.cancelConfirm.title', { name: isolate(cancelling.data.name) })}
            </Title>
            <Text>{t('events.cancelConfirm.message')}</Text>
            {failed && <SaveFailed />}
            <Group gap="sm">
              <Button
                color="red"
                loading={busy}
                onClick={() => void setCancelled(cancelling, true)}
              >
                {t('events.cancel')}
              </Button>
              <Button variant="default" onClick={() => setCancelling(null)}>
                {t('events.cancelConfirm.keep')}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}

const GROUP_ICONS: Record<EventGroup, string> = { upcoming: '📅', past: '🕰️', cancelled: '🚫' };
