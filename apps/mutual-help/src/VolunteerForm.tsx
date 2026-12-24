import { useState } from 'react';
import { useAppT, useFormat, useSettings } from '@zikim/sdk';
import {
  Alert,
  Button,
  OptionCard,
  Page,
  PageHeader,
  Section,
  SimpleGrid,
  Skeleton,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import type { Notice } from './index';
import { DAYS, PARTS, PART_ICONS, type Volunteer } from './data';
import { SaveFailed, ScrollHere, useDelay, useTopicLook } from './parts';
import type { Help } from './useHelp';

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

/** What a volunteer can help with, and when they are free. */
export function VolunteerForm({ help, onDone }: { help: Help; onDone: (n?: Notice) => void }) {
  const { t } = useAppT();
  const format = useFormat();
  const { textSize } = useSettings();
  // Until something is changed here, show what is saved.
  const [changed, setChoice] = useState<Volunteer | null>(null);
  const choice = changed ?? help.volunteer ?? { kinds: [], days: [...DAYS], parts: [...PARTS] };
  const showSkeleton = useDelay(!help.profileLoaded);
  const [incomplete, setIncomplete] = useState(false);
  const look = useTopicLook(help.topics);
  const topics = help.topics.filter((x) => !x.hidden);
  const cols = textSize === 'xlarge' ? 1 : 2;

  async function save() {
    const missing =
      !topics.some((x) => choice.kinds.includes(x.key)) ||
      !choice.days.length ||
      !choice.parts.length;
    setIncomplete(missing);
    if (!missing && (await help.saveVolunteer(choice))) onDone('volunteerSaved');
  }

  const header = (
    <>
      <ScrollHere />
      <PageHeader
        title={t('volunteer.title')}
        description={t('volunteer.subtitle')}
        onBack={() => onDone()}
        backLabel={t('back')}
      />
    </>
  );

  // An empty form here could replace choices that just haven't loaded yet.
  if (!help.profileLoaded) {
    return (
      <Page>
        {header}
        {help.status === 'error' ? (
          <StateMessage
            icon="⚠️"
            title={t('volunteer.loadError')}
            message={t('loadError.message')}
            action={{ label: t('loadError.retry'), onClick: help.reload }}
          />
        ) : (
          showSkeleton && (
            <Stack gap="sm">
              <Skeleton h={120} />
              <Skeleton h={120} />
            </Stack>
          )
        )}
      </Page>
    );
  }

  return (
    <Page>
      {header}
      <Section title={t('volunteer.kinds')}>
        <SimpleGrid cols={cols} spacing="sm">
          {topics.map(({ key: k, icon }) => (
            <OptionCard
              key={k}
              selected={choice.kinds.includes(k)}
              onClick={() => setChoice({ ...choice, kinds: toggle(choice.kinds, k) })}
            >
              {icon} <bdi>{look(k).label}</bdi>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      <Section title={t('volunteer.days')}>
        <SimpleGrid cols={cols} spacing="sm">
          {DAYS.map((d) => (
            <OptionCard
              key={d}
              selected={choice.days.includes(d)}
              onClick={() => setChoice({ ...choice, days: toggle(choice.days, d) })}
            >
              {/* 1 February 2026 was a Sunday. */}
              {format.date(new Date(2026, 1, 1 + d), { weekday: 'long' })}
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      <Section title={t('volunteer.parts')}>
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
          {PARTS.map((p) => (
            <OptionCard
              key={p}
              selected={choice.parts.includes(p)}
              onClick={() => setChoice({ ...choice, parts: toggle(choice.parts, p) })}
            >
              {PART_ICONS[p]} {t(`part.${p}`)}
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      <Text c="dimmed">{t('volunteer.private')}</Text>
      {incomplete && (
        <Alert color="red" variant="light" role="alert">
          <Text>{t('volunteer.incomplete')}</Text>
        </Alert>
      )}
      <SaveFailed show={help.failed} />
      <Button fullWidth loading={help.busy} onClick={() => void save()}>
        {t('volunteer.save')}
      </Button>
      {help.volunteer && (
        <Button
          variant="subtle"
          color="red"
          fullWidth
          disabled={help.busy}
          onClick={() => void help.stopVolunteering().then((ok) => ok && onDone())}
        >
          {t('volunteer.stop')}
        </Button>
      )}
    </Page>
  );
}
