import { useState, type ReactNode } from 'react';
import { useAppT } from '@zikim/sdk';
import { Alert, Button, Group, Modal, Stack, Text } from '@zikim/ui';
import type { Refusal } from '../actions';
import { RefusalAlert, REVEAL, When } from '../parts';
import type { Affected, SettingsOutcome } from '../settings';

type Work = (accepted?: string[]) => Promise<SettingsOutcome>;

/**
 * Saving a setting: a busy button, what went wrong, "Saved", and a question first when upcoming
 * bookings no longer fit. Put `messages` right above the button.
 */
export function useSave(onSaved: () => void): {
  busy: boolean;
  save: (work: Work) => Promise<void>;
  /** Call it when something is edited, so "Saved" doesn't stay beside unsaved changes. */
  clear: () => void;
  messages: ReactNode;
} {
  const { t } = useAppT();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [asking, setAsking] = useState<{ work: Work; affected: Affected } | null>(null);

  async function save(work: Work, accepted?: string[]) {
    setBusy(true);
    setSaved(false);
    setRefusal(null);
    const result = await work(accepted);
    setBusy(false);
    if (!result.ok && result.reason === 'affects') {
      setAsking({ work, affected: result });
      return;
    }
    setAsking(null);
    if (result.ok) {
      setSaved(true);
      onSaved();
    } else {
      setRefusal(result);
    }
  }

  return {
    busy,
    save: (work) => save(work),
    clear: () => setSaved(false),
    messages: (
      <>
        <RefusalAlert refusal={refusal} />
        {saved && (
          <Alert {...REVEAL} variant="light" role="status" icon={<span aria-hidden>✅</span>}>
            <Text>{t('settings.saved')}</Text>
          </Alert>
        )}
        <Modal
          opened={asking !== null}
          onClose={() => setAsking(null)}
          title={t('settings.affected.title')}
        >
          {asking && (
            <Stack gap="lg">
              <Text>{t('settings.affected.message')}</Text>
              {!asking.affected.complete && <Text>{t('settings.affected.partial')}</Text>}
              <Stack gap="md" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
                {asking.affected.bookings.map((booking) => (
                  <li key={booking.id}>
                    <Text fw={600}>
                      <bdi>{booking.ownerName ?? t('field.formerMember')}</bdi>
                    </Text>
                    <When {...booking.data} />
                    <Text c="dimmed" fz="sm">
                      {t(`status.${booking.data.status}`)}
                    </Text>
                  </li>
                ))}
              </Stack>
              <Group gap="sm">
                <Button
                  loading={busy}
                  onClick={() =>
                    void save(
                      asking.work,
                      asking.affected.bookings.map((b) => b.id),
                    )
                  }
                >
                  {t('settings.affected.save')}
                </Button>
                <Button variant="default" disabled={busy} onClick={() => setAsking(null)}>
                  {t('manage.back')}
                </Button>
              </Group>
            </Stack>
          )}
        </Modal>
      </>
    ),
  };
}
