import { useTranslation } from 'react-i18next';
import { useSettings } from '@zikim/sdk';
import { Alert, Button, Stack, Switch, Text, TextInput } from '@zikim/ui';
import type { ChargeDetails } from './peopleApi';

/** The same rule as in the database: digits only, kept as text so "012" stays "012". */
const NUMBER = /^[0-9]{1,9}$/;

/** What the form holds; the number is only meaningful with charge approval. */
export interface ChargeDraft {
  canBeCharged: boolean;
  number: string;
  seesChargeNumbers: boolean;
}

export const NO_CHARGES: ChargeDraft = {
  canBeCharged: false,
  number: '',
  seesChargeNumbers: false,
};

export function isBadNumber(draft: ChargeDraft): boolean {
  return draft.canBeCharged && !NUMBER.test(draft.number.trim());
}

/** Without approval, a valid number is kept for later, and anything else is dropped. */
export function toDetails(draft: ChargeDraft): ChargeDetails {
  const number = draft.number.trim();
  return {
    canBeCharged: draft.canBeCharged,
    chargeNumber: NUMBER.test(number) ? number : null,
    seesChargeNumbers: draft.seesChargeNumbers,
  };
}

/** Charge approval, the number, and who may see everyone's numbers (ADR 0018). */
export function ChargeFields({
  draft,
  onChange,
  showErrors,
  isAdmin,
}: {
  draft: ChargeDraft;
  onChange: (draft: ChargeDraft) => void;
  showErrors: boolean;
  /** Hub admins always see the numbers, so there is nothing to choose. */
  isAdmin: boolean;
}) {
  const { t } = useTranslation('hub');
  return (
    <>
      <Switch
        label={t('people.charge')}
        description={t('people.chargeHint')}
        checked={draft.canBeCharged}
        onChange={(e) => onChange({ ...draft, canBeCharged: e.currentTarget.checked })}
      />
      {draft.canBeCharged && (
        <TextInput
          label={t('people.chargeNumber')}
          description={t('people.chargeNumberHint')}
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
          maxLength={9}
          value={draft.number}
          onChange={(e) => onChange({ ...draft, number: e.currentTarget.value })}
          error={showErrors && isBadNumber(draft) ? t('people.chargeNumberBad') : undefined}
          required
        />
      )}
      <Switch
        label={t('people.seesNumbers')}
        description={t(isAdmin ? 'people.seesNumbersAdmin' : 'people.seesNumbersHint')}
        checked={isAdmin || draft.seesChargeNumbers}
        disabled={isAdmin}
        onChange={(e) => onChange({ ...draft, seesChargeNumbers: e.currentTarget.checked })}
      />
    </>
  );
}

/** Asked before saving a number that someone else already has. */
export function SharedNumberQuestion({
  number,
  holders,
  name,
  busy,
  onYes,
  onNo,
}: {
  number: string;
  holders: string[];
  name: string;
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const { t } = useTranslation('hub');
  const { locale } = useSettings();
  const names = new Intl.ListFormat(locale, { type: 'conjunction' }).format(holders);
  return (
    <Stack gap="md">
      <Alert color="sunset" variant="light" role="alert" title={t('people.sharedTitle')}>
        <Text>{t('people.sharedText', { number, names, name })}</Text>
      </Alert>
      <Button type="button" loading={busy} onClick={onYes}>
        {t('people.sharedYes')}
      </Button>
      <Button type="button" variant="default" disabled={busy} onClick={onNo}>
        {t('people.sharedNo')}
      </Button>
    </Stack>
  );
}
