import { useEffect, useState, type FormEvent } from 'react';
import {
  useApp,
  useAppT,
  useCollection,
  useCurrentUser,
  useRecords,
  useSettings,
} from '@zikim/sdk';
import {
  Alert,
  Button,
  Card,
  Page,
  PageHeader,
  Section,
  Skeleton,
  Stack,
  StateMessage,
  Text,
  TextInput,
  UserText,
} from '@zikim/ui';
import { ITEMS, type Item } from './data';

/** A starting point: add an item, see everyone's items, remove your own. Replace it with your idea. */
export default function App() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const me = useCurrentUser();
  const items = useCollection<Item>(ITEMS);
  const { status, records, reload } = useRecords<Item>(ITEMS);
  const showSkeleton = useDelay(status === 'loading' && records.length === 0);

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(work: () => Promise<unknown>) {
    setBusy(true);
    setFailed(false);
    try {
      await work();
      reload();
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    if (clean && (await change(() => items.add({ text: clean })))) setText('');
  }

  return (
    <Page>
      <PageHeader title={manifest.name[locale]} description={manifest.description[locale]} />

      <Section title={t('add.title')} icon="✏️">
        <form onSubmit={(e) => void add(e)}>
          <Stack gap="md">
            <TextInput
              label={t('add.label')}
              value={text}
              maxLength={200}
              dir="auto"
              onChange={(e) => setText(e.currentTarget.value)}
            />
            <Button type="submit" loading={busy}>
              {t('add.button')}
            </Button>
          </Stack>
        </form>
        {failed && (
          <Alert color="red" variant="light" role="alert">
            <Text>{t('saveFailed')}</Text>
          </Alert>
        )}
      </Section>

      <Section title={t('list.title')} icon="📋">
        {showSkeleton && <Skeleton h={72} />}
        {status === 'error' && (
          <StateMessage
            icon="⚠️"
            title={t('list.errorTitle')}
            message={t('list.errorMessage')}
            action={{ label: t('list.retry'), onClick: reload }}
          />
        )}
        {status === 'ready' && records.length === 0 && (
          <StateMessage icon="🌱" title={t('list.emptyTitle')} message={t('list.emptyMessage')} />
        )}
        <Stack gap="sm">
          {records.map((record) => (
            <Card key={record.id} shadow="none" bg="sand.0" padding="md">
              <Stack gap="xs" align="flex-start">
                <UserText>{record.data.text}</UserText>
                <Text c="dimmed" fz="sm">
                  <bdi>{record.ownerName ?? t('list.formerMember')}</bdi>
                </Text>
                {(record.isMine || me?.isAppAdmin) && (
                  <Button
                    variant="subtle"
                    color="red"
                    disabled={busy}
                    onClick={() => void change(() => items.remove(record.id))}
                  >
                    {t('list.remove')}
                  </Button>
                )}
              </Stack>
            </Card>
          ))}
        </Stack>
      </Section>
    </Page>
  );
}

/** True only after `active` has lasted 300 ms, so quick loads don't flash a skeleton. */
function useDelay(active: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setLate(true), 300);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [active]);
  return active && late;
}
