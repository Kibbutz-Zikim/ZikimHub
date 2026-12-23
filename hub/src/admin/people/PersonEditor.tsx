import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal, Stack, Switch, Text, TextInput } from '@zikim/ui';
import { PeopleError, type PeopleApi, type Person } from './peopleApi';

interface PersonEditorProps {
  person: Person;
  isMe: boolean;
  iAmOwner: boolean;
  api: PeopleApi;
  onClose: () => void;
  onSaved: (name: string) => void;
  onRemoved: (name: string) => void;
}

/** Changes one person's name and roles, or removes them after a second confirmation. */
export function PersonEditor({
  person,
  isMe,
  iAmOwner,
  api,
  onClose,
  onSaved,
  onRemoved,
}: PersonEditorProps) {
  const { t } = useTranslation('hub');
  const [name, setName] = useState(person.name);
  const [isDeveloper, setIsDeveloper] = useState(person.isDeveloper);
  const [isAdmin, setIsAdmin] = useState(person.level !== null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'refused' | 'failed' | null>(null);

  // The same rules as in the database, so people aren't offered what would be refused.
  const canSetAdmin = iAmOwner && !isMe && person.userId !== null && person.level !== 'owner';
  const canRemove = !isMe && person.level !== 'owner' && (person.level !== 'admin' || iAmOwner);
  const cleanName = name.trim();

  async function run(work: () => Promise<void>, done: () => void) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      done();
    } catch (error) {
      setProblem(
        error instanceof PeopleError && error.problem === 'refused' ? 'refused' : 'failed',
      );
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!cleanName) return;
    void run(
      async () => {
        await api.update(person.email, { name: cleanName, isDeveloper });
        if (canSetAdmin && person.userId && isAdmin !== (person.level !== null)) {
          await api.setAdmin(person.userId, isAdmin);
        }
      },
      () => onSaved(cleanName),
    );
  }

  const failure = problem && (
    <Alert color="red" variant="light" role="alert">
      <Text>{t(problem === 'refused' ? 'people.refused' : 'profile.saveFailed')}</Text>
    </Alert>
  );

  return (
    <Modal
      opened
      onClose={onClose}
      title={
        removing
          ? t('people.removeTitle', { name: person.name })
          : t('people.editName', { name: person.name })
      }
      closeButtonProps={{ 'aria-label': t('profile.cancel') }}
    >
      {removing ? (
        <Stack gap="md">
          <Text>{t(person.userId ? 'people.removeText' : 'people.removeTextNotYet')}</Text>
          {failure}
          <Button
            color="red"
            loading={busy}
            onClick={() =>
              void run(
                () => api.remove(person),
                () => onRemoved(person.name),
              )
            }
          >
            {t('people.removeConfirm')}
          </Button>
          <Button variant="default" onClick={() => setRemoving(false)} disabled={busy}>
            {t('profile.cancel')}
          </Button>
        </Stack>
      ) : (
        <form onSubmit={save} noValidate>
          <Stack gap="lg">
            <Text c="dimmed" fz="sm" style={{ overflowWrap: 'anywhere' }}>
              <bdi dir="ltr">{person.email}</bdi>
            </Text>
            <TextInput
              label={t('people.name')}
              description={t('people.nameHint')}
              autoComplete="off"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              error={cleanName ? undefined : t('people.nameMissing')}
              required
            />
            <Switch
              label={t('people.developer')}
              description={t('people.developerHint')}
              checked={isDeveloper}
              onChange={(e) => setIsDeveloper(e.currentTarget.checked)}
            />
            {canSetAdmin && (
              <Switch
                label={t('people.admin')}
                description={t('people.adminHint')}
                checked={isAdmin}
                onChange={(e) => setIsAdmin(e.currentTarget.checked)}
              />
            )}
            {iAmOwner && !person.userId && (
              <Text c="dimmed" fz="sm">
                {t('people.adminLater')}
              </Text>
            )}
            {failure}
            <Button type="submit" loading={busy}>
              {t('people.save')}
            </Button>
            <Button variant="default" onClick={onClose} disabled={busy}>
              {t('profile.cancel')}
            </Button>
            {canRemove && (
              <Button
                variant="subtle"
                color="red"
                onClick={() => setRemoving(true)}
                disabled={busy}
              >
                {t('people.remove')}
              </Button>
            )}
          </Stack>
        </form>
      )}
    </Modal>
  );
}
