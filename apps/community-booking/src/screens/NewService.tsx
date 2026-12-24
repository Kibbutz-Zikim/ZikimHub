import { useState, type FormEvent } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import {
  Alert,
  Button,
  OptionCard,
  PageHeader,
  Section,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@zikim/ui';
import type { ScreenProps } from '../index';
import { REVEAL, writing } from '../parts';
import { canCreateService } from '../permissions';
import { TEMPLATES, TEMPLATE_IDS, type TemplateId } from '../templates';

export function NewService({
  context,
  go,
  onBack,
  onCreated,
}: ScreenProps & { onCreated: () => void }) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const { me, store } = context;
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const [name, setName] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!template || !me || !canCreateService(me)) return;
    if (!name.trim()) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const text = (key: string) => t(`newService.temporary.${key}`);
      await store.services.add({
        ...TEMPLATES[template],
        managerId: me.id,
        name: name.trim(),
        lang: locale,
        active: true,
        rulesText: text('rules'),
        equipmentText: text('equipment'),
        keyText: text('key'),
        costText: text('cost'),
        moreText: text('more'),
      });
      onCreated();
      go({ name: 'manageHome' });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Stack gap="xl">
      <PageHeader
        title={t('newService.title')}
        description={t('newService.subtitle')}
        onBack={onBack}
      />
      <Section title={t('newService.template')} icon="🧩">
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {TEMPLATE_IDS.map((id) => (
            <OptionCard
              key={id}
              selected={id === template}
              onClick={() => {
                setTemplate(id);
                setName(t(`newService.templates.${id}.name`));
                setMissing(false);
              }}
            >
              <span aria-hidden style={{ fontSize: '2rem' }}>
                {TEMPLATES[id].icon}
              </span>
              <span>{t(`newService.templates.${id}.name`)}</span>
              <Text c="dimmed" fz="sm" span>
                {t(`newService.templates.${id}.about`)}
              </Text>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      {template && (
        <form {...REVEAL} key={template} onSubmit={(e) => void create(e)}>
          <Section title={t('newService.name')} icon="✏️">
            <TextInput
              label={t('newService.nameLabel')}
              value={name}
              maxLength={60}
              {...writing(name)}
              error={missing && !name.trim() ? t('newService.nameMissing') : undefined}
              onChange={(e) => setName(e.currentTarget.value)}
            />
            <Alert variant="light" color="sunset" icon={<span aria-hidden>📝</span>}>
              <Text>{t('newService.temporaryNotice')}</Text>
            </Alert>
            {failed && (
              <Alert color="red" variant="light" role="alert">
                <Text>{t('refusal.failed')}</Text>
              </Alert>
            )}
            <Button type="submit" loading={busy}>
              {t('newService.create')}
            </Button>
          </Section>
        </form>
      )}
    </Stack>
  );
}
