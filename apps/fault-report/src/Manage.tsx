import { useEffect, useState } from 'react';
import { useAppT, useCollection, usePhoneNumbers } from '@zikim/sdk';
import {
  Alert,
  Anchor,
  Button,
  Card,
  Group,
  Page,
  PageHeader,
  Section,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import {
  CATEGORIES,
  CLOSED_STATUSES,
  OPEN_STATUSES,
  REPORTS,
  URGENCIES,
  type Report,
  type ReportRecord,
  type Status,
} from './data';
import { useReports } from './hooks';
import { filterReports, isOpen, markReport, NO_FILTERS, urgentFirst, type Filters } from './logic';
import {
  Accuracy,
  CATEGORY_ICONS,
  Description,
  Fact,
  Loaded,
  MapButton,
  Notice,
  ReportPhoto,
  ReportTags,
  ReportTitle,
  SomethingFailed,
  useMoment,
} from './parts';

/** Often enough to notice a new report, rarely enough for the hub's free plan. */
const REFRESH_MINUTES = 2;
const ALL = 'all';

/** Tells a manager about reports nobody has read yet. */
export function NewReportsNotice({ onOpen }: { onOpen: () => void }) {
  const { t } = useAppT();
  const { records } = useReports({ where: { status: 'new' } }, REFRESH_MINUTES);
  if (records.length === 0) return null;
  return (
    <Notice
      icon="🔔"
      text={t('manage.newReports', { count: records.length })}
      action={t('manage.showNew')}
      onOpen={onOpen}
    />
  );
}

/** What the managers' list shows. */
export interface ListChoice {
  view: 'open' | 'history';
  filters: Filters;
}

export function Manage({
  choice: { view, filters },
  onChoice,
  onOpen,
}: {
  choice: ListChoice;
  onChoice: (choice: ListChoice) => void;
  onOpen: (record: ReportRecord) => void;
}) {
  const load = useReports({ where: { open: view === 'open' } }, REFRESH_MINUTES);
  const { t } = useAppT();
  const setFilters = (next: Filters) => onChoice({ view, filters: next });

  const matching = filterReports(load.records, filters);
  const shown = view === 'open' ? urgentFirst(matching) : matching;
  const newCount = load.records.filter((r) => r.data.status === 'new').length;

  return (
    <Section title={t('manage.title')} description={t('manage.onlyManagers')} icon="🛠️">
      <SegmentedControl
        fullWidth
        aria-label={t('manage.view')}
        value={view}
        data={[
          { value: 'open', label: t('manage.open') },
          { value: 'history', label: t('manage.history') },
        ]}
        onChange={(value) => {
          onChoice({
            view: value === 'history' ? 'history' : 'open',
            filters: { ...filters, status: null },
          });
        }}
      />
      <ReportFilters
        filters={filters}
        statuses={view === 'open' ? OPEN_STATUSES : CLOSED_STATUSES}
        onChange={setFilters}
      />
      <Loaded load={load}>
        {() => (
          <Stack gap="sm">
            {view === 'open' && newCount > 0 && (
              <Text fw={600} role="status">
                <span aria-hidden>🔔 </span>
                {t('manage.newReports', { count: newCount })}
              </Text>
            )}
            {load.records.length === 0 && (
              <StateMessage
                icon={view === 'open' ? '🌤️' : '🗂️'}
                title={t(`manage.${view}Empty`)}
                message={t(`manage.${view}EmptyMessage`)}
              />
            )}
            {load.records.length > 0 && shown.length === 0 && (
              <StateMessage
                icon="🔎"
                title={t('filter.noneTitle')}
                action={{ label: t('filter.clear'), onClick: () => setFilters(NO_FILTERS) }}
              />
            )}
            {shown.map((record) => (
              <ReportCard key={record.id} record={record} onOpen={() => onOpen(record)} />
            ))}
            {load.cutOff && <Text c="dimmed">{t('manage.cutOff')}</Text>}
          </Stack>
        )}
      </Loaded>
    </Section>
  );
}

function ReportFilters({
  filters,
  statuses,
  onChange,
}: {
  filters: Filters;
  statuses: readonly Status[];
  onChange: (filters: Filters) => void;
}) {
  const { t } = useAppT();
  const choices = [
    { name: 'category', options: CATEGORIES },
    { name: 'urgency', options: URGENCIES },
    { name: 'status', options: statuses },
  ] as const;
  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
      {choices.map(({ name, options }) => (
        <Select
          key={name}
          label={t(`filter.${name}`)}
          value={filters[name] ?? ALL}
          allowDeselect={false}
          data={[
            { value: ALL, label: t('filter.all') },
            ...options.map((value) => ({ value, label: t(`${name}.${value}`) })),
          ]}
          onChange={(value) => onChange({ ...filters, [name]: value === ALL ? null : value })}
        />
      ))}
    </SimpleGrid>
  );
}

function ReportCard({ record, onOpen }: { record: ReportRecord; onOpen: () => void }) {
  const { t } = useAppT();
  const moment = useMoment();
  const { data } = record;
  return (
    <Card component="article" shadow="none" bg="sand.0" padding="md">
      <Stack gap="sm">
        <ReportTitle report={data} />
        <ReportTags report={data} />
        <Text dir="auto" lineClamp={2}>
          {data.description}
        </Text>
        <Text c="dimmed" fz="sm">
          <bdi>{record.ownerName ?? t('formerMember')}</bdi>
          {' · '}
          {moment(record.createdAt)}
        </Text>
        <Button
          variant="light"
          aria-label={t('manage.detailsOf', {
            category: t(`category.${data.category}`),
            location: data.location,
          })}
          onClick={onOpen}
        >
          {t('manage.details')}
        </Button>
      </Stack>
    </Card>
  );
}

/** One report on a page of its own, where a manager marks how it was taken care of. */
export function ReportDetails({
  record,
  onChange,
  onBack,
}: {
  record: ReportRecord;
  onChange: (record: ReportRecord) => void;
  onBack: () => void;
}) {
  const { t } = useAppT();
  const moment = useMoment();
  const reports = useCollection<Report>(REPORTS);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'saved' | 'failed' | null>(null);
  const { data } = record;
  // The list may have been scrolled far down.
  useEffect(() => {
    window.scrollTo({ top: 0 }); // no `return`: newer browsers give back a promise
  }, []);

  async function mark(status: Status) {
    setBusy(true);
    setResult(null);
    try {
      onChange(await markReport(reports, record.id, status));
      setResult('saved');
    } catch {
      setResult('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHeader
        title={t(`category.${data.category}`)}
        onBack={onBack}
        backLabel={t('manage.back')}
      />
      <Section title={t('manage.reportTitle')} icon={CATEGORY_ICONS[data.category]}>
        <ReportTags report={data} />
        <Fact label={t('form.location')}>
          <Stack gap="xs" align="flex-start">
            <bdi>{data.location}</bdi>
            {data.position && (
              <>
                <MapButton position={data.position} />
                <Accuracy position={data.position} />
              </>
            )}
          </Stack>
        </Fact>
        <Fact label={t('form.description')}>
          <Description report={data} />
        </Fact>
        {data.photoId && (
          <Fact label={t('photo.title')}>
            <ReportPhoto photoId={data.photoId} />
          </Fact>
        )}
        <Fact label={t('manage.reporter')}>
          <bdi>{record.ownerName ?? t('formerMember')}</bdi>
        </Fact>
        <ReporterPhone personId={record.ownerId} />
        <Fact label={t('manage.sent')}>{moment(record.createdAt)}</Fact>
        {data.status !== 'new' && (
          <Fact label={t('manage.lastChange')}>{moment(record.updatedAt)}</Fact>
        )}
      </Section>

      {result === 'saved' && (
        <Alert variant="light" role="status" icon={<span aria-hidden>✅</span>}>
          <Text>{t(`manage.marked.${data.status}`)}</Text>
        </Alert>
      )}
      {result === 'failed' && <SomethingFailed text={t('manage.markFailed')} />}

      <Group gap="sm">
        {isOpen(data.status) ? (
          <>
            <Button loading={busy} onClick={() => void mark('handled')}>
              {t('manage.markHandled')}
            </Button>
            {data.status === 'new' && (
              <Button variant="light" disabled={busy} onClick={() => void mark('read')}>
                {t('manage.markRead')}
              </Button>
            )}
            <Button variant="default" disabled={busy} onClick={() => void mark('notRelevant')}>
              {t('manage.markNotRelevant')}
            </Button>
          </>
        ) : (
          <Button variant="light" loading={busy} onClick={() => void mark('read')}>
            {t('manage.reopen')}
          </Button>
        )}
      </Group>
    </Page>
  );
}

/** The number from the reporter's hub profile, if they added one. Tapping it calls. */
function ReporterPhone({ personId }: { personId: string | null }) {
  const { t } = useAppT();
  const { status, phones } = usePhoneNumbers(personId ? [personId] : []);
  if (!personId || status === 'loading' || status === 'notAllowed') return null;
  const number = phones[personId];
  return (
    <Fact label={t('form.phone')}>
      {number ? (
        <Anchor href={`tel:${number.replace(/[^\d+]/g, '')}`} fw={600}>
          <bdi dir="ltr">{number}</bdi>
        </Anchor>
      ) : (
        t(status === 'error' ? 'manage.phoneFailed' : 'manage.phoneNone')
      )}
    </Fact>
  );
}
