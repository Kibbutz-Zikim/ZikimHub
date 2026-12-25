import { useEffect, useState, type ReactNode } from 'react';
import { useAppT, useCollection, useFormat, useSettings } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Button,
  Group,
  IconBubble,
  Image,
  Skeleton,
  Stack,
  StateMessage,
  Text,
  UserText,
} from '@zikim/ui';
import {
  isPhoto,
  PHOTOS,
  type Category,
  type Photo,
  type Report,
  type Status,
  type Urgency,
} from './data';
import { useDelay, type ReportsLoad } from './hooks';
import { mapLink, type Position } from './shared-candidate/currentPosition';

export const CATEGORY_ICONS: Record<Category, string> = {
  plumbing: '🚰',
  gardening: '🌳',
  electricity: '💡',
  home: '🏠',
  communications: '📡',
};
export const URGENCY_ICONS: Record<Urgency, string> = { urgent: '🔴', normal: '🟡', low: '🟢' };
const STATUS_LOOK: Record<Status, { icon: string; color: string }> = {
  new: { icon: '✨', color: 'sunset' },
  read: { icon: '👀', color: 'zikim' },
  handled: { icon: '✅', color: 'zikim' },
  notRelevant: { icon: '➖', color: 'sand' },
};

function Tag({ icon, color, children }: { icon: string; color: string; children: string }) {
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
      {children}
    </Badge>
  );
}

export function ReportTags({ report }: { report: Report }) {
  const { t } = useAppT();
  const { icon, color } = STATUS_LOOK[report.status];
  return (
    <Group gap="xs">
      <Tag icon={icon} color={color}>
        {t(`status.${report.status}`)}
      </Tag>
      <Tag
        icon={URGENCY_ICONS[report.urgency]}
        color={report.urgency === 'urgent' ? 'red' : 'sand'}
      >
        {t(`urgency.${report.urgency}`)}
      </Tag>
    </Group>
  );
}

/** What is broken and where, at the top of a report's card. */
export function ReportTitle({ report, children }: { report: Report; children?: ReactNode }) {
  const { t } = useAppT();
  const { textSize } = useSettings();
  return (
    // Beside the icon, a long word in extra-large text would break in the middle.
    <Group gap="sm" wrap={textSize === 'xlarge' ? 'wrap' : 'nowrap'}>
      <IconBubble size="md">{CATEGORY_ICONS[report.category]}</IconBubble>
      <Stack gap={4} align="flex-start" miw={0} style={{ overflowWrap: 'anywhere' }}>
        {children}
        <Text fw={700}>{t(`category.${report.category}`)}</Text>
        <Text dir="auto">{report.location}</Text>
      </Stack>
    </Group>
  );
}

/** A labelled piece of a report. */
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

export function useMoment() {
  const format = useFormat();
  return (time: string) => {
    const date = new Date(time);
    return `${format.date(date, { day: 'numeric', month: 'long' })}, ${format.time(date)}`;
  };
}

/** Error with "Try again", then loading, then the content. */
export function Loaded({ load, children }: { load: ReportsLoad; children: () => ReactNode }) {
  const { t } = useAppT();
  const slow = useDelay(!load.ready && !load.failed);
  if (load.failed) {
    return (
      <StateMessage
        icon="🌧️"
        title={t('error.title')}
        message={t('error.message')}
        action={{ label: t('error.retry'), onClick: load.reload }}
      />
    );
  }
  if (load.ready) return children();
  return slow ? (
    <Stack gap="sm">
      <Skeleton h={96} />
      <Skeleton h={96} />
    </Stack>
  ) : null;
}

export function SomethingFailed({ text }: { text: string }) {
  return (
    <Alert color="red" variant="light" role="alert" icon={<span aria-hidden>❗</span>}>
      <Text>{text}</Text>
    </Alert>
  );
}

/** Something waiting for this person, with a button that takes them there. */
export function Notice({
  icon,
  text,
  action,
  onOpen,
}: {
  icon: string;
  text: string;
  action: string;
  onOpen: () => void;
}) {
  return (
    <Alert variant="light" color="sunset" role="status" icon={<span aria-hidden>{icon}</span>}>
      <Stack gap="sm" align="flex-start">
        <Text fw={600}>{text}</Text>
        <Button variant="light" onClick={onOpen}>
          {action}
        </Button>
      </Stack>
    </Alert>
  );
}

export function Accuracy({ position }: { position: Position }) {
  const { t } = useAppT();
  const format = useFormat();
  const distance = format.number(position.accuracy, {
    style: 'unit',
    unit: 'meter',
    unitDisplay: 'long',
  });
  return (
    <Text c="dimmed" fz="sm">
      {t('position.accuracy', { distance })}
    </Text>
  );
}

/** Opens the exact place on a map, outside the app. */
export function MapButton({ position }: { position: Position }) {
  const { t } = useAppT();
  return (
    <Button
      component="a"
      href={mapLink(position)}
      target="_blank"
      rel="noreferrer"
      variant="light"
      // The kit centres the text of a button, but not of a link that looks like one.
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
      leftSection={<span aria-hidden>📍</span>}
    >
      {t('position.openMap')}
    </Button>
  );
}

export function Description({ report }: { report: Report }) {
  return <UserText lang={report.lang}>{report.description}</UserText>;
}

type PhotoLoad = { kind: 'loading' } | { kind: 'ready'; dataUrl: string } | { kind: 'missing' };

export function ReportPhoto({ photoId }: { photoId: string }) {
  const { t } = useAppT();
  const photos = useCollection<Photo>(PHOTOS);
  const [load, setLoad] = useState<PhotoLoad>({ kind: 'loading' });
  const slow = useDelay(load.kind === 'loading');
  useEffect(() => {
    let alive = true;
    photos.get(photoId).then(
      (record) =>
        alive &&
        setLoad(
          record && isPhoto(record.data)
            ? { kind: 'ready', dataUrl: record.data.dataUrl }
            : { kind: 'missing' },
        ),
      () => alive && setLoad({ kind: 'missing' }),
    );
    return () => {
      alive = false;
    };
  }, [photos, photoId]);
  if (load.kind === 'missing') return <Text c="dimmed">{t('photo.missing')}</Text>;
  if (load.kind === 'loading') return slow ? <Skeleton h={200} /> : null;
  return <Image src={load.dataUrl} alt={t('photo.alt')} radius="md" maw="30rem" />;
}

/**
 * For fields people write in: the direction of the first letter, or the page's while there is none.
 * `dir="auto"` doesn't work here, because the kit puts it around the field and not on it.
 */
export function writing(value: string): { dir?: 'rtl' | 'ltr' } {
  const first = /\p{L}/u.exec(value)?.[0];
  return first ? { dir: /[\u0590-\u08ff]/.test(first) ? 'rtl' : 'ltr' } : {};
}
