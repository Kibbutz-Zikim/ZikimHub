import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { IconDeviceMobile } from '@tabler/icons-react';
import { Box, Button, Center, List, Section, Stack, Text } from '@zikim/ui';
import { installApp, installLink, useInstallState } from './installPrompt';

/**
 * Settings: install on this device (where possible) and a QR code that opens the hub on another
 * phone with the install banner showing, so neighbours can help each other in seconds.
 */
export function InstallSection() {
  const { t } = useTranslation('hub');
  const state = useInstallState();
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = installLink();

  useEffect(() => {
    let alive = true;
    QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(
      (svg) => alive && setQr(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
      () => alive && setQr(null),
    );
    return () => {
      alive = false;
    };
  }, [link]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 4000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Section
      title={t('install.title')}
      description={t('install.hint')}
      icon={<IconDeviceMobile size={26} />}
    >
      <Stack gap="lg">
        {state === 'installed' && <Text>{t('install.alreadyInstalled')}</Text>}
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
          <Box>
            <Text mb="sm">{t('install.appleIntro')}</Text>
            <List type="ordered" spacing="xs">
              <List.Item>{t('install.appleStep1')}</List.Item>
              <List.Item>{t('install.appleStep2')}</List.Item>
              <List.Item>{t('install.appleStep3')}</List.Item>
            </List>
          </Box>
        )}
        {state === 'appleOtherBrowser' && <Text fw={600}>{t('install.openInSafari')}</Text>}

        <Stack gap="xs">
          <Text fw={600}>{t('install.qrTitle')}</Text>
          <Text c="dimmed" fz="sm">
            {t('install.qrHint')}
          </Text>
          {qr && (
            <Center>
              <Box
                component="img"
                src={qr}
                alt={t('install.qrAlt')}
                w="min(16rem, 100%)"
                bg="white"
                p="sm"
                style={{ borderRadius: 'var(--mantine-radius-md)', imageRendering: 'pixelated' }}
              />
            </Center>
          )}
          <Text ta="center" fz="sm" dir="ltr" style={{ wordBreak: 'break-all' }}>
            {link}
          </Text>
          <Button variant="light" onClick={() => void copy()} aria-live="polite">
            {copied ? t('install.copied') : t('install.copyLink')}
          </Button>
        </Stack>
      </Stack>
    </Section>
  );
}
