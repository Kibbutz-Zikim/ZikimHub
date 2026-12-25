import { useState } from 'react';
import { useAppT, useCollection, useRecords } from '@zikim/sdk';
import { Button, Group, IconBubble, Modal, Stack, Text, Title } from '@zikim/ui';
import { PRIVATE, TUTORIAL, type TutorialPart, type TutorialSeen } from './data';
import { partsNotSeen } from './logic';

const STEPS = {
  resident: [
    { name: 'report', icon: '✏️' },
    { name: 'details', icon: '📍' },
    { name: 'follow', icon: '🔔' },
  ],
  manager: [
    { name: 'find', icon: '📋' },
    { name: 'open', icon: '🔎' },
    { name: 'handle', icon: '✅' },
  ],
} as const;

/**
 * Explains the app the first time a person opens it, and again whenever they ask. Someone who
 * becomes a manager later is shown only the managers' part.
 */
export function Tutorial({ isManager }: { isManager: boolean }) {
  const { t } = useAppT();
  const saved = useCollection<TutorialSeen>(TUTORIAL);
  const { status, records } = useRecords<TutorialSeen>(TUTORIAL, { mine: true });
  const [closed, setClosed] = useState(false);
  const [asked, setAsked] = useState(false);
  const [step, setStep] = useState(0);

  const all: TutorialPart[] = isManager ? ['resident', 'manager'] : ['resident'];
  // While it's unknown what they have seen, or if that can't be loaded, don't get in the way.
  const firstTime =
    status === 'ready' && !closed
      ? partsNotSeen(
          all,
          records.map((r) => r.data),
        )
      : [];
  const steps = (asked ? all : firstTime).flatMap((part) =>
    STEPS[part].map(({ name, icon }) => ({ key: `tutorial.${part}.${name}`, icon })),
  );
  const current = steps[step];
  const isLast = step === steps.length - 1;

  function close() {
    setClosed(true);
    setAsked(false);
    setStep(0);
    if (firstTime.length === 0) return;
    const mine = records[0];
    const work = mine ? saved.update(mine.id, { parts: all }) : saved.add({ parts: all }, PRIVATE);
    // Not worth an error message: the tutorial is simply shown once more next time.
    work.catch(() => {});
  }

  return (
    <>
      <Group mt="xs">
        <Button
          variant="white"
          leftSection={<span aria-hidden>💡</span>}
          onClick={() => setAsked(true)}
        >
          {t('tutorial.button')}
        </Button>
      </Group>
      <Modal
        opened={current !== undefined}
        onClose={close}
        title={t('tutorial.title')}
        closeButtonProps={{ children: t('tutorial.skip') }}
      >
        {current && (
          <Stack gap="lg">
            <Stack gap="sm" align="center" ta="center" aria-live="polite">
              <IconBubble size="xl" color="sea">
                {current.icon}
              </IconBubble>
              <Text c="dimmed" fz="sm">
                {t('tutorial.step', { step: step + 1, total: steps.length })}
              </Text>
              <Title order={3}>{t(`${current.key}.title`)}</Title>
              <Text>{t(`${current.key}.text`)}</Text>
            </Stack>
            <Group gap="sm" justify="center">
              {step > 0 && (
                <Button variant="default" onClick={() => setStep(step - 1)}>
                  {t('tutorial.back')}
                </Button>
              )}
              <Button data-autofocus onClick={() => (isLast ? close() : setStep(step + 1))}>
                {t(isLast ? 'tutorial.done' : 'tutorial.next')}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
