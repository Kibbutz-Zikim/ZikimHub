import { useState } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import { Button, Card, Page, PageHeader, Stack, Text } from '@zikim/ui';

/** Minimal sub-app: translations, formatting and the UI kit. */
export default function HelloApp() {
  const { t } = useAppT();
  const format = useFormat();
  const [count, setCount] = useState(0);

  return (
    <Page>
      <PageHeader title={t('title')} />
      <Card>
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
