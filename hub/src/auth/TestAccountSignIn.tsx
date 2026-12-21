import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, PasswordInput, Section, Stack, Text, TextInput } from '@zikim/ui';
import { useAuth } from './AuthProvider';

/**
 * Password sign-in for the fake test accounts, shown only in the dev environment (ADR 0005).
 * Real residents never have a password, so this can't be used to get into their accounts.
 */
export function TestAccountSignIn() {
  const { t } = useTranslation('hub');
  const { client } = useAuth();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('tester1@example.test');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!client) return;
    setBusy(true);
    setFailed(false);
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setFailed(true);
  }

  if (!open) {
    return (
      <Button variant="subtle" onClick={() => setOpen(true)}>
        {t('signIn.test.open')}
      </Button>
    );
  }

  return (
    <Section title={t('signIn.test.title')} description={t('signIn.test.hint')} icon="🧪">
      <form onSubmit={signIn} noValidate>
        <Stack gap="md">
          <TextInput
            label={t('signIn.email')}
            type="email"
            autoComplete="username"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <PasswordInput
            label={t('signIn.test.password')}
            autoComplete="current-password"
            visibilityToggleButtonProps={{ 'aria-label': t('signIn.test.show') }}
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          {failed && (
            <Alert color="red" variant="light" role="alert">
              <Text>{t('signIn.test.failed')}</Text>
            </Alert>
          )}
          <Button type="submit" variant="light" loading={busy} fullWidth>
            {t('signIn.verify')}
          </Button>
        </Stack>
      </form>
    </Section>
  );
}
