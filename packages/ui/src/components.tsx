import type { ReactNode } from 'react';
import { Button, Card, Container, Group, Stack, Text, Title, UnstyledButton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useDirection } from '@mantine/core';
import { IconArrowLeft, IconArrowRight } from '@tabler/icons-react';

/** Standard page frame: comfortable width and spacing on phone and PC. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <Container size="md" py="lg" px="md">
      <Stack gap="lg">{children}</Stack>
    </Container>
  );
}

export interface PageHeaderProps {
  title: string;
  /** Called when the back button is pressed. Omit to hide the back button. */
  onBack?: () => void;
  /** Text for the back button; defaults to "Back" in the user's language. */
  backLabel?: string;
}

/** A page title with a labelled back button (never an icon alone, ADR 0009). */
export function PageHeader({ title, onBack, backLabel }: PageHeaderProps) {
  const { t } = useTranslation('ui');
  const { dir } = useDirection();
  const BackIcon = dir === 'rtl' ? IconArrowRight : IconArrowLeft;
  return (
    <Stack gap="xs">
      {onBack && (
        <Group>
          <Button
            variant="subtle"
            size="md"
            leftSection={<BackIcon size={22} aria-hidden />}
            onClick={onBack}
          >
            {backLabel ?? t('back')}
          </Button>
        </Group>
      )}
      <Title order={1}>{title}</Title>
    </Stack>
  );
}

export interface AppTileProps {
  icon: string;
  label: string;
  description?: string;
  onClick: () => void;
}

/** A large launcher tile: big emoji, name and short description. */
export function AppTile({ icon, label, description, onClick }: AppTileProps) {
  return (
    <UnstyledButton onClick={onClick} style={{ display: 'block', width: '100%' }}>
      <Card withBorder shadow="sm" padding="lg" radius="lg" style={{ minHeight: 140 }}>
        <Stack gap="xs" align="center" ta="center">
          <Text component="span" fz={48} lh={1} aria-hidden>
            {icon}
          </Text>
          <Text fw={600} fz="lg">
            {label}
          </Text>
          {description && (
            <Text c="dimmed" fz="sm">
              {description}
            </Text>
          )}
        </Stack>
      </Card>
    </UnstyledButton>
  );
}

export interface StateMessageProps {
  icon?: string;
  title: string;
  message?: string;
  action?: { label: string; onClick: () => void };
}

/** A friendly full-width message for empty, error or "not found" states. */
export function StateMessage({ icon, title, message, action }: StateMessageProps) {
  return (
    <Stack align="center" ta="center" gap="md" py="xl" role="status">
      {icon && (
        <Text component="span" fz={56} lh={1} aria-hidden>
          {icon}
        </Text>
      )}
      <Title order={2}>{title}</Title>
      {message && <Text c="dimmed">{message}</Text>}
      {action && <Button onClick={action.onClick}>{action.label}</Button>}
    </Stack>
  );
}
