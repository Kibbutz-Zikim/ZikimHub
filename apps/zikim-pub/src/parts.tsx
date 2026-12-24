/** Small pieces shared by the pub's screens. */
import { useCallback, useEffect, useState } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import { Alert, Badge, Skeleton, Stack, StateMessage, Text } from '@zikim/ui';
import type { Customer } from './logic';

export function useMoney() {
  const format = useFormat();
  return (agorot: number) => format.number(agorot / 100, { style: 'currency', currency: 'ILS' });
}

/** Runs one save at a time and remembers whether it failed. */
export function useSaving() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(false);
    try {
      await work();
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, failed, run };
}

/** Keeps a name in its own direction inside a sentence, e.g. a Latin name in a Hebrew one. */
export const isolate = (name: string) => `\u2068${name}\u2069`;

/** A customer's name for a list to choose from, with their code if someone else has the same name. */
export function useCustomerLabel() {
  const { t } = useAppT();
  return ({ name, code }: Pick<Customer, 'name' | 'code'>) =>
    code ? t('customers.withCode', { name, code }) : name;
}

/** Always reads "18+", also in Hebrew. */
export function AdultsBadge() {
  const { t } = useAppT();
  return (
    <Badge variant="light" color="sunset">
      <bdi dir="ltr">{t('products.adultsBadge')}</bdi>
    </Badge>
  );
}

export function SaveFailed() {
  const { t } = useAppT();
  return (
    <Alert color="red" variant="light" role="alert">
      <Text>{t('common.saveFailed')}</Text>
    </Alert>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useAppT();
  return (
    <StateMessage
      icon="⚠️"
      title={t('common.loadFailed')}
      message={t('common.loadFailedHint')}
      action={{ label: t('common.retry'), onClick: onRetry }}
    />
  );
}

/** Grey rows, only after 300 ms so quick loads don't flicker. */
export function LoadingRows() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 300);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return (
    <Stack gap="sm">
      <Skeleton h={72} />
      <Skeleton h={72} />
      <Skeleton h={72} />
    </Stack>
  );
}

/** Said to a pub admin who may not see the hub's list of people. */
export function HubListClosed() {
  const { t } = useAppT();
  return (
    <Alert color="blue" variant="light" title={t('customers.hubClosed')}>
      <Text>{t('customers.hubClosedHint')}</Text>
    </Alert>
  );
}

/** Said when a list reached the most the SDK returns, so nothing goes missing silently. */
export function ListIsFull() {
  const { t } = useAppT();
  return (
    <Alert color="yellow" variant="light">
      <Text>{t('common.listFull')}</Text>
    </Alert>
  );
}
