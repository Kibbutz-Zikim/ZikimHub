import { Suspense, use } from 'react';
import { Center, Loader } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import type { i18n as I18nInstance } from 'i18next';
import { AppContext, loadNamespace } from '@zikim/sdk';
import { Page, StateMessage } from '@zikim/ui';
import { AppErrorBoundary } from '../apps/AppErrorBoundary';
import type { RegisteredApp } from '../apps/registeredApp';

const namespaceLoads = new Map<string, Promise<void>>();

/** Loads a sub-app's translations once; suspends until they're ready. */
function namespaceReady(app: RegisteredApp, i18n: I18nInstance): Promise<void> {
  const { slug } = app.manifest;
  let pending = namespaceLoads.get(slug);
  if (!pending) {
    pending = loadNamespace(i18n, `app.${slug}`, app.loadLocale);
    namespaceLoads.set(slug, pending);
  }
  return pending;
}

function AppBody({ app }: { app: RegisteredApp }) {
  const { i18n } = useTranslation();
  use(namespaceReady(app, i18n));
  const SubApp = app.Component!;
  return <SubApp />;
}

export function AppHost({ apps }: { apps: RegisteredApp[] }) {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const { slug } = useParams();
  const app = apps.find((a) => a.manifest.slug === slug);
  const goHome = { label: t('goHome'), onClick: () => navigate('/') };

  if (!app?.Component) {
    return (
      <Page>
        <StateMessage
          icon="🔍"
          title={t('app.notFoundTitle')}
          message={t('app.notFoundMessage')}
          action={goHome}
        />
      </Page>
    );
  }

  return (
    <AppErrorBoundary
      key={app.manifest.slug}
      fallback={
        <Page>
          <StateMessage
            icon="🛠️"
            title={t('app.crashedTitle')}
            message={t('app.crashedMessage')}
            action={goHome}
          />
        </Page>
      }
    >
      <Suspense
        fallback={
          <Center py="xl">
            <Loader size="lg" aria-label={t('loading')} />
          </Center>
        }
      >
        <AppContext.Provider
          value={{ manifest: app.manifest, basePath: `/apps/${app.manifest.slug}` }}
        >
          <AppBody app={app} />
        </AppContext.Provider>
      </Suspense>
    </AppErrorBoundary>
  );
}
