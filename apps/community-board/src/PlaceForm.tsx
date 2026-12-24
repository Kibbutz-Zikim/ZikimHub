import { Fragment } from 'react';
import { useAppT, useCollection, useSettings, type AppRecord } from '@zikim/sdk';
import {
  Button,
  Divider,
  Group,
  Section,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@zikim/ui';
import { KINDS, LIMITS, PLACES, hasContactDetails, type Kind, type Place } from './data';
import {
  FIELD,
  FormScreen,
  RemoveSection,
  textField,
  TickBox,
  useDraft,
  useErrors,
  type Errors,
  type FormFrame,
} from './forms';
import type { Range, Special } from './hours';
import { useBoardFormat, useNow, usePlaceName, useSaving } from './hooks';
import { RemoveButton } from './parts';
import { addDays, isDay, isTime } from './time';

const NEW_RANGE: Range = { from: '08:00', to: '12:00' };
const MAX_RANGES = 3;
/** Any week that starts on a Sunday, only to get the weekday names. */
const SUNDAY = '2026-01-04';

const replaceAt = <T,>(list: T[], index: number, item: T): T[] =>
  list.map((old, i) => (i === index ? item : old));

export function PlaceForm({
  frame,
  record,
  onDone,
}: {
  frame: FormFrame;
  record?: AppRecord<Place>;
  onDone: (message: string) => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const format = useBoardFormat();
  const nameOf = usePlaceName();
  const now = useNow();
  const places = useCollection<Place>(PLACES);
  const { busy, failed, run } = useSaving();
  const { draft, change, edited } = useDraft<Place>(
    () =>
      record?.data ?? {
        kind: 'shop',
        name: '',
        note: '',
        week: [[], [], [], [], [], [], []],
        specials: [],
        confirmedOn: now.day,
        lang: locale,
        example: false,
      },
  );
  const setDay = (weekday: number, ranges: Range[]) =>
    change({ week: replaceAt(draft.week, weekday, ranges) });
  const setSpecial = (index: number, changes: Partial<Special>) => {
    const old = draft.specials[index];
    if (old) change({ specials: replaceAt(draft.specials, index, { ...old, ...changes }) });
  };

  const place: Place = {
    ...draft,
    name: draft.name.trim(),
    note: draft.note.trim(),
    // An empty last day means one day only. Dates that have passed are no longer needed.
    specials: draft.specials
      .map((s) => ({ ...s, until: s.until || s.from, note: s.note.trim() }))
      .filter((s) => !isDay(s.until) || s.until >= now.day),
    confirmedOn: now.day,
    example: false,
  };

  function check(): Errors {
    const basics: Errors = {};
    if (place.kind === 'other' && !place.name) basics['place-name'] = t('placeForm.nameMissing');
    else if (hasContactDetails(place.name)) basics['place-name'] = t('form.noContact');
    if (hasContactDetails(place.note)) basics['place-note'] = t('form.noContact');
    const week: Errors = {};
    draft.week.forEach((ranges, weekday) => {
      if (ranges.some((r) => !isTime(r.from) || !isTime(r.to))) {
        week[`day-${weekday}-0-from`] = t('placeForm.timesMissing');
      }
    });
    const specials: Errors = {};
    draft.specials.forEach((s, i) => {
      if (!isDay(s.from)) specials[`special-${i}-from`] = t('form.dayMissing');
      else if (s.until && s.until < s.from) specials[`special-${i}-until`] = t('form.untilBefore');
      if (s.ranges.some((r) => !isTime(r.from) || !isTime(r.to))) {
        specials[`special-${i}-0-from`] = t('placeForm.timesMissing');
      }
      if (hasContactDetails(s.note)) specials[`special-${i}-note`] = t('form.noContact');
    });
    // In the order of the form.
    return record ? { ...specials, ...week, ...basics } : { ...basics, ...week, ...specials };
  }
  const { errors, passes } = useErrors(check());

  async function save() {
    if (!passes()) return;
    const saved = await run(() => (record ? places.update(record.id, place) : places.add(place)));
    if (saved) onDone(t('saved.hours'));
  }

  const what = (
    <Section title={t('placeForm.what')} icon="📍">
      <Select
        label={t('placeForm.kind')}
        value={draft.kind}
        allowDeselect={false}
        data={Object.entries(KINDS).map(([value, icon]) => ({
          value,
          label: `${icon} ${t(`kinds.${value}`)}`,
        }))}
        onChange={(value) => change({ kind: (value ?? 'other') as Kind })}
      />
      <TextInput
        id="place-name"
        label={t(draft.kind === 'other' ? 'placeForm.nameNeeded' : 'placeForm.name')}
        description={t('placeForm.nameHelp')}
        error={errors['place-name']}
        maxLength={LIMITS.place}
        {...textField(draft.name)}
        onChange={(e) => change({ name: e.currentTarget.value })}
      />
      <TextInput
        id="place-note"
        label={t('placeForm.note')}
        description={t('placeForm.noteHelp')}
        error={errors['place-note']}
        maxLength={LIMITS.note}
        {...textField(draft.note)}
        onChange={(e) => change({ note: e.currentTarget.value })}
      />
    </Section>
  );
  const week = (
    <Section title={t('placeForm.week')} icon="🗓️" description={t('placeForm.weekHelp')}>
      {draft.week.map((ranges, weekday) => {
        const day = format.weekday(addDays(SUNDAY, weekday));
        return (
          <Stack key={weekday} gap="sm">
            {weekday > 0 && <Divider />}
            <TickBox
              label={t('placeForm.openOn', { day })}
              checked={ranges.length > 0}
              onChange={(e) => setDay(weekday, e.currentTarget.checked ? [NEW_RANGE] : [])}
            />
            <Ranges
              id={`day-${weekday}`}
              name={day}
              ranges={ranges}
              errors={errors}
              onChange={(next) => setDay(weekday, next)}
            />
            {weekday === 0 && ranges.length > 0 && (
              <Button
                variant="light"
                onClick={() => change({ week: draft.week.map((old, i) => (i < 5 ? ranges : old)) })}
              >
                {t('placeForm.copyWeek')}
              </Button>
            )}
          </Stack>
        );
      })}
    </Section>
  );
  const specials = (
    <Section title={t('placeForm.specials')} icon="🎈" description={t('placeForm.specialsHelp')}>
      {draft.specials.map((special, i) => (
        <Stack key={i} gap="sm">
          {i > 0 && <Divider />}
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <TextInput
              id={`special-${i}-from`}
              type="date"
              label={t('placeForm.specialFrom')}
              value={special.from}
              error={errors[`special-${i}-from`]}
              {...FIELD}
              onChange={(e) => setSpecial(i, { from: e.currentTarget.value })}
            />
            <TextInput
              id={`special-${i}-until`}
              type="date"
              label={t('placeForm.specialUntil')}
              value={special.until}
              error={errors[`special-${i}-until`]}
              {...FIELD}
              onChange={(e) => setSpecial(i, { until: e.currentTarget.value })}
            />
          </SimpleGrid>
          <TickBox
            label={t('placeForm.specialOpen')}
            checked={special.ranges.length > 0}
            onChange={(e) => setSpecial(i, { ranges: e.currentTarget.checked ? [NEW_RANGE] : [] })}
          />
          <Ranges
            id={`special-${i}`}
            name={t('placeForm.specials')}
            ranges={special.ranges}
            errors={errors}
            onChange={(ranges) => setSpecial(i, { ranges })}
          />
          <TextInput
            id={`special-${i}-note`}
            label={t('placeForm.specialNote')}
            error={errors[`special-${i}-note`]}
            maxLength={LIMITS.note}
            {...textField(special.note)}
            onChange={(e) => setSpecial(i, { note: e.currentTarget.value })}
          />
          <RemoveButton
            onClick={() => change({ specials: draft.specials.filter((_, at) => at !== i) })}
          >
            {t('placeForm.specialRemove')}
          </RemoveButton>
        </Stack>
      ))}
      <Button
        variant="light"
        onClick={() =>
          change({
            specials: [...draft.specials, { from: '', until: '', ranges: [], note: '' }],
          })
        }
      >
        {t('placeForm.specialAdd')}
      </Button>
    </Section>
  );

  return (
    <FormScreen
      title={record ? t('placeForm.edit', { name: nameOf(record.data) }) : t('placeForm.new')}
      saveLabel={t('placeForm.save')}
      frame={frame}
      edited={edited}
      busy={busy}
      failed={failed}
      onSave={() => void save()}
      after={
        record && (
          <RemoveSection
            name={nameOf(record.data)}
            busy={busy}
            onRemove={() =>
              void run(() => places.remove(record.id)).then(
                (ok) => ok && onDone(t('saved.removed')),
              )
            }
          />
        )
      }
    >
      {/* Someone who opens this again mostly has a holiday or another change to add. */}
      {(record ? [specials, week, what] : [what, week, specials]).map((section, index) => (
        <Fragment key={index}>{section}</Fragment>
      ))}
    </FormScreen>
  );
}

function Ranges({
  id,
  name,
  ranges,
  errors,
  onChange,
}: {
  id: string;
  /** What these hours are for, for screen readers. */
  name: string;
  ranges: Range[];
  errors: Errors;
  onChange: (ranges: Range[]) => void;
}) {
  const { t } = useAppT();
  const error = errors[`${id}-0-from`];
  if (ranges.length === 0) return null;
  return (
    <Stack gap="sm">
      {ranges.map((range, i) => (
        <Group key={i} gap="sm" align="flex-end">
          {(['from', 'to'] as const).map((side) => (
            <TextInput
              key={side}
              id={`${id}-${i}-${side}`}
              type="time"
              miw="8rem"
              flex={1}
              label={t(`placeForm.${side}`)}
              aria-label={`${name}: ${t(`placeForm.${side}`)}`}
              value={range[side]}
              onChange={(e) =>
                onChange(replaceAt(ranges, i, { ...range, [side]: e.currentTarget.value }))
              }
            />
          ))}
          {i > 0 && (
            <RemoveButton onClick={() => onChange(ranges.filter((_, at) => at !== i))}>
              {t('placeForm.removeRange')}
            </RemoveButton>
          )}
        </Group>
      ))}
      {error && (
        <Text c="red.9" role="alert">
          {error}
        </Text>
      )}
      {ranges.length < MAX_RANGES && (
        <Button
          variant="subtle"
          onClick={() => onChange([...ranges, { from: '16:00', to: '19:00' }])}
        >
          {t('placeForm.addRange')}
        </Button>
      )}
    </Stack>
  );
}
