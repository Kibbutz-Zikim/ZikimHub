import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconShare2 } from '@tabler/icons-react';
import { Button, Card, Group, IconBubble, Stack, Text, Title } from '@zikim/ui';
import { bannerDismissed, dismissBanner, installApp, useInstallState } from './installPrompt';

/**
 * "Put the hub on your home screen", shown on the home and sign-in screens to anyone who hasn't
 * installed it: one tap on Android and computers, the single Share-menu step on iPhone. Opening a
 * shared install link (the QR code) shows it even after "Not now".
 */
export function InstallBanner() {
  const { t } = useTranslation('hub');
  const state = useInstallState();
  const [hidden, setHidden] = useState(bannerDismissed);
  const [busy, setBusy] = useState(false);

  if (hidden || state === 'installed' || state === 'unavailable') return null;

  return (
    <Card>
      <Stack gap="md">
        <Group gap="md" wrap="nowrap" align="center">
          <IconBubble size="md" color="sea">
            📲
          </IconBubble>
          <Stack gap={2} miw={0}>
            <Title order={2} fz="lg">
              {t('install.bannerTitle')}
            </Title>
            <Text c="dimmed" fz="sm">
              {t('install.bannerHint')}
            </Text>
          </Stack>
        </Group>

        {state === 'available' && (
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await installApp();
              setBusy(false);
            }}
          >
            {t('install.button')}
          </Button>
        )}
        {state === 'apple' && (
          <Text fw={600}>
            {t('install.appleShort1')}{' '}
            <IconShare2
              size={22}
              aria-label={t('install.shareIcon')}
              style={{ verticalAlign: 'text-bottom' }}
            />{' '}
            {t('install.appleShort2')}
          </Text>
        )}
        {state === 'appleOtherBrowser' && <Text fw={600}>{t('install.openInSafari')}</Text>}

        <Button
          variant="subtle"
          onClick={() => {
            dismissBanner();
            setHidden(true);
          }}
        >
          {t('install.notNow')}
        </Button>
      </Stack>
    </Card>
  );
}
