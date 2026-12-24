import { useAppT, useCollection, useSettings, type AppRecord } from '@zikim/sdk';
import { Button, Section, Text } from '@zikim/ui';
import {
  EVENTS,
  NOTICES,
  PLACES,
  SIGNUPS,
  type BoardEvent,
  type Notice,
  type Place,
  type Signup,
} from './data';
import { buildExamples } from './examples';
import { useSaving } from './hooks';
import { Problem } from './parts';
import type { Moment } from './time';

/** Only until the app is approved for residents: fills the board with examples, or clears them. */
export function Trial({
  places,
  events,
  notices,
  signups,
  now,
  onChanged,
}: {
  places: AppRecord<Place>[];
  events: AppRecord<BoardEvent>[];
  notices: AppRecord<Notice>[];
  /** This person's own. */
  signups: AppRecord<Signup>[];
  now: Moment;
  onChanged: () => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const { busy, failed, run } = useSaving();
  const saved = {
    places: useCollection<Place>(PLACES),
    events: useCollection<BoardEvent>(EVENTS),
    notices: useCollection<Notice>(NOTICES),
    signups: useCollection<Signup>(SIGNUPS),
  };
  const examples = <T extends Place | BoardEvent | Notice | Signup>(records: AppRecord<T>[]) =>
    records.filter((r) => r.data.example).map((r) => r.id);
  const mine = {
    places: examples(places),
    events: examples(events),
    notices: examples(notices),
    signups: examples(signups),
  };
  const hasExamples = [mine.places, mine.events, mine.notices].some((ids) => ids.length > 0);

  async function fill() {
    const made = buildExamples(t, now.day, locale);
    // One at a time for places, which are shown in the order they were added.
    for (const place of made.places) await saved.places.add(place);
    await Promise.all([
      ...made.events.map((event) => saved.events.add(event)),
      ...made.notices.map((notice) => saved.notices.add(notice)),
    ]);
  }
  const clear = () =>
    Promise.all([
      ...mine.places.map((id) => saved.places.remove(id)),
      ...mine.events.map((id) => saved.events.remove(id)),
      ...mine.notices.map((id) => saved.notices.remove(id)),
      ...mine.signups.map((id) => saved.signups.remove(id)),
    ]);

  return (
    <Section title={t('trial.title')} icon="🧪">
      <Text>{t('trial.message')}</Text>
      {/* Reload even after a failure: some of it may have been saved. */}
      <Button
        variant="default"
        loading={busy}
        onClick={() => void run(hasExamples ? clear : fill).then(onChanged)}
      >
        {t(hasExamples ? 'trial.clear' : 'trial.fill')}
      </Button>
      {failed && <Problem>{t('saveFailed')}</Problem>}
    </Section>
  );
}
