import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Route, Routes } from 'react-router';
import type { i18n as I18nInstance } from 'i18next';
import { useSettings, type HubEnvironment } from '@zikim/sdk';
import { ZikimProvider } from '@zikim/ui';
import type { RegisteredApp } from './apps/registeredApp';
import { Layout } from './pages/Layout';
import { Launcher } from './pages/Launcher';
import { Settings } from './pages/Settings';
import { AppHost } from './pages/AppHost';
import { NotFound } from './pages/NotFound';

export interface HubProps {
  i18n: I18nInstance;
  apps: RegisteredApp[];
  env: HubEnvironment;
  /** 'test' turns off Mantine transitions and portals in unit tests. */
  uiEnv?: 'default' | 'test';
}

/** Keeps i18next on the language chosen in settings. */
function LanguageSync({ i18n }: { i18n: I18nInstance }) {
  const { locale } = useSettings();
  useEffect(() => {
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [i18n, locale]);
  return null;
}

/** The hub without its router, so tests can supply a MemoryRouter. */
export function Hub({ i18n, apps, env, uiEnv }: HubProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageSync i18n={i18n} />
      <ZikimProvider env={uiEnv}>
        <Layout env={env}>
          <Routes>
            <Route path="/" element={<Launcher apps={apps} />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/apps/:slug/*" element={<AppHost apps={apps} />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </ZikimProvider>
    </I18nextProvider>
  );
}
