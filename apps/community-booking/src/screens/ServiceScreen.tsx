import { useRef, useState } from 'react';
import { useAppT } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  PageHeader,
  Section,
  Stack,
  StateMessage,
  Text,
  UserText,
} from '@zikim/ui';
import type { ServiceRecord } from '../data';
import { useServiceTimes, useWhen, type ServiceTimes } from '../hooks';
import type { ScreenProps } from '../index';
import { CALENDAR_MARGIN, Loaded, ServiceInfo, isolate } from '../parts';
import {
  dayState,
  daySegments,
  openingOn,
  overlaps,
  type DayState,
  type SegmentKind,
} from '../rules';
import { MonthCalendar, type DayInfo } from '../shared-candidate/MonthCalendar';
import { addDays, dateOf, monthOf, nowInIsrael } from '../time';

const TONE: Record<DayState['state'], DayInfo['tone']> = {
  free: 'good',
  full: 'busy',
  closed: 'quiet',
  unknown: 'quiet',
};

export function ServiceScreen({
  context,
  service,
  date: firstDate,
  go,
  onBack,
}: ScreenProps & { service: ServiceRecord; date?: string }) {
  const { t } = useAppT();
  const { data } = service;
  const today = dateOf(nowInIsrael());
  const [date, setDate] = useState(firstDate ?? today);
  const [month, setMonth] = useState(monthOf(date));
  const times = useServiceTimes(context, service.id, month);
  const dayCard = useRef<HTMLDivElement>(null);

  function dayInfo(day: string): DayInfo | null {
    if (!times.data) return null;
    const { bookings, blocks, complete } = times.data;
    const { state, hasPending } = dayState(data, day, bookings, blocks, nowInIsrael(), complete);
    return {
      label: t(`day.${state}`),
      description: t(hasPending ? 'day.withPending' : 'day.plain', { state: t(`day.${state}`) }),
      mark: hasPending ? '⏳' : undefined,
      tone: TONE[state],
    };
  }

  return (
    <Stack gap="xl">
      <PageHeader
        title={`${data.icon} ${isolate(data.name)}`}
        description={t(`approval.${data.approval}`)}
        onBack={onBack}
      />
      {!data.active && (
        <Alert variant="light" color="sunset">
          <Text>{t('refusal.inactive')}</Text>
        </Alert>
      )}
      <Section title={t('service.calendar')} icon="📅">
        {times.status === 'error' ? (
          <Loaded load={times}>{() => null}</Loaded>
        ) : (
          <>
            <Box mx={CALENDAR_MARGIN}>
              <MonthCalendar
                month={month}
                onMonthChange={(next) => {
                  setMonth(next);
                  setDate(next === monthOf(today) ? today : `${next}-01`);
                }}
                selected={date}
                onSelect={(day) => {
                  setDate(day);
                  dayCard.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
                }}
                dayInfo={dayInfo}
                min={today}
                today={today}
                labels={{
                  previous: t('calendar.previous'),
                  next: t('calendar.next'),
                  today: t('calendar.today'),
                }}
              />
            </Box>
            {data.approval === 'manual' && (
              <Text c="dimmed" fz="sm">
                {t('service.pendingLegend')}
              </Text>
            )}
            {times.data && !times.data.complete && (
              <Alert color="red" variant="light">
                <Text>{t('refusal.tooMany')}</Text>
              </Alert>
            )}
          </>
        )}
      </Section>
      {times.data && times.status !== 'error' && (
        <div ref={dayCard} style={{ scrollMarginBlock: '1rem' }}>
          <Day
            {...{ service, date, times: times.data }}
            canAsk={context.me !== null && data.active}
            onAsk={(range) => go({ name: 'request', serviceId: service.id, date, ...range })}
          />
        </div>
      )}
      <Section title={t('info.title')} icon="ℹ️">
        <ServiceInfo service={data} />
      </Section>
    </Stack>
  );
}

const SEGMENT: Record<SegmentKind, { icon: string; color: string }> = {
  free: { icon: '🟢', color: 'zikim' },
  pending: { icon: '⏳', color: 'sunset' },
  taken: { icon: '⛔', color: 'sand' },
  blocked: { icon: '🔒', color: 'sand' },
  past: { icon: '⌛', color: 'sand' },
};

/** One day's hours: what is free, and what isn't. Never who booked. */
function Day({
  service: { data },
  date,
  times,
  canAsk,
  onAsk,
}: {
  service: ServiceRecord;
  date: string;
  times: ServiceTimes;
  canAsk: boolean;
  onAsk: (range?: { start: string; end: string }) => void;
}) {
  const { t } = useAppT();
  const when = useWhen();
  const { bookings, blocks, complete } = times;
  const segments = daySegments(data, date, bookings, blocks, nowInIsrael()).filter(
    (segment) => segment.kind !== 'past',
  );
  const open = complete && segments.some((s) => s.kind === 'free' || s.kind === 'pending');
  // Of this day's own hours: a closure that ran past midnight belongs to the day before.
  const shown = openingOn(data, date) ?? {
    start: `${date}T00:00`,
    end: `${addDays(date, 1)}T00:00`,
  };
  const reasons = blocks.filter((block) => block.reason.trim() && overlaps(block, shown));

  return (
    <Section title={when.day(date)} icon="🕐">
      {segments.length === 0 && (
        <StateMessage icon="🌙" title={t('service.closedDay')} message={t('service.closedHint')} />
      )}
      {segments.length > 0 && (
        <Stack gap="sm" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
          {segments.map((segment) => {
            const kind = complete || segment.kind !== 'free' ? segment.kind : null;
            return (
              <Group key={segment.start} component="li" justify="space-between" gap="xs">
                <Text>{when.hours(segment)}</Text>
                <Badge
                  variant="light"
                  size="lg"
                  h="auto"
                  py={4}
                  color={kind ? SEGMENT[kind].color : 'sand'}
                  leftSection={kind && <span aria-hidden>{SEGMENT[kind].icon}</span>}
                  styles={{ label: { whiteSpace: 'normal' } }}
                >
                  {t(kind ? `segment.${kind}` : 'day.unknown')}
                </Badge>
              </Group>
            );
          })}
        </Stack>
      )}
      {reasons.map((block) => (
        <div key={block.start}>
          <Text c="dimmed" fz="sm">
            {t('service.blockReason')}
          </Text>
          <UserText lang={block.lang}>{block.reason}</UserText>
        </div>
      ))}
      {open && canAsk && (
        <Button onClick={() => onAsk()}>{t(`service.ask.${data.approval}`)}</Button>
      )}
      {open && !canAsk && data.active && <Text c="dimmed">{t('home.guest')}</Text>}
    </Section>
  );
}
