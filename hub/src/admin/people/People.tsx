import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Group,
  Page,
  PageHeader,
  Section,
  Skeleton,
  Stack,
  StateMessage,
  Switch,
  Text,
  TextInput,
} from '@zikim/ui';
import { useAuth } from '../../auth/AuthProvider';
import { createPeopleApi, PeopleError, type Person } from './peopleApi';
import { PersonEditor } from './PersonEditor';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** From this many people on, a search box is quicker than scrolling. */
const SEARCH_FROM = 6;

type Load = { kind: 'loading' } | { kind: 'ready'; people: Person[] } | { kind: 'error' };
type Notice = { kind: 'ok' | 'error'; text: string } | null;

/** Hub admins add, change and remove the people who may sign in (ADR 0016). */
export default function People() {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const { user, client, refresh } = useAuth();
  const myId = user?.id;
  const api = useMemo(
    () => (client && myId ? createPeopleApi(client, myId) : null),
    [client, myId],
  );

  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Person | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    api.list().then(
      (people) => alive && setLoad({ kind: 'ready', people }),
      () => alive && setLoad({ kind: 'error' }),
    );
    return () => {
      alive = false;
    };
  }, [api, attempt]);

  if (!api || !user) return null;

  const people = load.kind === 'ready' ? load.people : [];
  const iAmOwner = people.some((p) => p.userId === user.id && p.level === 'owner');
  const wanted = search.trim().toLocaleLowerCase();
  const shown = wanted
    ? people.filter((p) => p.name.toLocaleLowerCase().includes(wanted) || p.email.includes(wanted))
    : people;

  function changed(text: string) {
    setNotice({ kind: 'ok', text });
    setAttempt((n) => n + 1);
  }

  return (
    <Page>
      <PageHeader
        title={t('people.title')}
        description={t('people.intro')}
        onBack={() => navigate('/')}
      />

      {notice && (
        <Alert color={notice.kind === 'ok' ? 'green' : 'red'} variant="light" role="status">
          <Text>{notice.text}</Text>
        </Alert>
      )}

      <AddPerson
        onAdd={async (person) => {
          setNotice(null);
          await api.add(person);
          changed(t('people.added', { name: person.name }));
        }}
      />

      <Section title={t('people.listTitle')} description={t('people.privacy')} icon="👥">
        {load.kind === 'loading' && (
          <Stack gap="sm" role="status" aria-label={t('loading')}>
            <Skeleton h={88} />
            <Skeleton h={88} />
            <Skeleton h={88} />
          </Stack>
        )}
        {load.kind === 'error' && (
          <StateMessage
            icon="⚠️"
            title={t('people.loadFailed')}
            message={t('auth.errorMessage')}
            action={{
              label: t('auth.retry'),
              onClick: () => {
                setLoad({ kind: 'loading' });
                setAttempt((n) => n + 1);
              },
            }}
          />
        )}
        {load.kind === 'ready' && (
          <Stack gap="md">
            {people.length >= SEARCH_FROM && (
              <TextInput
                label={t('people.search')}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
            )}
            {shown.length === 0 && <Text c="dimmed">{t('people.noMatch')}</Text>}
            {shown.map((person) => (
              <PersonCard
                key={person.email}
                person={person}
                isMe={person.userId === user.id}
                onEdit={() => {
                  setNotice(null);
                  setEditing(person);
                }}
              />
            ))}
          </Stack>
        )}
      </Section>

      {editing && (
        <PersonEditor
          key={editing.email}
          person={editing}
          isMe={editing.userId === user.id}
          iAmOwner={iAmOwner}
          api={api}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            // My own name or developer switch may have changed: reload my profile too.
            if (editing.userId === user.id) refresh();
            setEditing(null);
            changed(t('people.saved', { name }));
          }}
          onRemoved={(name) => {
            setEditing(null);
            changed(t('people.removed', { name }));
          }}
        />
      )}
    </Page>
  );
}

function PersonCard({
  person,
  isMe,
  onEdit,
}: {
  person: Person;
  isMe: boolean;
  onEdit: () => void;
}) {
  const { t } = useTranslation('hub');
  return (
    <Card shadow="none" padding="md" bg="sand.0">
      <Group justify="space-between" gap="sm">
        <Group gap="md" wrap="nowrap" miw={0} style={{ flex: '1 1 14rem' }}>
          <Avatar
            name={person.name}
            seed={person.userId ?? person.email}
            emoji={person.avatarEmoji}
          />
          <Stack gap={4} miw={0}>
            <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
              <bdi>{person.name}</bdi>
            </Text>
            <Text c="dimmed" fz="sm" style={{ overflowWrap: 'anywhere' }}>
              <bdi dir="ltr">{person.email}</bdi>
            </Text>
            <Group gap={6}>
              {isMe && (
                <Badge tt="none" size="lg" variant="light">
                  {t('people.you')}
                </Badge>
              )}
              {person.level && (
                <Badge tt="none" size="lg" variant="light" color="sunset">
                  {t(person.level === 'owner' ? 'people.owner' : 'people.admin')}
                </Badge>
              )}
              {person.isDeveloper && (
                <Badge tt="none" size="lg" variant="light" color="green">
                  {t('people.developer')}
                </Badge>
              )}
              {!person.userId && (
                <Badge tt="none" size="lg" variant="light" color="sand">
                  {t('people.notYet')}
                </Badge>
              )}
            </Group>
          </Stack>
        </Group>
        <Button
          variant="light"
          onClick={onEdit}
          aria-label={t('people.editName', { name: person.name })}
        >
          {t('people.edit')}
        </Button>
      </Group>
    </Card>
  );
}

function AddPerson({
  onAdd,
}: {
  onAdd: (person: { email: string; name: string; isDeveloper: boolean }) => Promise<void>;
}) {
  const { t } = useTranslation('hub');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isDeveloper, setIsDeveloper] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'exists' | 'failed' | null>(null);

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const badName = cleanName.length === 0;
  const badEmail = !EMAIL.test(cleanEmail);

  function close() {
    setOpen(false);
    setName('');
    setEmail('');
    setIsDeveloper(false);
    setChecked(false);
    setProblem(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    setProblem(null);
    if (badName || badEmail) return;
    setBusy(true);
    try {
      await onAdd({ email: cleanEmail, name: cleanName, isDeveloper });
      close();
    } catch (error) {
      setProblem(error instanceof PeopleError && error.problem === 'exists' ? 'exists' : 'failed');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return <Button onClick={() => setOpen(true)}>{t('people.add')}</Button>;
  }

  return (
    <Section title={t('people.add')} description={t('people.addHint')} icon="➕">
      <form onSubmit={(e) => void submit(e)} noValidate>
        <Stack gap="md">
          <TextInput
            label={t('people.name')}
            description={t('people.nameHint')}
            autoComplete="off"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            error={checked && badName ? t('people.nameMissing') : undefined}
            required
          />
          <TextInput
            label={t('signIn.email')}
            description={t('people.emailHint')}
            type="email"
            inputMode="email"
            autoComplete="off"
            dir="ltr"
            value={email}
            onChange={(e) => {
              setEmail(e.currentTarget.value);
              setProblem(null);
            }}
            error={
              checked && badEmail
                ? t('signIn.badEmail')
                : problem === 'exists'
                  ? t('people.exists')
                  : undefined
            }
            required
          />
          <Switch
            label={t('people.developer')}
            description={t('people.developerHint')}
            checked={isDeveloper}
            onChange={(e) => setIsDeveloper(e.currentTarget.checked)}
          />
          {problem === 'failed' && (
            <Alert color="red" variant="light" role="alert">
              <Text>{t('profile.saveFailed')}</Text>
            </Alert>
          )}
          <Button type="submit" loading={busy}>
            {t('people.addConfirm')}
          </Button>
          <Button variant="subtle" onClick={close} disabled={busy}>
            {t('profile.cancel')}
          </Button>
        </Stack>
      </form>
    </Section>
  );
}
