import type { ComponentProps, ReactNode } from 'react';
import { useAppT, type AppRecord } from '@zikim/sdk';
import { Alert, Badge, Button, Skeleton, Stack, StateMessage, Text } from '@zikim/ui';
import { useDelay, useOnce } from './hooks';

type Loadable = { status: 'loading' | 'ready' | 'error'; records: AppRecord[]; reload: () => void };

/** The loading and error states around a list. A failed refresh keeps showing the old list. */
export function Loaded({ state, children }: { state: Loadable; children: ReactNode }) {
  const { t } = useAppT();
  const { status, records, reload } = state;
  // An empty list that is loaded again stays an empty list, so nothing blinks.
  const loaded = useOnce(status === 'ready');
  const nothingYet = !loaded && records.length === 0;
  const showSkeleton = useDelay(status === 'loading' && nothingYet);

  if (status === 'loading' && nothingYet) {
    return showSkeleton ? (
      <Stack gap="md">
        <Skeleton h={64} />
        <Skeleton h={64} />
      </Stack>
    ) : null;
  }
  if (status === 'error' && nothingYet) {
    return (
      <StateMessage
        icon="⚠️"
        title={t('load.errorTitle')}
        message={t('load.errorMessage')}
        action={{ label: t('load.retry'), onClick: reload }}
      />
    );
  }
  return (
    <>
      {status === 'error' && <Problem>{t('load.old')}</Problem>}
      {children}
    </>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <Alert color="red" variant="light" role="alert">
      <Text>{children}</Text>
    </Alert>
  );
}

/** What was just saved, at the top of a screen. */
export function Message({ children }: { children: string | null }) {
  return (
    children && (
      <Alert color="green" variant="light" role="status">
        <Text>{children}</Text>
      </Alert>
    )
  );
}

export function ExampleBadge() {
  const { t } = useAppT();
  return (
    <Badge variant="outline" color="sand.8" size="lg">
      {t('example')}
    </Badge>
  );
}

/** A quiet button inside a list, lined up with the text above it. */
export function RowButton(props: ComponentProps<typeof Button<'button'>>) {
  return (
    <Button
      variant="subtle"
      px="xs"
      ms="calc(var(--mantine-spacing-xs) * -1)"
      style={{ alignSelf: 'flex-start' }}
      {...props}
    />
  );
}

/** For something that takes a thing off the board. Never the button that stands out. */
export function RemoveButton(props: ComponentProps<typeof Button<'button'>>) {
  return <Button variant="default" c="red.9" {...props} />;
}

/** Who added a record. There is no name without sign-in, or once an account is deleted. */
export function useOwnerName() {
  const { t } = useAppT();
  return (record: AppRecord) => record.ownerName ?? t(record.isMine ? 'me' : 'formerMember');
}
