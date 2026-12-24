import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import { Button, Checkbox, Group, Modal, Page, PageHeader, Section, Stack, Text } from '@zikim/ui';
import { Problem, RemoveButton } from './parts';

/** What's wrong with each field, in words, from the top of the form down. The keys are the inputs' ids. */
export type Errors = Record<string, string>;

/** Moves to the first field that needs fixing, so nobody has to hunt for it. */
function focusFirst(errors: Errors): void {
  document.getElementById(Object.keys(errors)[0] ?? '')?.focus();
}

/** What is being filled in, and whether anything was changed yet. */
export function useDraft<T extends object>(start: () => T) {
  const [draft, setDraft] = useState(start);
  const [edited, setEdited] = useState(false);
  const change = (changes: Partial<T>) => {
    setDraft((old) => ({ ...old, ...changes }));
    setEdited(true);
  };
  return { draft, change, edited };
}

/**
 * What to show next to the fields: nothing until someone tries to save, and from then on what is still
 * wrong, so that a message goes away as soon as it is fixed.
 */
export function useErrors(current: Errors) {
  const [tried, setTried] = useState(false);
  /** Whether everything is right. If not, it moves to the first field that isn't. */
  const passes = () => {
    setTried(true);
    focusFirst(current);
    return Object.keys(current).length === 0;
  };
  return { errors: tried ? current : {}, passes };
}

/** The kit's own red for error messages is too pale to read easily. */
export const FIELD = { errorProps: { c: 'red.9' } } as const;
/**
 * For fields where people write: Hebrew runs right-to-left and Spanish left-to-right as they type. An empty
 * field follows the app's language, because "auto" would put the cursor on the left in Hebrew too.
 * A plain `dir="auto"` lands on the field's wrapper, where it has no effect on the text.
 */
export const textField = (value: string) => ({
  ...FIELD,
  value,
  attributes: { input: value ? { dir: 'auto' } : {} },
});

/** Choices to pick by pressing a card: fewer beside each other when the text is large. */
export function useCardColumns() {
  return useSettings().textSize === 'xlarge' ? { base: 1, sm: 2 } : { base: 2, sm: 4 };
}

/** A checkbox whose whole row can be pressed, 48 pixels high. */
export function TickBox(props: ComponentProps<typeof Checkbox>) {
  const row = { minHeight: 48, display: 'flex', alignItems: 'center' };
  return (
    <Checkbox
      {...props}
      styles={{ body: { alignItems: 'center' }, label: row, description: { marginTop: 0 } }}
    />
  );
}

/** What every form gets from the board. */
export type FormFrame = {
  onBack: () => void;
  /** Where the back button goes; just "Back" when left out. */
  backLabel?: string;
  /** Whether there is something here that would be lost by leaving. */
  onEdited: (edited: boolean) => void;
};

/** The frame of every form: title, back, fields, what went wrong, and one save button. */
export function FormScreen({
  frame: { onBack, backLabel, onEdited },
  title,
  description,
  saveLabel,
  edited,
  busy,
  failed,
  onSave,
  children,
  after,
}: {
  frame: FormFrame;
  title: string;
  description?: string;
  saveLabel: string;
  edited: boolean;
  busy: boolean;
  failed: boolean;
  onSave: () => void;
  children: ReactNode;
  after?: ReactNode;
}) {
  const { t } = useAppT();
  useEffect(() => {
    onEdited(edited);
    return () => onEdited(false);
  }, [edited, onEdited]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onSave();
  };
  return (
    <Page>
      <PageHeader title={title} description={description} onBack={onBack} backLabel={backLabel} />
      <form onSubmit={submit} noValidate>
        <Stack gap="xl">
          {children}
          {failed && <Problem>{t('saveFailed')}</Problem>}
          <Button type="submit" loading={busy}>
            {saveLabel}
          </Button>
        </Stack>
      </form>
      {after}
    </Page>
  );
}

/** Removing for good: asks once, naming the thing. */
export function RemoveSection({
  title,
  name,
  busy,
  onRemove,
  children,
  warning,
}: {
  /** Just "Delete" when left out. */
  title?: string;
  name: string;
  busy: boolean;
  onRemove: () => void;
  children?: ReactNode;
  /** Something to know before confirming. */
  warning?: ReactNode;
}) {
  const { t } = useAppT();
  const [asking, setAsking] = useState(false);
  return (
    <Section title={title ?? t('remove.title')} icon="🗑️">
      {children}
      <RemoveButton disabled={busy} onClick={() => setAsking(true)}>
        {t('remove.button')}
      </RemoveButton>
      <Modal opened={asking} onClose={() => setAsking(false)} title={t('remove.askTitle')}>
        <Stack gap="lg">
          <Text dir="auto" fw={600}>
            {name}
          </Text>
          {warning}
          <Text>{t('remove.ask')}</Text>
          <Group>
            <Button color="red.9" loading={busy} onClick={onRemove}>
              {t('remove.confirm')}
            </Button>
            <Button variant="default" onClick={() => setAsking(false)}>
              {t('remove.keep')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Section>
  );
}
