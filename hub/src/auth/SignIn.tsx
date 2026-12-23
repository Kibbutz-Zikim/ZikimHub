import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthApiError } from '@supabase/supabase-js';
import { Alert, Button, Hero, Page, Section, Stack, Text, TextInput } from '@zikim/ui';
import { HUB_ENV } from '../env';
import { useAuth } from './AuthProvider';
import { TestAccountSignIn } from './TestAccountSignIn';
import { InstallBanner } from '../install/InstallBanner';

type Step = 'email' | 'code';
type Problem = 'badEmail' | 'badCode' | 'tooMany' | 'offline' | null;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Maps a sign-in failure to a message that never reveals whether an email is registered. */
function problemFor(error: unknown): Problem {
  if (error instanceof AuthApiError && error.status === 429) return 'tooMany';
  if (
    error instanceof TypeError ||
    (error instanceof Error && /fetch|network/i.test(error.message))
  )
    return 'offline';
  return null;
}

/**
 * Email-code sign-in (ADR 0005). Only allowlisted emails can sign in: for any other address the
 * database refuses to create the account, no email is sent, and we show the same neutral message,
 * so the screen doesn't reveal who is a member.
 */
export function SignIn() {
  const { t } = useTranslation('hub');
  const { client } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  /** False when they came to the code step with a code they already had. */
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);

  async function sendCode(event?: FormEvent) {
    event?.preventDefault();
    const address = email.trim();
    if (!EMAIL.test(address)) {
      setProblem('badEmail');
      return;
    }
    if (!client) return;
    setBusy(true);
    setProblem(null);
    const { error } = await client.auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    // Any other error (including "not on the allowlist") looks like success on purpose.
    const reason = error ? problemFor(error) : null;
    if (reason) {
      setProblem(reason);
      return;
    }
    setCode('');
    setAsked(true);
    setStep('code');
  }

  /** For a code that arrived earlier (the page was reloaded) or came from the community team. */
  function enterExistingCode() {
    if (!EMAIL.test(email.trim())) {
      setProblem('badEmail');
      return;
    }
    setProblem(null);
    setCode('');
    setAsked(false);
    setStep('code');
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    const token = code.replace(/\s/g, '');
    if (!client || !/^\d{6,10}$/.test(token)) {
      setProblem('badCode');
      return;
    }
    setBusy(true);
    setProblem(null);
    const { error } = await client.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    setBusy(false);
    if (error) setProblem(problemFor(error) ?? 'badCode');
    // On success the auth provider sees the new session and the hub opens.
  }

  return (
    <Page>
      <Hero title={t('signIn.title')} subtitle={t('signIn.intro')} />

      <InstallBanner />

      <Section
        title={step === 'email' ? t('signIn.emailTitle') : t('signIn.codeTitle')}
        icon={step === 'email' ? '✉️' : '🔑'}
      >
        {step === 'email' ? (
          <form onSubmit={sendCode} noValidate>
            <Stack gap="md">
              <TextInput
                label={t('signIn.email')}
                description={t('signIn.emailHint')}
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.currentTarget.value)}
                error={problem === 'badEmail' ? t('signIn.badEmail') : undefined}
                required
              />
              <Button type="submit" loading={busy} fullWidth>
                {t('signIn.sendCode')}
              </Button>
              <Button variant="subtle" onClick={enterExistingCode} disabled={busy}>
                {t('signIn.haveCode')}
              </Button>
            </Stack>
          </form>
        ) : (
          <form onSubmit={verify} noValidate>
            <Stack gap="md">
              {asked && (
                <Alert color="zikim" variant="light" role="status">
                  <Text>{t('signIn.sent', { email: `\u2068${email.trim()}\u2069` })}</Text>
                </Alert>
              )}
              <TextInput
                label={asked ? t('signIn.code') : t('signIn.codePlain')}
                description={asked ? t('signIn.codeHint') : undefined}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.currentTarget.value)}
                error={problem === 'badCode' ? t('signIn.badCode') : undefined}
                required
              />
              <Button type="submit" loading={busy} fullWidth>
                {t('signIn.verify')}
              </Button>
              <Button variant="subtle" onClick={() => void sendCode()} disabled={busy}>
                {t('signIn.resend')}
              </Button>
              <Button
                variant="subtle"
                onClick={() => {
                  setStep('email');
                  setProblem(null);
                }}
                disabled={busy}
              >
                {t('signIn.otherEmail')}
              </Button>
            </Stack>
          </form>
        )}

        {(problem === 'tooMany' || problem === 'offline') && (
          <Alert color="red" variant="light" mt="md" role="alert">
            <Text>{t(`signIn.${problem}`)}</Text>
          </Alert>
        )}
      </Section>

      {HUB_ENV === 'dev' && <TestAccountSignIn />}

      <Text c="dimmed" ta="center">
        {t('signIn.remembered')}
      </Text>
      <Text c="dimmed" ta="center">
        {t('signIn.help')}
      </Text>
    </Page>
  );
}
