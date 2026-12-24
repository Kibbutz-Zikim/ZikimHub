import { useState, type ReactNode } from 'react';
import { useAppT } from '@zikim/sdk';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  Modal,
  Skeleton,
  Stack,
  StateMessage,
  Text,
  UserText,
} from '@zikim/ui';
import type { Refusal } from './actions';
import type { Booking, Service } from './data';
import { useDelay, useWhen, type Load } from './hooks';
import { isExpired } from './rules';
import { nowInIsrael } from './time';

const STATUS = {
  pending: { icon: '⏳', color: 'sunset' },
  expired: { icon: '⌛', color: 'sand' },
  approved: { icon: '✅', color: 'zikim' },
  rejected: { icon: '🚫', color: 'sand' },
  cancelled: { icon: '✖️', color: 'sand' },
} as const;

export function StatusBadge({ booking }: { booking: Booking }) {
  const { t } = useAppT();
  const shown = isExpired(booking, nowInIsrael()) ? 'expired' : booking.status;
  const { icon, color } = STATUS[shown];
  return (
    <Badge
      variant="light"
      color={color}
      size="lg"
      h="auto"
      py={4}
      leftSection={<span aria-hidden>{icon}</span>}
      styles={{ label: { whiteSpace: 'normal' } }}
    >
      {t(`status.${shown}`)}
    </Badge>
  );
}

/** The date in bold and the hours below it. */
export function When({ start, end }: { start: string; end: string }) {
  const when = useWhen();
  return (
    <div>
      <Text fw={600}>{when.day(start)}</Text>
      <Text>{when.hours({ start, end })}</Text>
    </div>
  );
}

/** Tells the person that the manager moved their booking, and from when. */
export function MovedNotice({ booking }: { booking: Booking }) {
  const { t } = useAppT();
  const when = useWhen();
  if (!booking.previousStart || !booking.previousEnd) return null;
  return (
    <Alert variant="light" color="sunset" icon={<span aria-hidden>🔁</span>}>
      <Text>
        {t('moved', {
          date: when.day(booking.previousStart),
          hours: when.hours({ start: booking.previousStart, end: booking.previousEnd }),
        })}
      </Text>
    </Alert>
  );
}

export function RefusalAlert({ refusal }: { refusal: Refusal | null }) {
  const { t } = useAppT();
  if (!refusal) return null;
  const key = refusal.reason === 'time' ? `time.${refusal.problem}` : refusal.reason;
  return (
    <Alert {...REVEAL} color="red" variant="light" role="alert" icon={<span aria-hidden>❗</span>}>
      <Text>{t(`refusal.${key}`)}</Text>
    </Alert>
  );
}

/** Brings something that just appeared into view. For `ref`; it stays clear of the hub's header. */
export function reveal(element: HTMLElement | null) {
  element?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
}
export const REVEAL = { ref: reveal, style: { scrollMarginBlock: '6rem' } };

/** On a phone the calendar uses the card's side padding too, so "Fechado" fits in a day. */
export const CALENDAR_MARGIN = { base: '-0.9rem', sm: 0 };

/**
 * For fields people write in: the direction of the first letter, or the page's while there is none.
 * `dir="auto"` doesn't work here, because the kit puts it around the field and not on it.
 */
export function writing(value: string): { dir?: 'rtl' | 'ltr' } {
  const first = /\p{L}/u.exec(value)?.[0];
  return first ? { dir: /[\u0590-\u08ff]/.test(first) ? 'rtl' : 'ltr' } : {};
}

/** A labelled line of a booking or a summary. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text c="dimmed" fz="sm">
        {label}
      </Text>
      {typeof children === 'string' ? <Text>{children}</Text> : children}
    </div>
  );
}

/** Numbers read left to right in every language. Tapping one calls it. */
export function Phone({ number }: { number: string }) {
  return (
    <Anchor href={`tel:${number.replace(/[^\d+]/g, '')}`} fw={600} style={{ alignSelf: 'start' }}>
      <bdi dir="ltr">{number}</bdi>
    </Anchor>
  );
}

/** Loading, then an error with "Try again", then the content. */
export function Loaded<T>({ load, children }: { load: Load<T>; children: (data: T) => ReactNode }) {
  const { t } = useAppT();
  const slow = useDelay(load.status === 'loading' && load.data === null);
  if (load.data !== null && load.status !== 'error') return children(load.data);
  if (load.status === 'error') {
    return (
      <StateMessage
        icon="🌧️"
        title={t('error.title')}
        message={t('error.message')}
        action={{ label: t('error.retry'), onClick: load.reload }}
      />
    );
  }
  return slow ? (
    <Stack gap="sm">
      <Skeleton h={72} />
      <Skeleton h={72} />
      <Skeleton h={72} />
    </Stack>
  ) : null;
}

/** What the manager wrote for whoever books: rules, equipment, key, cost and more. */
export function ServiceInfo({ service }: { service: Service }) {
  const { t } = useAppT();
  const texts = [
    ['rules', service.rulesText],
    ['equipment', service.equipmentText],
    ['key', service.keyText],
    ['cost', service.costText],
    ['more', service.moreText],
  ] as const;
  return (
    <Stack gap="md">
      {texts
        .filter(([, text]) => text.trim())
        .map(([key, text]) => (
          <div key={key}>
            <Text fw={600}>{t(`info.${key}`)}</Text>
            <UserText lang={service.lang}>{text}</UserText>
          </div>
        ))}
    </Stack>
  );
}

/** A second question before something that can't be undone. */
export function ConfirmButton({
  label,
  about,
  title,
  message,
  keep,
  disabled,
  onConfirm,
}: {
  label: string;
  /** What it is for, when several buttons on the screen say the same. */
  about?: string;
  title: string;
  message: ReactNode;
  /** The button that changes nothing, e.g. "Keep the booking". */
  keep: string;
  disabled?: boolean;
  onConfirm: () => Promise<void>;
}) {
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    await onConfirm();
    setBusy(false);
    setOpened(false);
  }
  return (
    <>
      <Button
        variant="light"
        color="red"
        disabled={disabled}
        aria-label={about && `${label}: ${about}`}
        onClick={() => setOpened(true)}
      >
        {label}
      </Button>
      <Modal opened={opened} onClose={() => setOpened(false)} title={title}>
        <Stack gap="lg">
          {message}
          <Group gap="sm">
            <Button color="red" loading={busy} onClick={() => void confirm()}>
              {label}
            </Button>
            <Button variant="default" disabled={busy} onClick={() => setOpened(false)}>
              {keep}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

/** Keeps a name in one piece inside a sentence of the other direction. */
export const isolate = (name: string): string => `\u2068${name}\u2069`;
