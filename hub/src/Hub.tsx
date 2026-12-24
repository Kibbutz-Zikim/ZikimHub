import { useEffect, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { Route, Routes, useLocation } from 'react-router';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { i18n as I18nInstance } from 'i18next';
import { useSettings, type HubEnvironment } from '@zikim/sdk';
import { Center, Loader, Page, StateMessage, ZikimProvider } from '@zikim/ui';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { SignIn } from './auth/SignIn';
import { AllAppsContext } from './apps/appsContext';
import type { RegisteredApp } from './apps/registeredApp';
import { visibleApps } from './apps/visibleApps';
import { useDevMode } from './devMode';
import { Layout } from './pages/Layout';
import { Launcher } from './pages/Launcher';
import { Settings } from './pages/Settings';
import { AppHost } from './pages/AppHost';
import { NotFound } from './pages/NotFound';
import { Profile } from './profile/Profile';

export interface HubProps {
  i18n: I18nInstance;
  apps: RegisteredApp[];
  env: HubEnvironment;
  /** 'test' turns off Mantine transitions and portals in unit tests. */
  uiEnv?: 'default' | 'test';
  /** The Supabase client; omit or pass null to run without sign-in (tests, the showcase). */
  auth?: SupabaseClient | null;
}

/** Keeps i18next on the language chosen in settings. */
function LanguageSync({ i18n }: { i18n: I18nInstance }) {
  const { locale } = useSettings();
  useEffect(() => {
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [i18n, locale]);
  return null;
}

/**
 * Shows the sign-in screen until someone is signed in. Settings stay reachable, so people can
 * pick their language and text size before signing in.
 */
function SignInGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation('hub');
  const { status, retry } = useAuth();
  const { pathname } = useLocation();
  if (status === 'disabled' || status === 'signedIn' || pathname === '/settings') return children;
  if (status === 'loading') {
    return (
      <Center py="xl">
        <Loader size="lg" aria-label={t('loading')} />
      </Center>
    );
  }
  if (status === 'error') {
    return (
      <Page>
        <StateMessage
          icon="⚠️"
          title={t('auth.errorTitle')}
          message={t('auth.errorMessage')}
          action={{ label: t('auth.retry'), onClick: retry }}
        />
      </Page>
    );
  }
  return <SignIn />;
}

function HubRoutes({ apps }: { apps: RegisteredApp[] }) {
  const { user, isDeveloper } = useAuth();
  const devMode = useDevMode();
  const visible = visibleApps(apps, user, isDeveloper && devMode);
  return (
    <AllAppsContext.Provider value={apps}>
      <Routes>
        <Route path="/" element={<Launcher apps={visible} />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile apps={apps} />} />
        <Route path="/apps/:slug/*" element={<AppHost apps={visible} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AllAppsContext.Provider>
  );
}

/** The hub without its router, so tests can supply a MemoryRouter. */
export function Hub({ i18n, apps, env, uiEnv, auth = null }: HubProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageSync i18n={i18n} />
      <ZikimProvider env={uiEnv}>
        <AuthProvider client={auth}>
          <Layout env={env}>
            <SignInGate>
              <HubRoutes apps={apps} />
            </SignInGate>
          </Layout>
        </AuthProvider>
      </ZikimProvider>
    </I18nextProvider>
  );
}
