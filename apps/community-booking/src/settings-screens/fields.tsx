import { useAppT } from '@zikim/sdk';
import { Button, Select, Stack, TextInput } from '@zikim/ui';
import { useWhen } from '../hooks';
import { addMinutes, clockOf, isDate, type TimeRange } from '../time';

const STEP = 30;
const ANY_DAY = '2026-01-04';

/** Every half hour from `open`, as full times, so that the ones past midnight can say so. */
function halfHours({ start, end }: TimeRange): string[] {
  const times: string[] = [];
  for (let time = start; time <= end; time = addMinutes(time, STEP)) times.push(time);
  return times;
}

export const dayTimes = halfHours({ start: `${ANY_DAY}T00:00`, end: `${ANY_DAY}T23:30` });

/** Up to 24 hours after opening. */
export function closingTimes(open: string): string[] {
  const start = `${ANY_DAY}T${open}`;
  return halfHours({ start: addMinutes(start, STEP), end: addMinutes(start, 24 * 60) });
}

/** Picks an hour of the day, `HH:mm`. */
export function ClockSelect({
  label,
  times,
  value,
  onChange,
}: {
  label: string;
  times: string[];
  value: string;
  onChange: (clock: string) => void;
}) {
  const when = useWhen();
  const timeOf = (clock: string) => times.find((time) => clockOf(time) === clock);
  const isNextDay = (clock: string) => (timeOf(clock) ?? '') > `${ANY_DAY}T23:59`;
  const labelOf = (clock: string) => when.option(timeOf(clock) ?? clock, ANY_DAY);
  return (
    <Select
      label={label}
      // The field itself is narrow, so "the next day" goes below it, and in the open list.
      data={times.map((time) => ({ value: clockOf(time), label: when.clock(time) }))}
      renderOption={({ option }) => labelOf(option.value)}
      description={isNextDay(value) ? labelOf(value) : undefined}
      inputWrapperOrder={['label', 'input', 'description', 'error']}
      value={value}
      allowDeselect={false}
      onChange={(clock) => clock && onChange(clock)}
    />
  );
}

/** The browser's date field, with the date in words below: 03/04 reads differently in each country. */
export function DateField({
  label,
  value,
  min,
  error,
  clearable,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  error?: string;
  clearable?: boolean;
  onChange: (date: string) => void;
}) {
  const { t } = useAppT();
  const when = useWhen();
  return (
    <Stack gap="xs" align="stretch">
      <TextInput
        type="date"
        label={label}
        description={
          isDate(value) ? when.day(value) : clearable ? t('settings.hours.noLimit') : undefined
        }
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        value={value}
        min={min}
        error={error}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {clearable && value !== '' && (
        <div>
          <Button
            variant="default"
            aria-label={t('settings.hours.clearLabel', { field: label })}
            onClick={() => onChange('')}
          >
            {t('settings.hours.clear')}
          </Button>
        </div>
      )}
    </Stack>
  );
}
