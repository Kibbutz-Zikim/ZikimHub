import { useState, type FormEvent } from 'react';
import { LOCALE_NATIVE_NAMES, useAppT } from '@zikim/sdk';
import {
  Button,
  OptionCard,
  Section,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@zikim/ui';
import type { Lang } from '../data';
import { writing } from '../parts';
import { updateService } from '../settings';
import type { SettingsProps } from './SettingsScreen';
import { useSave } from './useSave';

const ICONS = ['🏠', '⚽', '🎾', '🏀', '🏊', '🎵', '🎨', '📚', '🍽️', '🔥', '🚲', '📍'];
const TEXTS = [
  ['rulesText', 'rules'],
  ['equipmentText', 'equipment'],
  ['keyText', 'key'],
  ['costText', 'cost'],
  ['moreText', 'more'],
] as const;

export function InfoSettings({ context, service, onChanged }: SettingsProps) {
  const { t } = useAppT();
  const { name, icon, lang, rulesText, equipmentText, keyText, costText, moreText } = service.data;
  const [form, setForm] = useState({
    name,
    icon,
    lang,
    rulesText,
    equipmentText,
    keyText,
    costText,
    moreText,
  });
  const [tried, setTried] = useState(false);
  const { busy, save, clear, messages } = useSave(onChanged);
  const set = (patch: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...patch }));
    clear();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (!form.name.trim()) return;
    void save((accepted) =>
      updateService(context, service.id, { ...form, name: form.name.trim() }, accepted),
    );
  }

  return (
    <form noValidate onSubmit={submit}>
      <Stack gap="xl">
        <Section title={t('settings.info.look')} icon="✏️">
          <TextInput
            label={t('newService.nameLabel')}
            value={form.name}
            maxLength={60}
            {...writing(form.name)}
            error={tried && !form.name.trim() ? t('newService.nameMissing') : undefined}
            onChange={(e) => set({ name: e.currentTarget.value })}
          />
          <div role="group" aria-label={t('settings.info.icon')}>
            <Text fw={600} mb="xs">
              {t('settings.info.icon')}
            </Text>
            <SimpleGrid cols={{ base: 4, sm: 6 }} spacing="sm">
              {[...new Set([icon, ...ICONS])].map((option) => (
                <OptionCard
                  key={option}
                  selected={option === form.icon}
                  onClick={() => set({ icon: option })}
                >
                  <span style={{ fontSize: '1.5rem' }}>{option}</span>
                </OptionCard>
              ))}
            </SimpleGrid>
          </div>
        </Section>
        <Section title={t('info.title')} icon="📋">
          <Text c="dimmed">{t('settings.info.hint')}</Text>
          {TEXTS.map(([field, key]) => (
            <Textarea
              key={field}
              label={t(`info.${key}`)}
              value={form[field]}
              maxLength={2000}
              autosize
              minRows={2}
              {...writing(form[field])}
              onChange={(e) => set({ [field]: e.currentTarget.value })}
            />
          ))}
          <Select
            label={t('settings.info.lang')}
            description={t('settings.info.langHint')}
            data={Object.entries(LOCALE_NATIVE_NAMES).map(([value, label]) => ({ value, label }))}
            value={form.lang}
            allowDeselect={false}
            onChange={(value) => value && set({ lang: value as Lang })}
          />
        </Section>
        {messages}
        <Button type="submit" loading={busy}>
          {t('settings.save')}
        </Button>
      </Stack>
    </form>
  );
}
