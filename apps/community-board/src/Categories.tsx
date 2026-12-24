import { useState } from 'react';
import { useAppT } from '@zikim/sdk';
import { Button, Stack, Text } from '@zikim/ui';
import { FillCalendar } from './AddToCalendar';
import { AUDIENCES, EVENT_TYPES, type Audience, type EventType } from './data';
import { useSaving, type BoardData } from './hooks';
import { Problem } from './parts';

export const toggled = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

export type Category = { type: EventType } | { audience: Audience };

/** A category's emoji and name. */
export function useCategoryName() {
  const { t } = useAppT();
  return (category: Category) =>
    'type' in category
      ? `${EVENT_TYPES[category.type].emoji} ${t(`types.${category.type}`)}`
      : `${AUDIENCES[category.audience]} ${t(`audiences.${category.audience}`)}`;
}

/** One button per category, to get its updates or to stop. */
export function CategoryButtons({ categories, data }: { categories: Category[]; data: BoardData }) {
  const { t } = useAppT();
  const name = useCategoryName();
  const { busy, failed, run } = useSaving();
  const [message, setMessage] = useState('');
  const { follows, loaded, choose } = data;

  async function toggle(category: Category, on: boolean) {
    const saved = await run(() =>
      choose(({ types, audiences }) =>
        'type' in category
          ? { types: toggled(types, category.type) }
          : { audiences: toggled(audiences, category.audience) },
      ),
    );
    const done = t(on ? 'categories.stopped' : 'categories.done', { name: name(category) });
    setMessage(saved ? done : '');
  }

  return (
    <Stack gap="xs">
      {categories.map((category) => {
        const on =
          'type' in category
            ? follows.types.includes(category.type)
            : follows.audiences.includes(category.audience);
        return (
          <Button
            key={name(category)}
            variant={on ? 'default' : 'light'}
            disabled={!loaded || busy}
            onClick={() => void toggle(category, on)}
          >
            {t(on ? 'categories.stop' : 'categories.subscribe', { name: name(category) })}
          </Button>
        );
      })}
      <Text role="status">{message}</Text>
      {failed && <Problem>{t('saveFailed')}</Problem>}
      {message && <FillCalendar data={data} />}
    </Stack>
  );
}
