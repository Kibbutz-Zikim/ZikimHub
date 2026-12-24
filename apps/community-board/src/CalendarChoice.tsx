import { useAppT } from '@zikim/sdk';
import { Select, Switch } from '@zikim/ui';
import { REMINDERS, type Follows, type Reminder } from './data';

export type CalendarSettings = Pick<Follows, 'calendar' | 'remind'>;

/** Whether events also go in the person's own calendar, and when it reminds them. */
export function CalendarChoice({
  value,
  onChange,
}: {
  value: CalendarSettings;
  onChange: (changes: Partial<CalendarSettings>) => void;
}) {
  const { t } = useAppT();
  return (
    <>
      <Switch
        label={t('calendarFile.also')}
        description={t('calendarFile.help')}
        checked={value.calendar}
        onChange={(e) => onChange({ calendar: e.currentTarget.checked })}
      />
      {value.calendar && (
        <Select
          label={t('calendarFile.reminder')}
          value={value.remind}
          allowDeselect={false}
          onChange={(remind) => onChange({ remind: remind as Reminder })}
          data={(Object.keys(REMINDERS) as Reminder[]).map((remind) => ({
            value: remind,
            label: t(`calendarFile.remind.${remind}`),
          }))}
        />
      )}
    </>
  );
}
