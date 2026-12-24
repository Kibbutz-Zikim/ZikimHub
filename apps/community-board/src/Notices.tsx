import { useAppT, type AppRecord } from '@zikim/sdk';
import { Card, Divider, Group, Section, Stack, StateMessage, Text, UserText } from '@zikim/ui';
import type { Notice } from './data';
import { useBoardFormat, useIsManager } from './hooks';
import { ExampleBadge, Loaded, RowButton, useOwnerName } from './parts';

type Edit = (record: AppRecord<Notice>) => void;

/** Important notices, above everything else on the board. */
export function ImportantNotices({
  notices,
  onEdit,
}: {
  notices: AppRecord<Notice>[];
  onEdit: Edit;
}) {
  const { t } = useAppT();
  return notices.map((record) => (
    <Card key={record.id} component="section" bg="sunset.0" aria-label={t('notices.important')}>
      <NoticeText record={record} onEdit={onEdit} important />
    </Card>
  ));
}

export function Notices({
  state,
  notices,
  hasImportant,
  onEdit,
}: {
  state: {
    status: 'loading' | 'ready' | 'error';
    records: AppRecord<Notice>[];
    reload: () => void;
  };
  notices: AppRecord<Notice>[];
  /** There are important ones, shown at the top of the board. */
  hasImportant: boolean;
  onEdit: Edit;
}) {
  const { t } = useAppT();
  return (
    <Section title={t('notices.title')} icon="📣">
      <Loaded state={state}>
        {notices.length === 0 && hasImportant && <Text>{t('notices.noOther')}</Text>}
        {notices.length === 0 && !hasImportant && (
          <StateMessage icon="🍃" title={t('notices.emptyTitle')} message={t('notices.empty')} />
        )}
        {notices.map((record, index) => (
          <Stack key={record.id} gap="md">
            {index > 0 && <Divider />}
            <NoticeText record={record} onEdit={onEdit} />
          </Stack>
        ))}
      </Loaded>
    </Section>
  );
}

export function NoticeText({
  record,
  onEdit,
  important = false,
}: {
  record: AppRecord<Notice>;
  onEdit: Edit;
  important?: boolean;
}) {
  const { t } = useAppT();
  const isManager = useIsManager();
  const ownerName = useOwnerName();
  const format = useBoardFormat();
  const notice = record.data;
  return (
    <Stack gap={4} align="flex-start" style={{ overflowWrap: 'anywhere' }}>
      {(important || notice.example) && (
        <Group gap="xs">
          {important && <Text fw={600} c="sunset.9">{`⚠️ ${t('notices.important')}`}</Text>}
          {notice.example && <ExampleBadge />}
        </Group>
      )}
      <Text component="h3" m={0} fw={600} fz="lg" dir="auto">
        {notice.title}
      </Text>
      {notice.details && <UserText lang={notice.lang}>{notice.details}</UserText>}
      <Text c={important ? undefined : 'dimmed'} fz="sm">
        {t('notices.by', {
          name: ownerName(record),
          date: format.shortDate(notice.until),
        })}
      </Text>
      {isManager && (
        <RowButton aria-label={`${t('edit')}: ${notice.title}`} onClick={() => onEdit(record)}>
          {t('edit')}
        </RowButton>
      )}
    </Stack>
  );
}
