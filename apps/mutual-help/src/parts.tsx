import { useEffect, useRef, useState } from 'react';
import { useAppT, useFormat, useSettings } from '@zikim/sdk';
import { Alert, Box, Button, Modal, Stack, Text } from '@zikim/ui';
import type { Notice } from './index';
import { ICONS, isBuiltIn, type HelpRequest } from './data';
import { addDays, dayDate, type Topic } from './logic';
import type { Help } from './useHelp';

export function SaveFailed({ show }: { show: boolean }) {
  const { t } = useAppT();
  if (!show) return null;
  return (
    <Alert color="red" variant="light" role="alert">
      <Text>{t('saveFailed')}</Text>
    </Alert>
  );
}

/** A topic's icon and its name in the reader's language, or in the language it has. */
export function useTopicLook(topics: Topic[]) {
  const { t } = useAppT();
  const { locale } = useSettings();
  return (key: string) => {
    const topic = topics.find((x) => x.key === key);
    const names = topic?.names;
    const label = isBuiltIn(key)
      ? t(`kind.${key}`)
      : (names?.[locale] ?? names?.he ?? Object.values(names ?? {})[0] ?? t('kind.other'));
    return { icon: topic?.icon ?? ICONS.other, label };
  };
}

/** "Today, in the evening" */
export function useWhen(today: string) {
  const { t } = useAppT();
  const format = useFormat();
  return ({ date, part }: HelpRequest) => {
    const day =
      date === null
        ? t('when.flexible')
        : date === today
          ? t('when.today')
          : date === addDays(today, 1)
            ? t('when.tomorrow')
            : format.date(dayDate(date), { weekday: 'long', day: 'numeric', month: 'long' });
    return part === 'any' ? day : t('when.dayAndPart', { day, part: t(`part.${part}`) });
  };
}

/** True only after `active` has lasted 300 ms, so quick loads don't flash a skeleton. */
export function useDelay(active: boolean): boolean {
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

/** Brings itself into view when it appears. Give it a `key` that changes when it should again. */
export function ScrollHere() {
  const ref = useRef<HTMLDivElement>(null);
  // Optional call: the test browser has no scrollIntoView.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'center' });
  }, []);
  return <Box ref={ref} pos="absolute" />; // Out of the flow, so it adds no gap.
}

/** Asks for a new day for a request whose day has passed. Otherwise nobody would see it. */
export function NewDay({
  opened,
  help,
  onPick,
  onClose,
}: {
  opened: boolean;
  help: Help;
  onPick: (date: string | null) => void;
  onClose: () => void;
}) {
  const { t } = useAppT();
  const days = { today: help.today, tomorrow: addDays(help.today, 1), flexible: null };
  return (
    <Modal opened={opened} onClose={onClose} title={t('newDay.title')}>
      <Stack gap="sm">
        <Text>{t('newDay.message')}</Text>
        <SaveFailed show={help.failed} />
        {(['today', 'tomorrow', 'flexible'] as const).map((day) => (
          <Button key={day} variant="light" disabled={help.busy} onClick={() => onPick(days[day])}>
            {t(`when.${day}`)}
          </Button>
        ))}
      </Stack>
    </Modal>
  );
}

/** Says how the last action went. */
export function NoticeBar({ notice }: { notice: Notice | null }) {
  const { t } = useAppT();
  if (!notice) return null;
  return (
    <Alert
      variant="light"
      color={notice === 'tooLate' || notice === 'justTaken' ? 'sunset' : 'zikim'}
      role="status"
    >
      <ScrollHere key={notice} />
      <Text>{t(`notice.${notice}`)}</Text>
    </Alert>
  );
}
