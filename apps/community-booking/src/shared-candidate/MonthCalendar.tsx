import { useRef, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from 'react';
import { directionOf, useFormat, useSettings } from '@zikim/sdk';
import { Box, Button, Group, Stack, Text, Title } from '@zikim/ui';
import { daysOfMonth, shiftMonth, utcDate, weeksOfMonth } from './monthGrid';

/**
 * A month calendar that says something about each day in words. It knows nothing about bookings, so
 * any app could use it (see the SDK proposal draft beside this file).
 */
export type DayInfo = {
  /** One or two short words under the date, e.g. "Free". */
  label: string;
  /** The same in full, for screen readers and for the list view. Defaults to `label`. */
  description?: string;
  /** A small emoji beside the label. `description` must say what it means. */
  mark?: string;
  tone?: 'good' | 'busy' | 'quiet';
};

export type MonthCalendarProps = {
  month: string;
  onMonthChange: (month: string) => void;
  selected: string | null;
  onSelect: (date: string) => void;
  /** What to say about a day; `null` while it isn't known yet. */
  dayInfo: (date: string) => DayInfo | null;
  /** Days outside these can't be chosen. */
  min?: string;
  max?: string;
  today?: string;
  labels: { previous: string; next: string; today: string };
};

const TONES: Record<NonNullable<DayInfo['tone']>, CSSProperties> = {
  good: { background: 'var(--mantine-color-zikim-0)', color: 'var(--mantine-color-zikim-9)' },
  busy: { background: 'var(--mantine-color-sunset-0)', color: 'var(--mantine-color-sunset-9)' },
  quiet: { background: 'transparent', color: 'var(--mantine-color-sand-7)' },
};

const WIDE = '(min-width: 48em)';

function useIsWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => window.matchMedia(WIDE).matches,
  );
}

export function MonthCalendar(props: MonthCalendarProps) {
  const { month, onMonthChange, min, max, labels } = props;
  const format = useFormat();
  const { textSize } = useSettings();
  const wide = useIsWide();
  // Seven columns don't fit large text on a phone, so the days become a list.
  const asList = textSize !== 'normal' && !wide;
  const before = shiftMonth(month, -1);
  const after = shiftMonth(month, 1);

  return (
    <Stack gap="md">
      <Title order={3} ta="center" aria-live="polite">
        {format.date(utcDate(`${month}-01`), { month: 'long', year: 'numeric', timeZone: 'UTC' })}
      </Title>
      <Group justify="space-between" gap="sm">
        <Button
          variant="light"
          px="md"
          disabled={min !== undefined && before < min.slice(0, 7)}
          onClick={() => onMonthChange(before)}
        >
          {labels.previous}
        </Button>
        <Button
          variant="light"
          px="md"
          disabled={max !== undefined && after > max.slice(0, 7)}
          onClick={() => onMonthChange(after)}
        >
          {labels.next}
        </Button>
      </Group>
      {asList ? <DayList {...props} /> : <DayGrid {...props} />}
    </Stack>
  );
}

const isAllowed = (date: string, { min, max }: MonthCalendarProps) =>
  (min === undefined || date >= min) && (max === undefined || date <= max);

function DayGrid(props: MonthCalendarProps) {
  const { month, selected, onSelect, dayInfo, today, labels } = props;
  const format = useFormat();
  const { locale, contrast } = useSettings();
  const table = useRef<HTMLTableElement>(null);
  const weeks = weeksOfMonth(month);
  const allowed = daysOfMonth(month).filter((date) => isAllowed(date, props));
  // One Tab stop for the whole month; the arrow keys move between days.
  const entry = selected && allowed.includes(selected) ? selected : allowed[0];

  function move(event: KeyboardEvent, date: string) {
    const forward = directionOf(locale) === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = directionOf(locale) === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const steps: Record<string, number> = { [forward]: 1, [back]: -1, ArrowDown: 7, ArrowUp: -7 };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const target = Number(date.slice(8)) + step;
    const next = `${month}-${String(target).padStart(2, '0')}`;
    table.current?.querySelector<HTMLButtonElement>(`button[data-date="${next}"]`)?.focus();
  }

  return (
    <table
      ref={table}
      style={{ width: '100%', tableLayout: 'fixed', borderSpacing: 2, borderCollapse: 'separate' }}
    >
      <thead>
        <tr>
          {/* 3 January 2027 is a Sunday. */}
          {['03', '04', '05', '06', '07', '08', '09'].map((day) => {
            const date = utcDate(`2027-01-${day}`);
            return (
              <th
                key={day}
                scope="col"
                abbr={format.date(date, { weekday: 'long', timeZone: 'UTC' })}
              >
                <Text c="dimmed" fz="sm" span>
                  {format.date(date, { weekday: 'narrow', timeZone: 'UTC' })}
                </Text>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week, i) => (
          <tr key={i}>
            {week.map((date, j) => {
              if (!date) return <td key={j} />;
              const info = dayInfo(date);
              const disabled = !isAllowed(date, props);
              const isSelected = date === selected;
              const name = [
                format.date(utcDate(date), {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  timeZone: 'UTC',
                }),
                date === today && labels.today,
                !disabled && (info?.description ?? info?.label),
              ];
              return (
                <td key={j} style={{ padding: 0 }}>
                  <button
                    type="button"
                    data-date={date}
                    aria-label={name.filter(Boolean).join(', ')}
                    aria-pressed={isSelected}
                    aria-current={date === today ? 'date' : undefined}
                    disabled={disabled}
                    tabIndex={date === entry ? 0 : -1}
                    onClick={() => onSelect(date)}
                    onKeyDown={(event) => move(event, date)}
                    style={{
                      ...(disabled ? TONES.quiet : TONES[info?.tone ?? 'quiet']),
                      width: '100%',
                      minHeight: '3.75rem',
                      padding: '0.25rem 0',
                      font: 'inherit',
                      lineHeight: 1.25,
                      cursor: disabled ? 'default' : 'pointer',
                      borderRadius: 'var(--mantine-radius-sm)',
                      border: isSelected
                        ? '3px solid var(--mantine-color-zikim-9)'
                        : `1px solid var(--mantine-color-sand-${contrast === 'high' ? 9 : 2})`,
                    }}
                  >
                    <span
                      style={{
                        display: 'block',
                        fontWeight: disabled ? 400 : 600,
                        textDecoration: date === today ? 'underline' : undefined,
                      }}
                    >
                      {format.number(Number(date.slice(8)))}
                    </span>
                    {!disabled && info && (
                      <span style={{ display: 'block', fontSize: '0.75rem' }}>
                        {info.label}
                        {info.mark && <span style={{ display: 'block' }}>{info.mark}</span>}
                      </span>
                    )}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DayList(props: MonthCalendarProps) {
  const { month, selected, onSelect, dayInfo } = props;
  const format = useFormat();
  return (
    <Stack gap="xs">
      {daysOfMonth(month)
        .filter((date) => isAllowed(date, props))
        .map((date) => {
          const info = dayInfo(date);
          return (
            <Button
              key={date}
              variant={date === selected ? 'filled' : 'default'}
              aria-pressed={date === selected}
              h="auto"
              py="sm"
              fullWidth
              justify="flex-start"
              ta="start"
              onClick={() => onSelect(date)}
            >
              <Box>
                <Text span display="block" fw={600} c="inherit">
                  {format.date(utcDate(date), {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    timeZone: 'UTC',
                  })}
                </Text>
                {info && (
                  <Text span display="block" c="inherit">
                    {info.description ?? info.label}
                  </Text>
                )}
              </Box>
            </Button>
          );
        })}
    </Stack>
  );
}
