import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal, Stack, Switch, Text, TextInput } from '@zikim/ui';
import { cleanPhone } from '../../profile/cleanPhone';
import {
  ChargeFields,
  isBadNumber,
  SharedNumberQuestion,
  toDetails,
  type ChargeDraft,
} from './ChargeFields';
import { ManagedApps } from './ManagedApps';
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
  const [phone, setPhone] = useState(person.phone ?? '');
  const [isDeveloper, setIsDeveloper] = useState(person.isDeveloper);
  const [isAdmin, setIsAdmin] = useState(person.level !== null);
  const [charge, setCharge] = useState<ChargeDraft>({
    canBeCharged: person.canBeCharged,
    number: person.chargeNumber ?? '',
    seesChargeNumbers: person.seesChargeNumbers,
  });
  const [apps, setApps] = useState(person.appAdminOf);
  const [checked, setChecked] = useState(false);
  /** Who already has the new number, while we ask whether to share it. */
  const [holders, setHolders] = useState<string[] | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'refused' | 'failed' | null>(null);

  // The same rules as in the database, so people aren't offered what would be refused.
  const canSetAdmin = iAmOwner && !isMe && person.userId !== null && person.level !== 'owner';
  const canRemove = !isMe && person.level !== 'owner' && (person.level !== 'admin' || iAmOwner);
  const cleanName = name.trim();
  const newPhone = phone.trim() ? cleanPhone(phone) : null;
  const badPhone = phone.trim() !== '' && newPhone === null;

  /** `work` may return false to stop without finishing, for example to ask a question first. */
  async function run(work: () => Promise<void | false>, done: () => void) {
    setBusy(true);
    setProblem(null);
    try {
      if ((await work()) === false) setBusy(false);
      else done();
    } catch (error) {
      setProblem(
        error instanceof PeopleError && error.problem === 'refused' ? 'refused' : 'failed',
      );
      setBusy(false);
    }
  }

  function save(shareConfirmed: boolean) {
    setChecked(true);
    if (!cleanName || badPhone || isBadNumber(charge)) return;
    const details = toDetails(charge);
    void run(
      async () => {
        const number = details.chargeNumber;
        if (!shareConfirmed && details.canBeCharged && number && number !== person.chargeNumber) {
          const others = await api.whoHasNumber(number, person.email);
          if (others.length > 0) {
            setHolders(others);
            return false;
          }
        }
        await api.update(person.email, { name: cleanName, isDeveloper, ...details });
        if (person.userId && newPhone !== person.phone) {
          await api.setPhone(person.userId, newPhone);
        }
        if (person.userId) await api.setManagedApps(person.userId, person.appAdminOf, apps);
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
      ) : holders ? (
        <Stack gap="md">
          <SharedNumberQuestion
            number={charge.number.trim()}
            holders={holders}
            name={cleanName}
            busy={busy}
            onYes={() => save(true)}
            onNo={() => {
              setHolders(null);
              setProblem(null);
            }}
          />
          {failure}
        </Stack>
      ) : (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            save(false);
          }}
          noValidate
        >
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
            {!person.userId ? (
              <Text c="dimmed" fz="sm">
                {t('people.phoneLater')}
              </Text>
            ) : (
              !person.isChild && (
                <TextInput
                  label={t('people.phone')}
                  description={t('people.phoneHint')}
                  type="tel"
                  autoComplete="off"
                  dir="ltr"
                  maxLength={25}
                  value={phone}
                  onChange={(e) => setPhone(e.currentTarget.value)}
                  error={checked && badPhone ? t('profile.phoneBad') : undefined}
                />
              )
            )}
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
            <ChargeFields
              draft={charge}
              onChange={setCharge}
              showErrors={checked}
              isAdmin={isAdmin}
            />
            {person.userId ? (
              <ManagedApps slugs={apps} onChange={setApps} />
            ) : (
              <Text c="dimmed" fz="sm">
                {t('people.appsLater')}
              </Text>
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
