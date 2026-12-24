import { useState, type FormEvent } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import {
  Alert,
  Button,
  OptionCard,
  Page,
  PageHeader,
  Section,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@zikim/ui';
import type { Notice } from './index';
import { PARTS, PART_ICONS, isBuiltIn, type HelpRequest } from './data';
import { addDays } from './logic';
import { SaveFailed, ScrollHere, useTopicLook } from './parts';
import type { Help } from './useHelp';

type Day = 'today' | 'tomorrow' | 'flexible' | 'date';
const DAY_CHOICES: Day[] = ['today', 'tomorrow', 'flexible', 'date'];
const LAST_STEP = 3;

/** Asking for help, one question at a time. */
export function Ask({
  help,
  onBehalf = false,
  onDone,
}: {
  help: Help;
  /** An app admin asks for someone else, such as a resident who phoned. */
  onBehalf?: boolean;
  onDone: (notice?: Notice) => void;
}) {
  const { t } = useAppT();
  const { locale, textSize } = useSettings();
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState('other');
  const [day, setDay] = useState<Day>('today');
  const [date, setDate] = useState('');
  const [part, setPart] = useState<HelpRequest['part']>('any');
  const [text, setText] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [forOther, setForOther] = useState(onBehalf);
  const [forName, setForName] = useState('');
  const [error, setError] = useState<'date' | 'name' | 'text' | null>(null);
  const look = useTopicLook(help.topics);
  const topics = help.topics.filter((x) => !x.hidden);
  const cols = textSize === 'xlarge' ? 1 : 2;

  const back = () => {
    setError(null);
    if (step === 1) onDone();
    else setStep(step - 1);
  };

  const next = () => {
    if (day === 'date' && !(date >= help.today)) {
      setError('date');
      return;
    }
    setError(null);
    setStep(3);
  };

  async function send(event: FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    const name = forName.trim();
    if (onBehalf && !name) {
      setError('name');
      return;
    }
    if (!clean) {
      setError('text');
      return;
    }
    const days = {
      today: help.today,
      tomorrow: addDays(help.today, 1),
      flexible: null,
      date,
    };
    const sent = await help.ask({
      kind,
      text: clean,
      lang: locale,
      date: days[day],
      part,
      urgent,
      forOther,
      ...(onBehalf && { forName: name }),
      declined: [],
    });
    if (sent) onDone('sent');
  }

  return (
    <Page>
      <ScrollHere key={step} />
      <PageHeader
        title={t(onBehalf ? 'ask.behalfTitle' : 'ask.title')}
        description={t('ask.step', { step, total: LAST_STEP })}
        onBack={back}
        backLabel={t('back')}
      />

      {step === 1 && (
        <Section title={t('ask.kindTitle')}>
          <SimpleGrid cols={cols} spacing="md">
            {topics.map(({ key: k, icon }) => (
              <Button
                key={k}
                variant="light"
                h="auto"
                py="lg"
                px="sm"
                onClick={() => {
                  setKind(k);
                  setStep(2);
                }}
              >
                <Stack gap="xs" align="center">
                  <Text component="span" fz={36} lh={1} aria-hidden>
                    {icon}
                  </Text>
                  <Text component="span" fw={600} style={{ whiteSpace: 'normal' }}>
                    <bdi>{look(k).label}</bdi>
                  </Text>
                </Stack>
              </Button>
            ))}
          </SimpleGrid>
        </Section>
      )}

      {step === 2 && (
        <>
          <Section title={t('ask.dayTitle')}>
            <SimpleGrid cols={cols} spacing="sm">
              {DAY_CHOICES.map((d) => (
                <OptionCard key={d} selected={day === d} onClick={() => setDay(d)}>
                  {t(`when.${d}`)}
                </OptionCard>
              ))}
            </SimpleGrid>
            {day === 'date' && (
              <TextInput
                type="date"
                label={t('ask.dateLabel')}
                min={help.today}
                value={date}
                error={error === 'date' ? t('ask.dateError') : undefined}
                onChange={(e) => setDate(e.currentTarget.value)}
              />
            )}
          </Section>
          <Section title={t('ask.partTitle')}>
            <SimpleGrid cols={cols} spacing="sm">
              {(['any', ...PARTS] as const).map((p) => (
                <OptionCard key={p} selected={part === p} onClick={() => setPart(p)}>
                  {PART_ICONS[p]} {t(`part.${p}`)}
                </OptionCard>
              ))}
            </SimpleGrid>
          </Section>
          <Button fullWidth onClick={next}>
            {t('ask.next')}
          </Button>
        </>
      )}

      {step === 3 && (
        <form onSubmit={(e) => void send(e)} noValidate>
          <Section title={t('ask.textTitle')} icon={look(kind).icon}>
            <Stack gap="lg">
              {onBehalf && (
                <TextInput
                  label={t('ask.nameLabel')}
                  value={forName}
                  maxLength={60}
                  dir="auto"
                  error={error === 'name' ? t('ask.nameError') : undefined}
                  onChange={(e) => setForName(e.currentTarget.value)}
                />
              )}
              <Textarea
                label={t('ask.textLabel')}
                description={t(`ask.example.${isBuiltIn(kind) ? kind : 'other'}`)}
                value={text}
                maxLength={300}
                rows={3}
                dir="auto"
                error={error === 'text' ? t('ask.textError') : undefined}
                onChange={(e) => setText(e.currentTarget.value)}
              />
              <Switch
                label={t('ask.urgent')}
                checked={urgent}
                onChange={(e) => setUrgent(e.currentTarget.checked)}
              />
              {!onBehalf && (
                <Switch
                  label={t('ask.forOther')}
                  checked={forOther}
                  onChange={(e) => setForOther(e.currentTarget.checked)}
                />
              )}
              <Alert variant="light">
                <Stack gap="xs">
                  <Text>{t('ask.privacy')}</Text>
                  <Text fw={600}>{t('ask.emergency')}</Text>
                </Stack>
              </Alert>
              <SaveFailed show={help.failed} />
              <Button type="submit" fullWidth loading={help.busy}>
                {t('ask.send')}
              </Button>
            </Stack>
          </Section>
        </form>
      )}
    </Page>
  );
}
