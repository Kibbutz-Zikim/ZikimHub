import { useAppT, useCollection, useSettings, type AppRecord } from '@zikim/sdk';
import { Section, Textarea, TextInput } from '@zikim/ui';
import { LIMITS, NOTICES, hasContactDetails, type Notice } from './data';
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
import { useNow, useSaving } from './hooks';
import { addDays, isDay } from './time';

export function NoticeForm({
  frame,
  record,
  onDone,
}: {
  frame: FormFrame;
  record?: AppRecord<Notice>;
  onDone: (message: string) => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const now = useNow();
  const notices = useCollection<Notice>(NOTICES);
  const { busy, failed, run } = useSaving();
  const { draft, change, edited } = useDraft<Notice>(
    () =>
      record?.data ?? {
        title: '',
        details: '',
        until: addDays(now.day, 7),
        important: false,
        lang: locale,
        example: false,
      },
  );
  const notice = { ...draft, title: draft.title.trim(), details: draft.details.trim() };

  function check(): Errors {
    const found: Errors = {};
    if (!notice.title) found['notice-title'] = t('form.titleMissing');
    else if (hasContactDetails(notice.title)) found['notice-title'] = t('form.noContact');
    if (hasContactDetails(notice.details)) found['notice-details'] = t('form.noContact');
    if (!isDay(notice.until)) found['notice-until'] = t('form.dayMissing');
    else if (notice.until < now.day) found['notice-until'] = t('form.dayPassed');
    return found;
  }
  const { errors, passes } = useErrors(check());

  async function save() {
    if (!passes()) return;
    const saved = await run(() =>
      record ? notices.update(record.id, notice) : notices.add(notice),
    );
    if (saved) onDone(t(record ? 'saved.changed' : 'saved.notice'));
  }

  return (
    <FormScreen
      title={t(record ? 'noticeForm.edit' : 'noticeForm.new')}
      saveLabel={t(record ? 'form.save' : 'noticeForm.publish')}
      frame={frame}
      edited={edited}
      busy={busy}
      failed={failed}
      onSave={() => void save()}
      after={
        record && (
          <RemoveSection
            name={record.data.title}
            busy={busy}
            onRemove={() =>
              void run(() => notices.remove(record.id)).then(
                (ok) => ok && onDone(t('saved.removed')),
              )
            }
          />
        )
      }
    >
      <Section title={t('noticeForm.what')} icon="📣">
        <TextInput
          id="notice-title"
          label={t('noticeForm.title')}
          error={errors['notice-title']}
          maxLength={LIMITS.title}
          {...textField(draft.title)}
          onChange={(e) => change({ title: e.currentTarget.value })}
        />
        <Textarea
          id="notice-details"
          label={t('noticeForm.details')}
          description={t('form.noContactHelp')}
          error={errors['notice-details']}
          maxLength={LIMITS.details}
          rows={4}
          {...textField(draft.details)}
          onChange={(e) => change({ details: e.currentTarget.value })}
        />
        <TextInput
          id="notice-until"
          type="date"
          label={t('noticeForm.until')}
          description={t('noticeForm.untilHelp')}
          value={draft.until}
          error={errors['notice-until']}
          {...FIELD}
          onChange={(e) => change({ until: e.currentTarget.value })}
        />
        <TickBox
          label={t('noticeForm.important')}
          checked={draft.important}
          onChange={(e) => change({ important: e.currentTarget.checked })}
        />
      </Section>
    </FormScreen>
  );
}
