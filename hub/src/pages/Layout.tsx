import type { ReactNode } from 'react';
import { Anchor, Box, Button, Container, Group, Text } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { HubEnvironment } from '@zikim/sdk';

export function Layout({ env, children }: { env: HubEnvironment; children: ReactNode }) {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const onSettings = useLocation().pathname === '/settings';
  return (
    <>
      <Anchor
        href="#main"
        style={{ position: 'absolute', insetInlineStart: -9999, zIndex: 300 }}
        onFocus={(e) => (e.currentTarget.style.insetInlineStart = '8px')}
        onBlur={(e) => (e.currentTarget.style.insetInlineStart = '-9999px')}
      >
        {t('skipToContent')}
      </Anchor>
      {env === 'dev' && (
        <Text ta="center" fz="sm" fw={600} py={4} bg="sand.2" c="sand.9">
          {t('devEnvironment')}
        </Text>
      )}
      <Box
        component="header"
        bg="var(--mantine-color-body)"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          boxShadow: 'var(--mantine-shadow-xs)',
          borderBottom: '1px solid var(--mantine-color-sand-2)',
        }}
      >
        <Container size="md" py="xs" px="md">
          <Group justify="space-between" wrap="wrap" gap="xs">
            <Group gap="sm" wrap="nowrap">
              <Anchor component={Link} to="/" underline="never" c="inherit">
                <Group gap="xs" wrap="nowrap">
                  <img
                    src={`${import.meta.env.BASE_URL}brand/zikim-mark.svg`}
                    alt=""
                    width={44}
                    height={44}
                  />
                  <Text fw={700} fz="lg" c="zikim.8">
                    {t('appName')}
                  </Text>
                </Group>
              </Anchor>
            </Group>
            <Button
              variant={onSettings ? 'light' : 'subtle'}
              size="md"
              aria-current={onSettings ? 'page' : undefined}
              leftSection={<IconSettings size={22} aria-hidden />}
              onClick={() => navigate('/settings')}
            >
              {t('nav.settings')}
            </Button>
          </Group>
        </Container>
      </Box>
      <main id="main" tabIndex={-1} style={{ scrollMarginTop: '5rem' }}>
        {children}
      </main>
    </>
  );
}
