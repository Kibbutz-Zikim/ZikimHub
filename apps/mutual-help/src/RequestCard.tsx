import type { ReactNode } from 'react';
import { useAppT } from '@zikim/sdk';
import { Badge, Card, Group, IconBubble, Stack, Text, UserText } from '@zikim/ui';
import type { Entry } from './logic';
import { useTopicLook, useWhen } from './parts';
import type { Help } from './useHelp';

/** One request: what, when and who, with the actions for this reader below. */
export function RequestCard({
  entry,
  help,
  showName = true,
  children,
}: {
  entry: Entry;
  help: Help;
  showName?: boolean;
  children?: ReactNode;
}) {
  const { t } = useAppT();
  const when = useWhen(help.today);
  const { data, ownerName } = entry.request;
  const { icon, label } = useTopicLook(help.topics)(data.kind);
  return (
    <Card component="article" shadow="none" bg="sand.0" padding="md">
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <IconBubble>{icon}</IconBubble>
          <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
            <Group gap="xs">
              <Text fw={700} dir="auto">
                {label}
              </Text>
              {entry.urgent && <Badge color="sunset">{t('card.urgent')}</Badge>}
            </Group>
            <Text>{when(data)}</Text>
            {showName && (
              <Text c="dimmed" fz="sm">
                <bdi>{ownerName ?? t('card.formerMember')}</bdi>
              </Text>
            )}
            {data.forOther && (
              <Text c="dimmed" fz="sm">
                {data.forName ? t('card.forName', { name: data.forName }) : t('card.forOther')}
              </Text>
            )}
          </Stack>
        </Group>
        <UserText lang={data.lang}>{data.text}</UserText>
        {children}
      </Stack>
    </Card>
  );
}
