import { useAppT } from '@zikim/sdk';
import { Button, Group, Text } from '@zikim/ui';
import { MAX_PEOPLE } from './data';

/** How many people are coming, one press at a time. */
export function People({
  value,
  disabled = false,
  onChange,
}: {
  value: number;
  disabled?: boolean;
  onChange: (people: number) => void;
}) {
  const { t } = useAppT();
  return (
    <Group gap="sm" wrap="nowrap" role="group" aria-label={t('signup.howMany')}>
      <Button
        variant="default"
        fz="xl"
        aria-label={t('signup.fewer')}
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </Button>
      <Text fw={600} fz="lg" miw="4.5rem" ta="center" aria-live="polite">
        {t('signup.people', { count: value })}
      </Text>
      <Button
        variant="default"
        fz="xl"
        aria-label={t('signup.more')}
        disabled={disabled || value >= MAX_PEOPLE}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
    </Group>
  );
}
