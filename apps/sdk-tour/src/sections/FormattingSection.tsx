import { useState } from 'react';
import { SUPPORTED_LOCALES, useAppT, useFormat, useSettings } from '@zikim/sdk';
import { Alert, NumberInput, Select, SimpleGrid, Stack, Text, TextInput } from '@zikim/ui';
import { Demo, Fact, LocalePanel } from '../parts';
import { formatterFor, type Formatter } from '../shared-candidate/formatterFor';

const UNITS = ['kilometer', 'kilogram', 'liter', 'celsius', 'minute', 'percent'] as const;
type Unit = (typeof UNITS)[number];
const REL_UNITS = ['minute', 'hour', 'day', 'week', 'month'] as const;
type RelUnit = (typeof REL_UNITS)[number];

const FORMAT_CODE = `// always the resident's language
const format = useFormat();

format.date(d, { weekday: 'long', day: 'numeric', month: 'long' });
format.date(d, { dateStyle: 'short' });
format.time(d);
format.number(1234.5);
format.number(12.5, { style: 'unit', unit: 'kilometer', unitDisplay: 'long' });
format.number(0.25, { style: 'percent' });
// "2 days ago", "שלשום"
format.relative(-2, 'day');

// Put the result inside a whole sentence:
t('due', { date: format.date(d, { dateStyle: 'long' }) });`;

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** Today at 18:30, as the values of `<input type="date">` and `<input type="time">`. */
function initialInputs() {
  const now = new Date();
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: '18:30',
  };
}

/** Combine the two input values into a local Date, or null while they're incomplete. */
function toDate(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})/.exec(time);
  if (!d || !tm) return null;
  const [, y = '', m = '', day = ''] = d;
  const [, h = '', min = ''] = tm;
  return new Date(+y, +m - 1, +day, +h, +min);
}

function unitOptions(unit: Unit): Intl.NumberFormatOptions {
  if (unit === 'percent') return { style: 'percent', maximumFractionDigits: 1 };
  return { style: 'unit', unit, unitDisplay: 'long' };
}

export function FormattingSection() {
  const { t } = useAppT();
  const { locale } = useSettings();
  const format = useFormat();
  const initial = initialInputs();
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [num, setNum] = useState<number>(1234.5);
  const [unit, setUnit] = useState<Unit>('kilometer');
  const [rel, setRel] = useState<number>(-2);
  const [relUnit, setRelUnit] = useState<RelUnit>('day');
  const when = toDate(date, time);
  // Percent formats 0.25 as 25 %, so the lab treats the typed number as a percentage.
  const unitValue = unit === 'percent' ? num / 100 : num;

  function rows(f: Formatter) {
    return [
      {
        key: 'longDate',
        value: when ? f.date(when, { weekday: 'long', day: 'numeric', month: 'long' }) : '—',
      },
      { key: 'shortDate', value: when ? f.date(when, { dateStyle: 'short' }) : '—' },
      { key: 'time', value: when ? f.time(when) : '—' },
      { key: 'number', value: f.number(num) },
      { key: 'unit', value: f.number(unitValue, unitOptions(unit)) },
      { key: 'relative', value: f.relative(rel, relUnit) },
    ] as const;
  }

  return (
    <Stack gap="xl">
      <Demo
        icon="🎚️"
        title={t('formatting.inputs.title')}
        description={t('formatting.inputs.description')}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <TextInput
            type="date"
            label={t('formatting.inputs.date')}
            value={date}
            onChange={(e) => setDate(e.currentTarget.value)}
          />
          <TextInput
            type="time"
            label={t('formatting.inputs.time')}
            value={time}
            onChange={(e) => setTime(e.currentTarget.value)}
          />
          <NumberInput
            label={t('formatting.inputs.number')}
            value={num}
            decimalScale={3}
            onChange={(v) => setNum(typeof v === 'number' ? v : 0)}
          />
          <Select
            label={t('formatting.inputs.unit')}
            value={unit}
            allowDeselect={false}
            data={UNITS.map((u) => ({ value: u, label: t(`formatting.units.${u}`) }))}
            onChange={(v) => v && setUnit(v as Unit)}
          />
          <NumberInput
            label={t('formatting.inputs.relative')}
            description={t('formatting.inputs.relativeHint')}
            value={rel}
            min={-60}
            max={60}
            allowDecimal={false}
            onChange={(v) => setRel(typeof v === 'number' ? v : 0)}
          />
          <Select
            label={t('formatting.inputs.relativeUnit')}
            value={relUnit}
            allowDeselect={false}
            data={REL_UNITS.map((u) => ({ value: u, label: t(`formatting.relUnits.${u}`) }))}
            onChange={(v) => v && setRelUnit(v as RelUnit)}
          />
        </SimpleGrid>
      </Demo>

      <Demo
        icon="🧮"
        title={t('formatting.results.title')}
        description={t('formatting.results.description')}
        code={FORMAT_CODE}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          {SUPPORTED_LOCALES.map((l) => {
            // The resident's own language goes through the real SDK hook.
            const f = l === locale ? format : formatterFor(l);
            return (
              <LocalePanel key={l} locale={l} isCurrent={l === locale}>
                <Stack gap="sm">
                  {rows(f).map((row) => (
                    <Fact key={row.key} label={t(`formatting.rows.${row.key}`, { lng: l })}>
                      <Text component="span" fz="lg">
                        {row.value}
                      </Text>
                    </Fact>
                  ))}
                </Stack>
              </LocalePanel>
            );
          })}
        </SimpleGrid>
        <Alert color="yellow" title={t('formatting.knownIssue.title')}>
          {t('formatting.knownIssue.message', {
            example: formatterFor('he').relative(-1, 'hour'),
          })}
        </Alert>
      </Demo>
    </Stack>
  );
}
