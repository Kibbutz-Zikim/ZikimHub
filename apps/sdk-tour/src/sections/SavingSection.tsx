import { useEffect, useState, type ReactNode } from 'react';
import {
  useAppT,
  useCollection,
  useCurrentUser,
  useFormat,
  useRecords,
  useSettings,
  type AppRecord,
  type Visibility,
} from '@zikim/sdk';
import {
  Alert,
  Badge,
  Button,
  Group,
  IconBubble,
  OptionCard,
  Paper,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  StateMessage,
  Switch,
  Text,
} from '@zikim/ui';
import { Demo, WRAP } from '../parts';
import { PretendOffline } from '../pretendOffline';
import {
  COLOUR_IDS,
  ITEMS_COLLECTION,
  SHAPE_IDS,
  emojiFor,
  validItems,
  whenAdded,
  type ColourId,
  type ShapeId,
  type TourItem,
} from '../items';

const ADD_CODE = `import { useCollection, useRecords } from '@zikim/sdk';

// a type, not an interface, so it fits the record data type
type Item = { shape: 'circle' | 'square' | 'heart'; colour: string };

const jar = useCollection<Item>('tour-items');
const { reload } = useRecords<Item>('tour-items');

async function addItem() {
  // 'members' (the default): everyone signed in sees it
  // 'private': only you and this app's admins
  await jar.add({ shape: 'circle', colour: 'blue' }, { visibility: 'private' });
  reload(); // the list doesn't refresh on its own
}`;

const LIST_CODE = `const { status, records, reload } = useRecords<Item>('tour-items', {
  mine: onlyMine,                                  // only what I added
  where: colour ? { colour } : undefined,         // data contains these values
});

if (status === 'loading' && records.length === 0) return <Skeleton height="4rem" />;
if (status === 'error')
  return <StateMessage icon="🌧️" title={t('error.title')}
           action={{ label: t('tryAgain'), onClick: reload }} />;
if (records.length === 0) return <StateMessage icon="🫙" title={t('empty.title')} />;

return records.map((r) => (
  <li key={r.id}>
    <Text dir="auto">{r.ownerName ?? t('formerMember')}</Text>
    <Text>{format.time(new Date(r.createdAt))}</Text>
    {r.isMine && <Badge tt="none">{t('mine')}</Badge>}
    {r.isMine && (
      <Button variant="subtle" onClick={async () => { await jar.remove(r.id); reload(); }}>
        {t('remove')}
      </Button>
    )}
  </li>
));`;

/** Show the loading skeleton only if loading takes longer than this (avoids a flicker). */
const LOADER_DELAY_MS = 300;

/** `useRecords` keeps the state; this only decides whether the wait has been long enough to show. */
function useDelayedFlag(on: boolean, episode: string): boolean {
  const [shownFor, setShownFor] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setShownFor(episode), LOADER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [on, episode]);
  return on && shownFor === episode;
}

/**
 * "Blue circle", "עיגול כחול": each language orders the words itself (one key, whole phrase), so
 * every form is passed in and each translation picks the ones it needs.
 */
function useItemName() {
  const { t } = useAppT();
  return (item: TourItem) =>
    t('saving.jar.itemName', {
      shape: t(`saving.shapes.${item.shape}`),
      shapeWord: t(`saving.shapeWords.${item.shape}`),
      colour: t(`saving.colours.${item.colour}`),
      colourWord: t(`saving.colourWords.${item.colour}`),
    });
}

type Notice =
  | { kind: 'added'; item: TourItem; visibility: Visibility }
  | { kind: 'removed'; item: TourItem; visibility: Visibility }
  | { kind: 'addFailed' }
  | { kind: 'removeFailed' };

export function SavingSection() {
  const [offline, setOffline] = useState(false);
  return (
    <PretendOffline offline={offline}>
      <SavingDemo offline={offline} onOffline={setOffline} />
    </PretendOffline>
  );
}

function SavingDemo({
  offline,
  onOffline,
}: {
  offline: boolean;
  onOffline: (offline: boolean) => void;
}) {
  const { t } = useAppT();
  const me = useCurrentUser();
  const jar = useCollection<TourItem>(ITEMS_COLLECTION);
  const [onlyMine, setOnlyMine] = useState(false);
  const [colour, setColour] = useState<ColourId | null>(null);
  const [loads, setLoads] = useState(0);
  const options = { mine: onlyMine, where: colour ? { colour } : undefined };
  const {
    status,
    records,
    reload: reloadRecords,
  } = useRecords<TourItem>(ITEMS_COLLECTION, options);
  const reload = () => {
    setLoads((n) => n + 1);
    reloadRecords();
  };
  const [notice, setNotice] = useState<Notice | null>(null);

  async function add(item: TourItem, visibility: Visibility) {
    try {
      await jar.add(item, { visibility });
      setNotice({ kind: 'added', item, visibility });
    } catch {
      setNotice({ kind: 'addFailed' });
    }
    reload();
  }

  async function remove(record: AppRecord<TourItem>) {
    try {
      await jar.remove(record.id);
      setNotice({ kind: 'removed', item: record.data, visibility: record.visibility });
    } catch {
      setNotice({ kind: 'removeFailed' });
    }
    reload();
  }

  const showSkeleton = useDelayedFlag(
    status === 'loading' && records.length === 0,
    `${JSON.stringify(options)}#${loads}`,
  );

  return (
    <Stack gap="xl">
      <Alert
        color={me ? 'blue' : 'yellow'}
        title={me ? t('saving.where.sharedTitle') : t('saving.where.localTitle')}
      >
        {me ? t('saving.where.shared') : t('saving.where.local')} {t('saving.where.noSecrets')}
      </Alert>

      <AddDemo onAdd={add} />

      <Demo
        icon="🫙"
        title={t('saving.jar.title')}
        description={t('saving.jar.description')}
        code={LIST_CODE}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <Switch
            checked={onlyMine}
            onChange={(e) => setOnlyMine(e.currentTarget.checked)}
            label={t('saving.jar.onlyMine')}
            description={t('saving.jar.onlyMineHint')}
          />
          <Select
            label={t('saving.jar.colour')}
            description={t('saving.jar.colourHint')}
            data={[
              { value: 'any', label: t('saving.jar.anyColour') },
              ...COLOUR_IDS.map((c) => ({ value: c, label: t(`saving.colours.${c}`) })),
            ]}
            value={colour ?? 'any'}
            onChange={(v) => setColour(!v || v === 'any' ? null : (v as ColourId))}
            allowDeselect={false}
          />
        </SimpleGrid>
        <Paper p="md" bg="sunset.0" shadow="none">
          <Switch
            checked={offline}
            onChange={(e) => {
              onOffline(e.currentTarget.checked);
              setNotice(null);
            }}
            label={t('saving.offline.label')}
            description={t('saving.offline.hint')}
          />
        </Paper>

        <div aria-live="polite">{notice && <NoticeMessage notice={notice} onUndo={add} />}</div>

        <Paper
          p="md"
          bg="sand.0"
          shadow="none"
          mih="12rem"
          aria-live="polite"
          aria-busy={status === 'loading'}
        >
          <JarContents
            status={status}
            records={records}
            showSkeleton={showSkeleton}
            filtered={onlyMine || colour !== null}
            onRetry={reload}
            onClearFilters={() => {
              setOnlyMine(false);
              setColour(null);
            }}
            onRemove={remove}
          />
        </Paper>
      </Demo>
    </Stack>
  );
}

function AddDemo({ onAdd }: { onAdd: (item: TourItem, visibility: Visibility) => Promise<void> }) {
  const { t } = useAppT();
  const { textSize } = useSettings();
  const [shape, setShape] = useState<ShapeId>('circle');
  const [colour, setColour] = useState<ColourId>('blue');
  const [visibility, setVisibility] = useState<Visibility>('members');
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    await onAdd({ shape, colour }, visibility);
    setBusy(false);
  }

  return (
    <Demo
      icon="➕"
      title={t('saving.add.title')}
      description={t('saving.add.description')}
      code={ADD_CODE}
    >
      <Choice label={t('saving.add.shape')} id="sdk-tour-shape">
        <SimpleGrid cols={{ base: textSize === 'xlarge' ? 2 : 3, xs: 3 }} spacing="sm">
          {SHAPE_IDS.map((s) => (
            <OptionCard key={s} selected={shape === s} onClick={() => setShape(s)}>
              <Stack gap={4} align="center">
                <Text fz="xl" aria-hidden>
                  {emojiFor({ shape: s, colour })}
                </Text>
                <Text fw={600} ta="center">
                  {t(`saving.shapes.${s}`)}
                </Text>
              </Stack>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Choice>

      <Choice label={t('saving.add.colour')} id="sdk-tour-colour">
        <SimpleGrid cols={{ base: 2, xs: 3, sm: 5 }} spacing="sm">
          {COLOUR_IDS.map((c) => (
            <OptionCard key={c} selected={colour === c} onClick={() => setColour(c)}>
              <Stack gap={4} align="center">
                <Text fz="xl" aria-hidden>
                  {emojiFor({ shape, colour: c })}
                </Text>
                <Text fw={600} ta="center">
                  {t(`saving.colours.${c}`)}
                </Text>
              </Stack>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Choice>

      <Choice label={t('saving.add.who')} id="sdk-tour-visibility">
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          {(['members', 'private'] as const).map((v) => (
            <OptionCard key={v} selected={visibility === v} onClick={() => setVisibility(v)}>
              <Group gap="sm" wrap="nowrap">
                <Text fz="xl" aria-hidden>
                  {v === 'members' ? '👥' : '🔒'}
                </Text>
                <Stack gap={0}>
                  <Text fw={600}>{t(`saving.visibility.${v}`)}</Text>
                  <Text fz="sm" c="dimmed">
                    {t(`saving.visibility.${v}Hint`)}
                  </Text>
                </Stack>
              </Group>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Choice>

      <Button onClick={add} loading={busy} fullWidth styles={WRAP}>
        {t('saving.add.button')}
      </Button>
    </Demo>
  );
}

/** A labelled group of option cards. */
function Choice({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <Stack gap="xs" role="group" aria-labelledby={id}>
      <Text fw={600} id={id}>
        {label}
      </Text>
      {children}
    </Stack>
  );
}

function NoticeMessage({
  notice,
  onUndo,
}: {
  notice: Notice;
  onUndo: (item: TourItem, visibility: Visibility) => Promise<void>;
}) {
  const { t } = useAppT();
  const itemName = useItemName();
  if (notice.kind === 'addFailed' || notice.kind === 'removeFailed') {
    return (
      <Alert color="red" title={`⚠️ ${t(`saving.notice.${notice.kind}Title`)}`}>
        {t(`saving.notice.${notice.kind}`)}
      </Alert>
    );
  }
  return (
    <Alert
      color="green"
      title={`✅ ${t(`saving.notice.${notice.kind}`, { item: itemName(notice.item) })}`}
    >
      <Group justify="space-between" gap="sm">
        <Text fz="sm">
          {notice.kind === 'added'
            ? t(`saving.notice.addedFor.${notice.visibility}`)
            : t('saving.notice.removedText')}
        </Text>
        {notice.kind === 'removed' && (
          <Button variant="default" onClick={() => onUndo(notice.item, notice.visibility)}>
            {t('saving.notice.undo')}
          </Button>
        )}
      </Group>
    </Alert>
  );
}

function JarContents({
  status,
  records,
  showSkeleton,
  filtered,
  onRetry,
  onClearFilters,
  onRemove,
}: {
  status: 'loading' | 'ready' | 'error';
  records: AppRecord<TourItem>[];
  showSkeleton: boolean;
  filtered: boolean;
  onRetry: () => void;
  onClearFilters: () => void;
  onRemove: (record: AppRecord<TourItem>) => Promise<void>;
}) {
  const { t } = useAppT();
  const items = validItems(records);

  if (status === 'error') {
    return (
      <StateMessage
        icon="🌧️"
        title={t('saving.jar.error.title')}
        message={t('saving.jar.error.message')}
        action={{ label: t('saving.jar.error.retry'), onClick: onRetry }}
      />
    );
  }
  if (status === 'loading' && items.length === 0) {
    if (!showSkeleton) return null;
    return (
      <Stack gap="md" aria-label={t('saving.jar.loading')}>
        {[0, 1, 2].map((i) => (
          <Group key={i} gap="md" wrap="nowrap">
            <Skeleton height="3rem" width="3rem" circle />
            <Stack gap="xs" style={{ flex: 1 }}>
              <Skeleton height="1.1rem" width="50%" radius="md" />
              <Skeleton height="0.9rem" width="30%" radius="md" />
            </Stack>
          </Group>
        ))}
      </Stack>
    );
  }
  if (items.length === 0) {
    return filtered ? (
      <StateMessage
        icon="🔍"
        title={t('saving.jar.noMatch.title')}
        message={t('saving.jar.noMatch.message')}
        action={{ label: t('saving.jar.noMatch.action'), onClick: onClearFilters }}
      />
    ) : (
      <StateMessage
        icon="🫙"
        title={t('saving.jar.empty.title')}
        message={t('saving.jar.empty.message')}
      />
    );
  }
  return (
    <Stack gap="md" style={{ opacity: status === 'loading' ? 0.6 : 1 }}>
      <Text fw={600}>{t('saving.jar.count', { count: items.length })}</Text>
      <Stack gap="md" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
        {items.map((record) => (
          <ItemRow key={record.id} record={record} onRemove={onRemove} />
        ))}
      </Stack>
    </Stack>
  );
}

function ItemRow({
  record,
  onRemove,
}: {
  record: AppRecord<TourItem>;
  onRemove: (record: AppRecord<TourItem>) => Promise<void>;
}) {
  const { t } = useAppT();
  const format = useFormat();
  const me = useCurrentUser();
  const { textSize } = useSettings();
  const itemName = useItemName();
  const [busy, setBusy] = useState(false);
  const { data } = record;
  const owner =
    record.ownerName ??
    (record.isMine ? (me?.displayName ?? t('saving.jar.you')) : t('saving.jar.formerMember'));
  const when = whenAdded(record.createdAt);
  const whenText =
    when.kind === 'now'
      ? t('saving.jar.justNow')
      : when.kind === 'today'
        ? t('saving.jar.todayAt', { time: format.time(when.at) })
        : format.relative(-when.days, 'day');

  async function remove() {
    setBusy(true);
    await onRemove(record);
    setBusy(false);
  }

  return (
    // At extra-large text the emoji goes above the words, so the words keep the full width.
    <Group
      component="li"
      gap="md"
      wrap={textSize === 'xlarge' ? 'wrap' : 'nowrap'}
      align="flex-start"
    >
      <IconBubble size="md" color="sea">
        {emojiFor(data)}
      </IconBubble>
      <Stack gap={4} style={{ flex: '1 1 14rem', minWidth: 0 }}>
        <Group gap="xs">
          <Text fw={600}>{itemName(data)}</Text>
          {record.isMine && (
            <Badge variant="light" color="sunset" tt="none">
              {t('saving.jar.mine')}
            </Badge>
          )}
          {record.visibility === 'private' && (
            <Badge variant="outline" tt="none">
              🔒 {t('saving.jar.private')}
            </Badge>
          )}
        </Group>
        <Text fz="sm" c="dimmed">
          {t('saving.jar.by')}{' '}
          <Text component="bdi" fz="sm" fw={500} c="dimmed">
            {owner}
          </Text>
        </Text>
        <Text fz="sm" c="dimmed">
          {whenText}
        </Text>
        {record.isMine && (
          <Group mt="xs">
            <Button
              variant="default"
              styles={WRAP}
              loading={busy}
              onClick={remove}
              aria-label={t('saving.jar.removeItem', { item: itemName(data) })}
            >
              {t('saving.jar.remove')}
            </Button>
          </Group>
        )}
      </Stack>
    </Group>
  );
}
