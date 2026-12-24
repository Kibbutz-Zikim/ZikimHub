import { useState, type FormEvent } from 'react';
import { useAppT } from '@zikim/sdk';
import { Button, OptionCard, Section, Select, SimpleGrid, Stack, Switch, Text } from '@zikim/ui';
import { FIELD_MODES, type FieldMode } from '../data';
import { useWhen } from '../hooks';
import { phoneMode } from '../rules';
import { updateService } from '../settings';
import type { SettingsProps } from './SettingsScreen';
import { useSave } from './useSave';

const SLOTS = [30, 45, 60, 90, 120, 180];
const LONGEST = [1, 2, 3, 4, 6, 8, 10, 12, 24].map((hours) => hours * 60);
const FIELDS = [
  ['eventTypeField', 'eventType'],
  ['participantsField', 'participants'],
  ['phoneField', 'phone'],
] as const;

/** How residents book: with or without approval, for which lengths, and what they are asked. */
export function BookingSettings({ context, service, onChanged }: SettingsProps) {
  const { t } = useAppT();
  const when = useWhen();
  const { data } = service;
  const [form, setForm] = useState({
    approval: data.approval,
    timeMode: data.timeMode,
    slotMinutes: data.slotMinutes,
    maxMinutes: data.maxMinutes,
    allowOvernight: data.allowOvernight,
    eventTypeField: data.eventTypeField,
    participantsField: data.participantsField,
    phoneField: phoneMode(data),
  });
  const { busy, save, clear, messages } = useSave(onChanged);
  const set = (patch: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...patch }));
    clear();
  };
  const isSlots = form.timeMode === 'slots';
  // Whole slots only, so the longest booking is always one that can be chosen.
  const longest = isSlots
    ? [1, 2, 3, 4, 5, 6, 8, 12].map((n) => n * form.slotMinutes).filter((n) => n <= 24 * 60)
    : LONGEST;
  const lengths = (list: number[], current: number) =>
    [...new Set([...list, current])]
      .sort((a, b) => a - b)
      .map((minutes) => ({ value: String(minutes), label: when.length(minutes) }));
  function setSlots(slotMinutes: number) {
    const slots = Math.max(1, Math.floor(form.maxMinutes / slotMinutes));
    set({ timeMode: 'slots', slotMinutes, maxMinutes: slots * slotMinutes });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save((accepted) => updateService(context, service.id, form, accepted));
  }

  return (
    <form noValidate onSubmit={submit}>
      <Stack gap="xl">
        <Section title={t('settings.booking.approval')} icon="✅">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            {(['manual', 'auto'] as const).map((approval) => (
              <OptionCard
                key={approval}
                selected={approval === form.approval}
                onClick={() => set({ approval })}
              >
                {t(`approval.${approval}`)}
              </OptionCard>
            ))}
          </SimpleGrid>
        </Section>
        <Section title={t('settings.booking.length')} icon="⏱️">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            {(['free', 'slots'] as const).map((timeMode) => (
              <OptionCard
                key={timeMode}
                selected={timeMode === form.timeMode}
                onClick={() =>
                  timeMode === 'slots' ? setSlots(form.slotMinutes) : set({ timeMode })
                }
              >
                <span>{t(`settings.booking.${timeMode}.title`)}</span>
                <Text c="dimmed" fz="sm" span>
                  {t(`settings.booking.${timeMode}.about`)}
                </Text>
              </OptionCard>
            ))}
          </SimpleGrid>
          {isSlots && (
            <Select
              label={t('settings.booking.slotMinutes')}
              data={lengths(SLOTS, form.slotMinutes)}
              value={String(form.slotMinutes)}
              allowDeselect={false}
              onChange={(value) => value && setSlots(Number(value))}
            />
          )}
          <Select
            label={t('settings.booking.maxMinutes')}
            data={lengths(longest, form.maxMinutes)}
            value={String(form.maxMinutes)}
            allowDeselect={false}
            onChange={(value) => value && set({ maxMinutes: Number(value) })}
          />
          <Switch
            size="md"
            label={t('settings.booking.overnight')}
            description={t('settings.booking.overnightHint')}
            checked={form.allowOvernight}
            onChange={(e) => set({ allowOvernight: e.currentTarget.checked })}
          />
        </Section>
        <Section title={t('settings.booking.fields')} icon="✏️">
          {FIELDS.map(([field, key]) => (
            <Select
              key={field}
              label={t(`field.${key}`)}
              data={FIELD_MODES.map((mode) => ({
                value: mode,
                label: t(`settings.booking.mode.${mode}`),
              }))}
              value={form[field]}
              allowDeselect={false}
              onChange={(value) => value && set({ [field]: value as FieldMode })}
            />
          ))}
        </Section>
        {messages}
        <Button type="submit" loading={busy}>
          {t('settings.save')}
        </Button>
      </Stack>
    </form>
  );
}
