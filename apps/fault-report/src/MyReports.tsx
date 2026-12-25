import { useEffect, useState } from 'react';
import { useAppT } from '@zikim/sdk';
import { Badge, Button, Card, Section, Stack, StateMessage, Text } from '@zikim/ui';
import type { ReportRecord } from './data';
import { useReports, useSeen } from './hooks';
import { isLater, isUpdate, latest } from './logic';
import {
  CATEGORY_ICONS,
  Description,
  Loaded,
  MapButton,
  Notice,
  ReportPhoto,
  ReportTags,
  useMoment,
} from './parts';

const MINE = { mine: true };

/** Tells a resident that a manager answered one of their reports. */
export function UpdatesNotice({ onOpen }: { onOpen: () => void }) {
  const { t } = useAppT();
  const { records } = useReports(MINE);
  const { until } = useSeen();
  const count = until === null ? 0 : records.filter((r) => isUpdate(r, until)).length;
  if (count === 0) return null;
  return (
    <Notice
      icon="🔔"
      text={t('mine.updates', { count })}
      action={t('mine.showUpdates')}
      onOpen={onOpen}
    />
  );
}

export function MyReports({ onReport }: { onReport: () => void }) {
  const { t } = useAppT();
  const load = useReports(MINE);
  const { until, markSeen } = useSeen();
  // What was new when this screen opened stays marked until the person leaves it.
  const [seenAtOpen, setSeenAtOpen] = useState<string | null>(null);
  if (seenAtOpen === null && until !== null) setSeenAtOpen(until);

  const newest = latest(
    load.records.filter((r) => r.data.status !== 'new').map((r) => r.updatedAt),
  );
  const unseen = load.ready && until !== null && newest !== '' && isLater(newest, until);
  useEffect(() => {
    if (unseen) void markSeen(newest);
    // markSeen changes on every render; only a newer update matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unseen, newest]);

  const open = load.records.filter((r) => r.data.open);
  const history = load.records.filter((r) => !r.data.open);
  const list = (records: ReportRecord[]) =>
    records.map((record) => (
      <MyReport
        key={record.id}
        record={record}
        updated={seenAtOpen !== null && isUpdate(record, seenAtOpen)}
      />
    ));

  return (
    <Loaded load={load}>
      {() =>
        load.records.length === 0 ? (
          <StateMessage
            icon="🌤️"
            title={t('mine.emptyTitle')}
            message={t('mine.emptyMessage')}
            action={{ label: t('mine.report'), onClick: onReport }}
          />
        ) : (
          <Stack gap="xl">
            <Section title={t('mine.open')} icon="🛠️">
              {open.length > 0 ? list(open) : <Text c="dimmed">{t('mine.noOpen')}</Text>}
            </Section>
            {history.length > 0 && (
              <Section title={t('mine.history')} icon="🗂️">
                {list(history)}
              </Section>
            )}
          </Stack>
        )
      }
    </Loaded>
  );
}

function MyReport({ record, updated }: { record: ReportRecord; updated: boolean }) {
  const { t } = useAppT();
  const moment = useMoment();
  const [showPhoto, setShowPhoto] = useState(false);
  const { data } = record;
  return (
    <Card shadow="none" bg="sand.0" padding="md">
      <Stack gap="sm" align="flex-start">
        {updated && <Badge color="sunset">{t('mine.updated')}</Badge>}
        <Text fw={600}>
          <span aria-hidden>{CATEGORY_ICONS[data.category]} </span>
          {t(`category.${data.category}`)}
          {' · '}
          <bdi>{data.location}</bdi>
        </Text>
        <ReportTags report={data} />
        <Description report={data} />
        {data.position && <MapButton position={data.position} />}
        <Text c="dimmed" fz="sm">
          {t('sentAt', { when: moment(record.createdAt) })}
        </Text>
        {data.status !== 'new' && (
          <Text c="dimmed" fz="sm">
            {t('updatedAt', { when: moment(record.updatedAt) })}
          </Text>
        )}
        {data.photoId &&
          (showPhoto ? (
            <ReportPhoto photoId={data.photoId} />
          ) : (
            <Button variant="subtle" onClick={() => setShowPhoto(true)}>
              {t('photo.show')}
            </Button>
          ))}
      </Stack>
    </Card>
  );
}
