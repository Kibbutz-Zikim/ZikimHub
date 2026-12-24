import { useState, type FormEvent } from 'react';
import { useAppT, useCollection, useSettings } from '@zikim/sdk';
import { Button, Card, Group, Select, Stack, Text, Textarea, TextInput, Title } from '@zikim/ui';
import { EVENTS, MAX_TICKET_TYPES, type CultureEvent } from '../data';
import { parsePrice, priceText } from '../logic';
import { SaveFailed, useSaving, type EventRecord } from '../parts';

/** The emoji an event can have. The keys name them in `pictures.*`. */
const PICTURES = {
  theatre: '🎭',
  music: '🎵',
  film: '🎬',
  dance: '💃',
  talk: '🎤',
  trip: '🚌',
  party: '🎉',
  kids: '🎈',
  food: '🍽️',
  other: '✨',
} as const;

/** A ticket type while it is being typed: the price is still text. */
type TypeDraft = { id: string; name: string; price: string };

export function EventForm({ event, onDone }: { event: EventRecord | null; onDone: () => void }) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const collection = useCollection<CultureEvent>(EVENTS);
  const { busy, failed, run } = useSaving();
  const [name, setName] = useState(event?.data.name ?? '');
  const [date, setDate] = useState(event?.data.date ?? '');
  const [time, setTime] = useState(event?.data.time ?? '');
  const [place, setPlace] = useState(event?.data.place ?? '');
  const [description, setDescription] = useState(event?.data.description ?? '');
  const [emoji, setEmoji] = useState<string>(event?.data.emoji ?? PICTURES.theatre);
  const [types, setTypes] = useState<TypeDraft[]>(
    () =>
      event?.data.ticketTypes.map((type) => ({
        id: type.id,
        name: type.name,
        price: priceText(type.priceAgorot),
      })) ?? [{ id: crypto.randomUUID(), name: t('form.defaultType'), price: '' }],
  );
  const [checked, setChecked] = useState(false);

  const cleanName = name.trim();
  const ticketTypes = types.map((type) => ({
    id: type.id,
    name: type.name.trim(),
    priceAgorot: parsePrice(type.price),
  }));
  const complete =
    cleanName &&
    date &&
    time &&
    ticketTypes.every((type) => type.name && type.priceAgorot !== null);

  const changeType = (id: string, change: Partial<TypeDraft>) =>
    setTypes((now) => now.map((type) => (type.id === id ? { ...type, ...change } : type)));

  async function save(submit: FormEvent) {
    submit.preventDefault();
    setChecked(true);
    if (!complete) return;
    const next: CultureEvent = {
      name: cleanName,
      date,
      time,
      place: place.trim(),
      description: description.trim(),
      lang: event?.data.lang ?? locale,
      emoji,
      ticketTypes: ticketTypes.map((type) => ({ ...type, priceAgorot: type.priceAgorot ?? 0 })),
      cancelled: event?.data.cancelled ?? false,
    };
    const ok = await run(() =>
      event ? collection.update(event.id, next) : collection.add(next, { visibility: 'members' }),
    );
    if (ok) onDone();
  }

  return (
    <form onSubmit={(submit) => void save(submit)} noValidate>
      <Stack gap="lg">
        <TextInput
          label={t('form.name')}
          value={name}
          maxLength={80}
          dir="auto"
          data-autofocus
          error={checked && !cleanName && t('form.nameMissing')}
          onChange={(change) => setName(change.currentTarget.value)}
        />
        <Group grow align="flex-start">
          <TextInput
            label={t('form.date')}
            type="date"
            value={date}
            error={checked && !date && t('form.dateMissing')}
            onChange={(change) => setDate(change.currentTarget.value)}
          />
          <TextInput
            label={t('form.time')}
            type="time"
            value={time}
            error={checked && !time && t('form.timeMissing')}
            onChange={(change) => setTime(change.currentTarget.value)}
          />
        </Group>
        <TextInput
          label={t('form.place')}
          value={place}
          maxLength={80}
          dir="auto"
          onChange={(change) => setPlace(change.currentTarget.value)}
        />
        <Textarea
          label={t('form.description')}
          value={description}
          maxLength={300}
          autosize
          minRows={2}
          dir="auto"
          onChange={(change) => setDescription(change.currentTarget.value)}
        />
        <Select
          label={t('form.picture')}
          data={Object.entries(PICTURES).map(([key, value]) => ({
            value,
            label: `${value} ${t(`pictures.${key}`)}`,
          }))}
          value={emoji}
          allowDeselect={false}
          onChange={(value) => value && setEmoji(value)}
        />

        <Stack gap="sm">
          <Title order={3}>{t('form.types')}</Title>
          <Text c="dimmed">{t('form.typesHint')}</Text>
          {types.map((type, index) => (
            <Card key={type.id} shadow="none" bg="sand.0" padding="md">
              <Stack gap="sm">
                <TextInput
                  label={t('form.typeName', { number: index + 1 })}
                  value={type.name}
                  maxLength={40}
                  dir="auto"
                  error={checked && !type.name.trim() && t('form.typeNameMissing')}
                  onChange={(change) => changeType(type.id, { name: change.currentTarget.value })}
                />
                <TextInput
                  label={t('form.typePrice', { number: index + 1 })}
                  description={t('form.priceHint')}
                  value={type.price}
                  maxLength={8}
                  inputMode="decimal"
                  error={checked && parsePrice(type.price) === null && t('form.priceBad')}
                  onChange={(change) => changeType(type.id, { price: change.currentTarget.value })}
                />
                {types.length > 1 && (
                  <Group>
                    <Button
                      variant="subtle"
                      color="red"
                      aria-label={t('form.removeTypeOf', { number: index + 1 })}
                      onClick={() => setTypes((now) => now.filter(({ id }) => id !== type.id))}
                    >
                      {t('form.removeType')}
                    </Button>
                  </Group>
                )}
              </Stack>
            </Card>
          ))}
          {types.length < MAX_TICKET_TYPES && (
            <Button
              variant="light"
              onClick={() =>
                setTypes((now) => [...now, { id: crypto.randomUUID(), name: '', price: '' }])
              }
            >
              {t('form.addType')}
            </Button>
          )}
        </Stack>

        {failed && <SaveFailed />}
        <Button type="submit" loading={busy}>
          {t('form.save')}
        </Button>
      </Stack>
    </form>
  );
}
