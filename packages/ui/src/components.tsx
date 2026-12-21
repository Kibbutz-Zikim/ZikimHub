import type { ReactNode } from 'react';
import {
  Box,
  Button,
  Card,
  Container,
  Group,
  Stack,
  Text,
  Title,
  UnstyledButton,
  useDirection,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { IconArrowLeft, IconArrowRight, IconCheck } from '@tabler/icons-react';

/** Standard page frame: comfortable width and spacing on phone and PC. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <Container size="md" py="lg" px="md">
      <Stack gap="xl">{children}</Stack>
    </Container>
  );
}

export interface PageHeaderProps {
  title: string;
  /** One short line under the title, in dimmed text. */
  description?: string;
  /** Called when the back button is pressed. Omit to hide the back button. */
  onBack?: () => void;
  /** Text for the back button; defaults to "Back" in the user's language. */
  backLabel?: string;
}

/** A page title with a labelled back button (never an icon alone, ADR 0009). */
export function PageHeader({ title, description, onBack, backLabel }: PageHeaderProps) {
  const { t } = useTranslation('ui');
  const { dir } = useDirection();
  const BackIcon = dir === 'rtl' ? IconArrowRight : IconArrowLeft;
  return (
    <Stack gap="xs">
      {onBack && (
        <Group>
          <Button
            variant="subtle"
            ms="calc(var(--mantine-spacing-md) * -1)"
            leftSection={<BackIcon size={22} aria-hidden />}
            onClick={onBack}
          >
            {backLabel ?? t('back')}
          </Button>
        </Group>
      )}
      <Title order={1}>{title}</Title>
      {description && <Text c="dimmed">{description}</Text>}
    </Stack>
  );
}

const BUBBLE_SIZE = { md: '3rem', lg: '4rem', xl: '5.5rem' } as const;
const BUBBLE_EMOJI_SIZE = { md: '1.5rem', lg: '2.25rem', xl: '3rem' } as const;
const BUBBLE_COLORS = {
  sand: { bg: 'var(--mantine-color-sand-1)', fg: 'var(--mantine-color-sand-8)' },
  sea: { bg: 'var(--mantine-color-zikim-0)', fg: 'var(--mantine-color-zikim-7)' },
  sunset: { bg: 'var(--mantine-color-sunset-0)', fg: 'var(--mantine-color-sunset-7)' },
} as const;

export interface IconBubbleProps {
  /** An emoji or an icon element. Always decorative: put the meaning in nearby text. */
  children: ReactNode;
  size?: keyof typeof BUBBLE_SIZE;
  color?: keyof typeof BUBBLE_COLORS;
}

/** A soft tinted circle that makes emoji and icons look like one consistent set. */
export function IconBubble({ children, size = 'lg', color = 'sand' }: IconBubbleProps) {
  const colors = BUBBLE_COLORS[color];
  return (
    <Box
      component="span"
      className="zikim-bubble"
      aria-hidden
      style={{
        width: BUBBLE_SIZE[size],
        height: BUBBLE_SIZE[size],
        fontSize: BUBBLE_EMOJI_SIZE[size],
        background: colors.bg,
        color: colors.fg,
      }}
    >
      {children}
    </Box>
  );
}

export interface AppTileProps {
  icon: string;
  label: string;
  description?: string;
  onClick: () => void;
}

/** A large launcher tile: emoji in a bubble, name and short description. */
export function AppTile({ icon, label, description, onClick }: AppTileProps) {
  return (
    <UnstyledButton onClick={onClick} className="zikim-tile">
      <IconBubble size="lg">{icon}</IconBubble>
      <Text fw={600} fz="lg" lh={1.3}>
        {label}
      </Text>
      {description && (
        <Text c="dimmed" fz="sm" lh={1.4}>
          {description}
        </Text>
      )}
    </UnstyledButton>
  );
}

export interface HeroProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

/** The friendly sea-coloured band at the top of a main screen. */
export function Hero({ title, subtitle, children }: HeroProps) {
  return (
    <Box component="section" className="zikim-hero">
      <span className="zikim-hero__sun" aria-hidden />
      <svg
        className="zikim-hero__waves"
        viewBox="0 0 1200 40"
        preserveAspectRatio="none"
        aria-hidden
        focusable="false"
      >
        <path
          d="M0 22 C150 4 300 4 450 20 S750 38 900 22 S1100 6 1200 18 V40 H0 Z"
          fill="rgba(255,255,255,0.12)"
        />
        <path
          d="M0 30 C200 16 350 18 500 28 S800 40 950 30 S1120 20 1200 28 V40 H0 Z"
          fill="rgba(255,255,255,0.18)"
        />
      </svg>
      <Stack gap="xs">
        <Title order={1} c="white">
          {title}
        </Title>
        {subtitle && (
          <Text c="white" fz="lg">
            {subtitle}
          </Text>
        )}
        {children}
      </Stack>
    </Box>
  );
}

export interface SectionProps {
  title: string;
  description?: string;
  /** Shown in a bubble next to the title: an emoji in sub-apps (hub code may pass an icon element). */
  icon?: ReactNode;
  children: ReactNode;
  /** Id for the heading, so a group of controls inside can use aria-labelledby. */
  titleId?: string;
}

/** A titled card that groups related content or settings. */
export function Section({ title, description, icon, children, titleId }: SectionProps) {
  return (
    <Card>
      <Stack gap="lg">
        <Group gap="md" wrap="nowrap" align="center">
          {icon && (
            <IconBubble size="md" color="sea">
              {icon}
            </IconBubble>
          )}
          {/* minWidth 0 lets the text shrink beside the icon; a single long word (a code name in
              Portuguese at extra-large text) then breaks instead of being cut off. */}
          <Stack gap={2} miw={0} style={{ overflowWrap: 'break-word' }}>
            <Title order={2} id={titleId}>
              {title}
            </Title>
            {description && (
              <Text c="dimmed" fz="sm">
                {description}
              </Text>
            )}
          </Stack>
        </Group>
        {children}
      </Stack>
    </Card>
  );
}

export interface OptionCardProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Language of the label, when it differs from the page (e.g. language names). */
  lang?: string;
}

/**
 * A big, selectable option for choices that are easier to understand when you can see them
 * (language, text size, contrast). Announced as a toggle button with its pressed state.
 */
export function OptionCard({ selected, onClick, children, lang }: OptionCardProps) {
  return (
    <UnstyledButton
      className="zikim-option"
      data-selected={selected || undefined}
      aria-pressed={selected}
      onClick={onClick}
      lang={lang}
    >
      {selected && (
        <span className="zikim-option__check" aria-hidden>
          <IconCheck size={16} stroke={3} />
        </span>
      )}
      {children}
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
      {icon && <IconBubble size="xl">{icon}</IconBubble>}
      <Title order={2}>{title}</Title>
      {message && (
        <Text c="dimmed" maw="28rem">
          {message}
        </Text>
      )}
      {action && <Button onClick={action.onClick}>{action.label}</Button>}
    </Stack>
  );
}
