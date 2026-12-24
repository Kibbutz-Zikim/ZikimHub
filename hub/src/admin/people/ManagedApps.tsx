import { useContext, useState } from 'react';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '@zikim/sdk';
import { Button, Checkbox, Stack, Text } from '@zikim/ui';
import { AllAppsContext } from '../../apps/appsContext';

/**
 * Which of the hub's apps this person is the admin of (ADR 0006). Closed at first: most people
 * manage none. Rights to an app that isn't in this build stay as they are.
 */
export function ManagedApps({
  slugs,
  onChange,
}: {
  slugs: string[];
  onChange: (slugs: string[]) => void;
}) {
  const { t } = useTranslation('hub');
  const { locale } = useSettings();
  const apps = useContext(AllAppsContext).filter((app) => app.audience !== 'hubAdmins');
  const [open, setOpen] = useState(false);

  if (apps.length === 0) return null;
  const chosen = apps.filter(({ manifest }) => slugs.includes(manifest.slug));
  const title = t('people.apps');

  return (
    <Stack gap="xs">
      <Button
        type="button"
        variant="light"
        fullWidth
        justify="space-between"
        styles={{ label: { textAlign: 'start' } }}
        aria-expanded={open}
        aria-controls="managed-apps"
        rightSection={
          open ? <IconChevronUp size={20} aria-hidden /> : <IconChevronDown size={20} aria-hidden />
        }
        onClick={() => setOpen(!open)}
      >
        {chosen.length > 0 ? `${title} (${chosen.length})` : title}
      </Button>
      <Stack id="managed-apps" gap={0} role="group" aria-label={title} hidden={!open}>
        {open && (
          <>
            <Text c="dimmed" fz="sm">
              {t('people.appsHint')}
            </Text>
            {apps.map(({ manifest }) => (
              <Checkbox
                key={manifest.slug}
                label={`${manifest.icon} ${manifest.name[locale]}`}
                // The whole row is the touch target, at least 48 px tall.
                styles={{ body: { alignItems: 'center' }, label: { paddingBlock: 12 } }}
                checked={slugs.includes(manifest.slug)}
                onChange={(e) =>
                  onChange(
                    e.currentTarget.checked
                      ? [...slugs, manifest.slug]
                      : slugs.filter((slug) => slug !== manifest.slug),
                  )
                }
              />
            ))}
          </>
        )}
      </Stack>
    </Stack>
  );
}
