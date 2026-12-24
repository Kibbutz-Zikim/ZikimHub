import { useState } from 'react';
import { useAppT } from '@zikim/sdk';
import { Button, SimpleGrid, Stack, Text } from '@zikim/ui';
import { useSaving, type BoardData } from './hooks';
import { Problem } from './parts';
import { openCalendarFile, type CalendarEntry } from './shared-candidate/calendarFile';
import { googleCalendarLink } from './shared-candidate/googleCalendar';

/** Android phones mostly come with Google Calendar; the others open a calendar file more easily. */
const googleFirst = () => /android/i.test(navigator.userAgent);

/**
 * One event in someone's own calendar. A link can hold only one entry, and can't skip a cancelled week, so
 * for the rest there is only the file.
 */
export function AddToCalendar({ entries }: { entries: CalendarEntry[] }) {
  const { t } = useAppT();
  const [opened, setOpened] = useState(false);
  const [first] = entries;
  if (!first) return null;
  const linkable = entries.length === 1 && !first.weekly?.except.some((day) => day >= first.day);

  const google = linkable && (
    <Button
      key="google"
      component="a"
      href={googleCalendarLink(first)}
      target="_blank"
      rel="noopener noreferrer"
      variant="light"
      // The kit centres the text of a button, but not that of a link that looks like one.
      display="inline-flex"
      style={{ alignItems: 'center', justifyContent: 'center' }}
    >
      {`📅 ${t('calendarFile.google')}`}
    </Button>
  );
  const file = (
    <Button
      key="file"
      variant="light"
      onClick={() => {
        openCalendarFile(entries);
        setOpened(true);
      }}
    >
      {`📲 ${t(linkable ? 'calendarFile.other' : 'calendarFile.button')}`}
    </Button>
  );
  return (
    <Stack gap="xs">
      <Text fw={600}>{t('calendarFile.offer')}</Text>
      <SimpleGrid cols={{ base: 1, xs: linkable ? 2 : 1 }}>
        {googleFirst() ? [google, file] : [file, google]}
      </SimpleGrid>
      <Text role="status" fz="sm">
        {opened && t('calendarFile.opened')}
      </Text>
    </Stack>
  );
}

/** Everything someone gets updates about that isn't in their own calendar yet, in one press. */
export function FillCalendar({ data: { missing, inFile, fillCalendar } }: { data: BoardData }) {
  const { t } = useAppT();
  const { busy, failed, run } = useSaving();
  return (
    <Stack gap={4}>
      {missing.length > 0 && (
        <>
          <Button loading={busy} onClick={() => void run(fillCalendar)}>
            {`📲 ${t('forYou.toCalendar', { number: missing.length })}`}
          </Button>
          <Text c="dimmed" fz="sm">
            {t('forYou.calendarHelp')}
          </Text>
        </>
      )}
      <Text role="status">{inFile > 0 && t('calendarFile.count', { number: inFile })}</Text>
      {failed && <Problem>{t('saveFailed')}</Problem>}
    </Stack>
  );
}
