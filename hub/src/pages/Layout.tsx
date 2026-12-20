import type { ReactNode } from 'react';
import { Anchor, Badge, Box, Button, Container, Group, Text } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import type { HubEnvironment } from '@zikim/sdk';

export function Layout({ env, children }: { env: HubEnvironment; children: ReactNode }) {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  return (
    <>
      <Anchor
        href="#main"
        style={{ position: 'absolute', insetInlineStart: -9999 }}
        onFocus={(e) => (e.currentTarget.style.insetInlineStart = '8px')}
        onBlur={(e) => (e.currentTarget.style.insetInlineStart = '-9999px')}
      >
        {t('skipToContent')}
      </Anchor>
      <Box
        component="header"
        style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}
      >
        <Container size="md" py="sm" px="md">
          <Group justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              <Anchor component={Link} to="/" underline="never" c="inherit">
                <Group gap="xs" wrap="nowrap">
                  <img src="/favicon.svg" alt="" width={40} height={40} />
                  <Text fw={700} fz="xl">
                    {t('appName')}
                  </Text>
                </Group>
              </Anchor>
              {env === 'dev' && (
                <Badge color="orange" variant="light" size="lg">
                  {t('devEnvironment')}
                </Badge>
              )}
            </Group>
            <Button
              variant="light"
              size="md"
              leftSection={<IconSettings size={22} aria-hidden />}
              onClick={() => navigate('/settings')}
            >
              {t('nav.settings')}
            </Button>
          </Group>
        </Container>
      </Box>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
