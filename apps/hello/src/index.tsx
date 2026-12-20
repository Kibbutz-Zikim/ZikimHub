import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppT, useFormat } from '@zikim/sdk';
import { Button, Card, Page, PageHeader, Stack, Text } from '@zikim/ui';

/** Minimal sub-app: translations, formatting, UI kit and navigation. */
export default function HelloApp() {
  const { t } = useAppT();
  const format = useFormat();
  const navigate = useNavigate();
  const [count, setCount] = useState(0);

  return (
    <Page>
      <PageHeader title={t('title')} onBack={() => navigate('/')} />
      <Card withBorder padding="lg" radius="lg">
        <Stack gap="md">
          <Text>{t('today', { date: format.date(new Date(), { dateStyle: 'full' }) })}</Text>
          <Text fz="xl" fw={600}>
            {t('count', { count })}
          </Text>
          <Button onClick={() => setCount((c) => c + 1)}>{t('wave')}</Button>
        </Stack>
      </Card>
    </Page>
  );
}
