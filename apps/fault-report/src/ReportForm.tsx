import { useRef, useState, type FormEvent } from 'react';
import { useAppT, useCollection, useCurrentUser, useSettings } from '@zikim/sdk';
import {
  Alert,
  Button,
  Group,
  Image,
  OptionCard,
  Section,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
  Textarea,
  TextInput,
} from '@zikim/ui';
import { CATEGORIES, PHOTOS, REPORTS, URGENCIES, type Photo, type Report } from './data';
import { missingFields, sendReport, type Draft, type DraftField } from './logic';
import { Accuracy, CATEGORY_ICONS, SomethingFailed, URGENCY_ICONS, writing } from './parts';
import {
  currentPosition,
  type Position,
  type PositionProblem,
} from './shared-candidate/currentPosition';
import { smallPhoto } from './shared-candidate/smallPhoto';

const EMPTY: Draft = {
  category: null,
  urgency: 'normal',
  location: '',
  position: null,
  description: '',
};
const fieldId = (field: DraftField) => `fault-report-${field}`;

export function ReportForm({ onShowMine }: { onShowMine: () => void }) {
  const { t } = useAppT();
  const { locale, textSize } = useSettings();
  const me = useCurrentUser();
  const reports = useCollection<Report>(REPORTS);
  const photos = useCollection<Photo>(PHOTOS);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [photo, setPhoto] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Sending waits for these, so nothing the person added is left out. */
  const [locating, setLocating] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);

  const missing = checked ? missingFields(draft) : [];
  const problem = (field: DraftField) =>
    missing.includes(field) ? t(`form.${field}Missing`) : undefined;
  const change = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));

  async function send(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    const { category } = draft;
    const [firstMissing] = missingFields(draft);
    if (firstMissing || !category) {
      const field = document.getElementById(fieldId(firstMissing ?? 'category'));
      (field?.querySelector('button') ?? field)?.focus();
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await sendReport(reports, photos, { ...draft, category }, photo, locale);
      setSent(true);
      setDraft(EMPTY);
      setPhoto(null);
      setChecked(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <Stack gap="xs" align="center">
        <StateMessage
          icon="✅"
          title={t('sent.title')}
          message={t('sent.message')}
          action={{ label: t('sent.showMine'), onClick: onShowMine }}
        />
        <Button variant="subtle" onClick={() => setSent(false)}>
          {t('sent.another')}
        </Button>
      </Stack>
    );
  }

  return (
    <Section title={t('form.title')} icon="✏️">
      <form onSubmit={(e) => void send(e)} noValidate>
        <Stack gap="xl">
          <Stack gap="sm" role="group" aria-labelledby="fault-report-category-label">
            <Text fw={600} id="fault-report-category-label">
              {t('form.category')}
            </Text>
            <SimpleGrid
              cols={{ base: textSize === 'xlarge' ? 1 : 2, sm: 3 }}
              id={fieldId('category')}
            >
              {CATEGORIES.map((category) => (
                <OptionCard
                  key={category}
                  selected={draft.category === category}
                  onClick={() => change({ category })}
                >
                  <Text ta="center">
                    <span aria-hidden>{CATEGORY_ICONS[category]} </span>
                    {t(`category.${category}`)}
                  </Text>
                </OptionCard>
              ))}
            </SimpleGrid>
            {problem('category') && (
              <Text c="red.9" fz="sm" role="alert">
                {problem('category')}
              </Text>
            )}
          </Stack>

          <Stack gap="sm">
            <TextInput
              id={fieldId('location')}
              label={t('form.location')}
              description={t('form.locationHint')}
              value={draft.location}
              maxLength={200}
              error={problem('location')}
              {...writing(draft.location)}
              onChange={(e) => change({ location: e.currentTarget.value })}
            />
            <PositionField
              position={draft.position}
              onChange={(position) => change({ position })}
              busy={locating}
              onBusy={setLocating}
            />
          </Stack>

          <Textarea
            id={fieldId('description')}
            label={t('form.description')}
            description={t('form.descriptionHint')}
            value={draft.description}
            maxLength={2000}
            autosize
            minRows={3}
            error={problem('description')}
            {...writing(draft.description)}
            onChange={(e) => change({ description: e.currentTarget.value })}
          />

          <PhotoField
            photo={photo}
            onChange={setPhoto}
            busy={preparingPhoto}
            onBusy={setPreparingPhoto}
          />

          <Stack gap="sm" role="group" aria-labelledby="fault-report-urgency-label">
            <Text fw={600} id="fault-report-urgency-label">
              {t('form.urgency')}
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              {URGENCIES.map((urgency) => (
                <OptionCard
                  key={urgency}
                  selected={draft.urgency === urgency}
                  onClick={() => change({ urgency })}
                >
                  <Text ta="center">
                    <span aria-hidden>{URGENCY_ICONS[urgency]} </span>
                    {t(`urgency.${urgency}`)}
                  </Text>
                </OptionCard>
              ))}
            </SimpleGrid>
            {draft.urgency === 'urgent' && (
              <Alert color="red" variant="light" role="status" icon={<span aria-hidden>❗</span>}>
                <Text>{t('form.danger')}</Text>
              </Alert>
            )}
          </Stack>

          <div>
            <Text fw={600}>{t('form.phone')}</Text>
            <Text c="dimmed">{t(me?.hasPhone ? 'form.phoneFromProfile' : 'form.phoneNone')}</Text>
          </div>

          {failed && <SomethingFailed text={t('form.failed')} />}
          <Button type="submit" loading={busy || locating || preparingPhoto}>
            {t('form.send')}
          </Button>
        </Stack>
      </form>
    </Section>
  );
}

/** Optional: attaches where the resident is standing now. Asked for only when they press the button. */
function PositionField({
  position,
  onChange,
  busy,
  onBusy,
}: {
  position: Position | null;
  onChange: (position: Position | null) => void;
  busy: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useAppT();
  const [problem, setProblem] = useState<PositionProblem | null>(null);

  async function locate() {
    onBusy(true);
    setProblem(null);
    const result = await currentPosition();
    if (typeof result === 'string') setProblem(result);
    else onChange(result);
    onBusy(false);
  }

  return (
    <Stack gap="xs" align="flex-start">
      {position ? (
        <div role="status">
          <Text fw={600}>
            <span aria-hidden>📍 </span>
            {t('position.added')}
          </Text>
          <Accuracy position={position} />
        </div>
      ) : (
        <Text c="dimmed" fz="sm">
          {t('position.hint')}
        </Text>
      )}
      <Group gap="sm">
        <Button variant="light" loading={busy} onClick={() => void locate()}>
          {t(position ? 'position.again' : 'position.add')}
        </Button>
        {position && (
          <Button variant="subtle" disabled={busy} onClick={() => onChange(null)}>
            {t('position.remove')}
          </Button>
        )}
      </Group>
      {problem && <SomethingFailed text={t(`position.${problem}`)} />}
    </Stack>
  );
}

function PhotoField({
  photo,
  onChange,
  busy,
  onBusy,
}: {
  photo: string | null;
  onChange: (photo: string | null) => void;
  busy: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useAppT();
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);

  async function choose(file: File | undefined) {
    if (!file) return;
    onBusy(true);
    setFailed(false);
    try {
      onChange(await smallPhoto(file));
    } catch {
      setFailed(true);
    } finally {
      onBusy(false);
      if (input.current) input.current.value = ''; // so the same file can be chosen again
    }
  }

  return (
    <Stack gap="sm" align="flex-start">
      <div>
        <Text fw={600}>{t('photo.label')}</Text>
        <Text c="dimmed" fz="sm">
          {t('photo.hint')}
        </Text>
      </div>
      {photo && <Image src={photo} alt={t('photo.alt')} radius="md" maw="20rem" />}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={t('photo.label')}
        onChange={(e) => void choose(e.currentTarget.files?.[0])}
      />
      <Group gap="sm">
        <Button variant="light" loading={busy} onClick={() => input.current?.click()}>
          {t(photo ? 'photo.replace' : 'photo.add')}
        </Button>
        {photo && (
          <Button variant="subtle" disabled={busy} onClick={() => onChange(null)}>
            {t('photo.remove')}
          </Button>
        )}
      </Group>
      {failed && <SomethingFailed text={t('photo.failed')} />}
    </Stack>
  );
}
