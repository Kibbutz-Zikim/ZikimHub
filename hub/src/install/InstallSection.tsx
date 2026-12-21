import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconDeviceMobile } from '@tabler/icons-react';
import { Button, List, Section, Text } from '@zikim/ui';
import { installApp, useInstallState } from './installPrompt';

/**
 * "Put the hub on your home screen": an install button where the browser offers it, step-by-step
 * instructions on iPhone and iPad, and nothing once it's installed or where it isn't possible.
 */
export function InstallSection() {
  const { t } = useTranslation('hub');
  const state = useInstallState();
  const [busy, setBusy] = useState(false);

  if (state === 'installed' || state === 'unavailable') return null;

  return (
    <Section
      title={t('install.title')}
      description={t('install.hint')}
      icon={<IconDeviceMobile size={26} />}
    >
      {state === 'available' ? (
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
      ) : (
        <>
          <Text mb="sm">{t('install.appleIntro')}</Text>
          <List type="ordered" spacing="xs">
            <List.Item>{t('install.appleStep1')}</List.Item>
            <List.Item>{t('install.appleStep2')}</List.Item>
            <List.Item>{t('install.appleStep3')}</List.Item>
          </List>
        </>
      )}
    </Section>
  );
}
