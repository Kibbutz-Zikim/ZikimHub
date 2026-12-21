import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource/rubik/hebrew-400.css';
import '@fontsource/rubik/hebrew-600.css';
import '@fontsource/rubik/hebrew-700.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-600.css';
import '@fontsource/rubik/latin-700.css';
import '@mantine/core/styles.css';
import '@zikim/ui/styles.css';
import { Hub } from './Hub';
import { createHubI18n } from './i18n';
import { buildRegistry } from './apps/registry';
import { HUB_ENV } from './env';
import { createHubClient } from './auth/client';
import { registerSW } from 'virtual:pwa-register';
import './install/installPrompt';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <Hub
        i18n={createHubI18n()}
        apps={buildRegistry()}
        env={HUB_ENV}
        auth={createHubClient(HUB_ENV)}
      />
    </BrowserRouter>
  </StrictMode>,
);

// Offline support and updates: a new version takes over on the next visit.
if (import.meta.env.PROD) registerSW({ immediate: true });
