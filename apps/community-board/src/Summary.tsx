import { useState } from 'react';
import { useAppT, type AppRecord } from '@zikim/sdk';
import { Button, Modal, Stack, Text, Textarea } from '@zikim/ui';
import type { BoardEvent, Notice, Place } from './data';
import { textField } from './forms';
import { useBoardFormat, usePlaceName } from './hooks';
import { buildSummary } from './summaryText';
import type { Moment } from './time';

/** A button that turns the week into text to paste into a chat group. */
export function Summary({
  places,
  events,
  notices,
  now,
}: {
  places: AppRecord<Place>[];
  events: AppRecord<BoardEvent>[];
  notices: AppRecord<Notice>[];
  now: Moment;
}) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const placeName = usePlaceName();
  const [text, setText] = useState<string | null>(null);
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  function open() {
    setResult(null);
    setText(
      buildSummary(
        {
          heading: t('summary.heading'),
          important: t('notices.important'),
          events: t('events.title'),
          hours: t('summary.hours'),
          notices: t('notices.title'),
          nothing: t('summary.nothing'),
          cancelled: t('events.cancelled'),
          closed: t('places.closed'),
          // Never "today": the text may be read tomorrow.
          dayName: format.longDate,
          time: format.time,
          placeName,
        },
        places,
        events,
        notices,
        now,
      ),
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text ?? '');
      setResult('copied');
    } catch {
      setResult('failed');
    }
  }

  return (
    <>
      <Button variant="light" onClick={open}>
        {t('summary.button')}
      </Button>
      <Modal opened={text !== null} onClose={() => setText(null)} title={t('summary.title')}>
        <Stack gap="md">
          <Textarea
            label={t('summary.label')}
            description={t('summary.help')}
            rows={10}
            {...textField(text ?? '')}
            onChange={(e) => setText(e.currentTarget.value)}
          />
          <Button onClick={() => void copy()}>{t('summary.copy')}</Button>
          <Text role="status">{result && t(`summary.${result}`)}</Text>
        </Stack>
      </Modal>
    </>
  );
}
