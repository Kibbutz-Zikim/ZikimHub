import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Section, Stack, Text, TextInput } from '@zikim/ui';
import { useAuth } from '../auth/AuthProvider';
import { cleanPhone } from './cleanPhone';

/** Lets an adult add, change or remove their own optional phone number (ADR 0020). */
export function PhoneSection() {
  const { t } = useTranslation('hub');
  const { user, phone, client, refresh } = useAuth();
  const [value, setValue] = useState(phone ?? '');
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  if (!user || !client) return null;
  const me = user.id;
  const phones = client.schema('hub').from('contact_phones');

  async function finish(request: PromiseLike<{ error: unknown }>, saved: string, ok: string) {
    setBusy(true);
    setNotice(null);
    const { error } = await request;
    setBusy(false);
    if (error) {
      setNotice({ ok: false, text: t('profile.saveFailed') });
      return;
    }
    setValue(saved);
    setNotice({ ok: true, text: ok });
    refresh();
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const clean = cleanPhone(value);
    setBad(clean === null);
    if (clean === null) return setNotice(null);
    void finish(phones.upsert({ user_id: me, phone: clean }), clean, t('profile.phoneSaved'));
  }

  function remove() {
    setBad(false);
    void finish(phones.delete().eq('user_id', me), '', t('profile.phoneRemoved'));
  }

  return (
    <Section title={t('profile.phoneTitle')} description={t('profile.phoneHint')} icon="📞">
      <form onSubmit={save} noValidate>
        <Stack gap="md">
          <TextInput
            label={t('profile.phone')}
            description={t('profile.phoneExample')}
            type="tel"
            autoComplete="tel"
            dir="ltr"
            maxLength={25}
            value={value}
            onChange={(e) => {
              setValue(e.currentTarget.value);
              setBad(false);
            }}
            error={bad && t('profile.phoneBad')}
          />
          {notice && (
            <Alert color={notice.ok ? 'green' : 'red'} variant="light" role="status">
              <Text>{notice.text}</Text>
            </Alert>
          )}
          <Button type="submit" variant="light" disabled={busy}>
            {busy ? t('profile.saving') : t('profile.phoneSave')}
          </Button>
          {phone && (
            <Button variant="subtle" color="red" disabled={busy} onClick={remove}>
              {t('profile.phoneRemove')}
            </Button>
          )}
        </Stack>
      </form>
    </Section>
  );
}
