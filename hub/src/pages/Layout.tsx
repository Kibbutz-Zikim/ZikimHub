import type { ReactNode } from 'react';
import { Anchor, Box, Button, Container, Group, Text } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { HubEnvironment } from '@zikim/sdk';
import { Avatar } from '@zikim/ui';
import { useAuth } from '../auth/AuthProvider';

export function Layout({ env, children }: { env: HubEnvironment; children: ReactNode }) {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const onSettings = pathname === '/settings';
  const onProfile = pathname === '/profile';
  const { status, user } = useAuth();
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
          <Group justify="space-between" wrap="wrap" gap={6}>
            <Group gap="sm" wrap="nowrap">
              <Anchor component={Link} to="/" underline="never" c="inherit">
                <Group gap="xs" wrap="nowrap">
                  <img
                    src={`${import.meta.env.BASE_URL}brand/zikim-mark.svg`}
                    alt=""
                    width={40}
                    height={40}
                  />
                  <Text fw={700} fz="lg" c="zikim.8">
                    {t('appName')}
                  </Text>
                </Group>
              </Anchor>
            </Group>
            <Group gap={4} wrap="nowrap">
              {status === 'signedIn' && user && (
                <Button
                  variant={onProfile ? 'light' : 'subtle'}
                  px="xs"
                  aria-current={onProfile ? 'page' : undefined}
                  leftSection={
                    <Avatar
                      name={user.displayName}
                      seed={user.id}
                      src={user.avatarUrl}
                      emoji={user.avatarEmoji}
                      size="sm"
                    />
                  }
                  onClick={() => navigate('/profile')}
                >
                  {t('nav.profile')}
                </Button>
              )}
              <Button
                variant={onSettings ? 'light' : 'subtle'}
                px="xs"
                aria-current={onSettings ? 'page' : undefined}
                leftSection={<IconSettings size={22} aria-hidden />}
                onClick={() => navigate('/settings')}
              >
                {t('nav.settings')}
              </Button>
            </Group>
          </Group>
        </Container>
      </Box>
      <main id="main" tabIndex={-1} style={{ scrollMarginTop: '5rem' }}>
        {children}
      </main>
    </>
  );
}
