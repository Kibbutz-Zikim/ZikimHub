import { useState } from 'react';
import { useAppT, type AppRecord } from '@zikim/sdk';
import { Button, Stack, Text } from '@zikim/ui';
import { EVENT_TYPES, type BoardEvent } from './data';
import { useBoardFormat } from './hooks';

/** Sends one event to a chat group, or copies it where the device has no share menu. */
export function ShareEvent({ record, day }: { record: AppRecord<BoardEvent>; day: string }) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  const { title, type, place, signup, cancelled, reasons } = record.data;
  const text = [
    `${EVENT_TYPES[type].emoji} *${title}*`,
    ...(cancelled.includes(day)
      ? [`❌ ${[t('events.cancelled'), reasons[day]].filter(Boolean).join(': ')}`]
      : []),
    `📅 ${format.longDate(day)}, ${format.times(record.data)}`,
    ...(place ? [`📍 ${place}`] : []),
    '',
    `${t(signup ? 'share.signup' : 'share.details')} ${location.origin}${location.pathname}`,
  ].join('\n');

  async function share() {
    setResult(null);
    if (navigator.share) {
      // Closing the menu without sending isn't a problem to report.
      return navigator.share({ text }).catch(() => {});
    }
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  }

  return (
    <Stack gap={result ? 'xs' : 0}>
      <Button variant="light" onClick={() => void share()}>
        {`💬 ${t('share.button')}`}
      </Button>
      <Text role="status">{result && t(`share.${result}`)}</Text>
    </Stack>
  );
}
