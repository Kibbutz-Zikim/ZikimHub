import { useCallback, useEffect, useState } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import {
  Alert,
  Button,
  Group,
  IconBubble,
  OptionCard,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import { Demo } from '../parts';
import { loadShapes, type Scenario, type Shape } from '../data';

const SCENARIOS: { id: Scenario; icon: string }[] = [
  { id: 'content', icon: '🟢' },
  { id: 'empty', icon: '🫙' },
  { id: 'error', icon: '🌧️' },
  { id: 'slow', icon: '🐢' },
];

type Status = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; shapes: Shape[] };

const STATES_CODE = `// src/data.ts: one module, async functions, so a real backend changes one file
export async function loadShapes(): Promise<Shape[]> { … }

const [status, setStatus] = useState<Status>({ kind: 'loading' });
const [attempt, setAttempt] = useState(0);
useEffect(() => {
  // ignore answers that arrive after leaving the screen
  let alive = true;
  loadShapes().then(
    (shapes) => alive && setStatus({ kind: 'ready', shapes }),
    () => alive && setStatus({ kind: 'error' }),
  );
  return () => { alive = false; };
}, [attempt]);
// Set "loading" in the event, not in the effect (lint: react-hooks/set-state-in-effect)
const reload = () => { setStatus({ kind: 'loading' }); setAttempt((n) => n + 1); };

// after ~300 ms
if (status.kind === 'loading') return <Skeleton height="4rem" />;
if (status.kind === 'error')
  return <StateMessage icon="🌧️" title={t('error.title')} message={t('error.message')}
           action={{ label: t('tryAgain'), onClick: reload }} />;
if (status.shapes.length === 0)
  return <StateMessage icon="🫙" title={t('empty.title')} message={t('empty.message')} />;
return <List … />;`;

const ACTION_CODE = `const [busy, setBusy] = useState(false);
<Button loading={busy} onClick={shuffle}>{t('shuffle')}</Button>
{doneAt && <Alert color="green">{t('shuffledAt', { time: format.time(doneAt) })}</Alert>}`;

/** Show the loading skeleton only if loading takes longer than this (avoids a flicker). */
const LOADER_DELAY_MS = 300;

export function StatesSection() {
  const { t } = useAppT();
  const [scenario, setScenario] = useState<Scenario>('content');
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [attempt, setAttempt] = useState(0);

  /** Start a new load. Loading state is set here, in the event, not inside the effect. */
  const load = useCallback((next: Scenario) => {
    setStatus({ kind: 'loading' });
    setShowSkeleton(false);
    setScenario(next);
    setAttempt((n) => n + 1);
  }, []);
  const reload = useCallback(() => load(scenario), [load, scenario]);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => alive && setShowSkeleton(true), LOADER_DELAY_MS);
    loadShapes(scenario).then(
      (shapes) => alive && setStatus({ kind: 'ready', shapes }),
      () => alive && setStatus({ kind: 'error' }),
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [scenario, attempt]);

  return (
    <Stack gap="xl">
      <Demo
        icon="⏳"
        title={t('states.list.title')}
        description={t('states.list.description')}
        code={STATES_CODE}
      >
        <Stack gap="sm">
          <Text fw={600} id="sdk-tour-scenario">
            {t('states.list.choose')}
          </Text>
          <SimpleGrid
            cols={{ base: 2, sm: 4 }}
            spacing="sm"
            role="group"
            aria-labelledby="sdk-tour-scenario"
          >
            {SCENARIOS.map((s) => (
              <OptionCard key={s.id} selected={scenario === s.id} onClick={() => load(s.id)}>
                <Stack gap={4} align="center">
                  <Text fz="xl" aria-hidden>
                    {s.icon}
                  </Text>
                  <Text fw={600} ta="center">
                    {t(`states.scenarios.${s.id}`)}
                  </Text>
                </Stack>
              </OptionCard>
            ))}
          </SimpleGrid>
          <Group>
            <Button variant="default" onClick={reload} loading={status.kind === 'loading'}>
              {t('states.list.reload')}
            </Button>
          </Group>
        </Stack>
        <Paper
          p="md"
          bg="sand.0"
          shadow="none"
          mih="14rem"
          aria-live="polite"
          aria-busy={status.kind === 'loading'}
        >
          <Result
            status={status}
            showSkeleton={showSkeleton}
            onRetry={reload}
            onFill={() => load('content')}
          />
        </Paper>
      </Demo>
      <ActionFeedback />
    </Stack>
  );
}

function Result({
  status,
  showSkeleton,
  onRetry,
  onFill,
}: {
  status: Status;
  showSkeleton: boolean;
  onRetry: () => void;
  onFill: () => void;
}) {
  const { t } = useAppT();
  if (status.kind === 'loading') {
    if (!showSkeleton) return null;
    return (
      <Stack gap="md" aria-label={t('states.list.loading')}>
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
  if (status.kind === 'error') {
    return (
      <StateMessage
        icon="🌧️"
        title={t('states.error.title')}
        message={t('states.error.message')}
        action={{ label: t('states.error.retry'), onClick: onRetry }}
      />
    );
  }
  if (status.shapes.length === 0) {
    return (
      <StateMessage
        icon="🫙"
        title={t('states.empty.title')}
        message={t('states.empty.message')}
        action={{ label: t('states.empty.action'), onClick: onFill }}
      />
    );
  }
  return (
    <Stack gap="md" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
      {status.shapes.map((shape) => (
        <Group key={shape.id} component="li" gap="md" wrap="nowrap">
          <IconBubble size="md" color="sea">
            {shape.emoji}
          </IconBubble>
          <Stack gap={0}>
            <Text fw={600}>{t(`states.shapes.${shape.nameKey}`)}</Text>
            <Text c="dimmed" fz="sm">
              {t('states.sides', { count: shape.sides })}
            </Text>
          </Stack>
        </Group>
      ))}
    </Stack>
  );
}

function ActionFeedback() {
  const { t } = useAppT();
  const format = useFormat();
  const [busy, setBusy] = useState(false);
  const [doneAt, setDoneAt] = useState<Date | null>(null);

  function shuffle() {
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      setDoneAt(new Date());
    }, 1200);
  }

  return (
    <Demo
      icon="✨"
      title={t('states.action.title')}
      description={t('states.action.description')}
      code={ACTION_CODE}
    >
      <Group>
        <Button variant="light" loading={busy} onClick={shuffle}>
          {t('states.action.shuffle')}
        </Button>
      </Group>
      <div aria-live="polite">
        {doneAt && (
          <Alert color="green" title={`✅ ${t('states.action.doneTitle')}`}>
            {t('states.action.doneText', { time: format.time(doneAt, { timeStyle: 'medium' }) })}
          </Alert>
        )}
      </div>
    </Demo>
  );
}
