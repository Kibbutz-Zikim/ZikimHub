import { createI18n } from '@zikim/sdk';
import { uiResources } from '@zikim/ui';
import he from './locales/he.json';
import en from './locales/en.json';
import es from './locales/es.json';
import pt from './locales/pt.json';

export function createHubI18n() {
  return createI18n({
    he: { hub: he, ui: uiResources.he },
    en: { hub: en, ui: uiResources.en },
    es: { hub: es, ui: uiResources.es },
    pt: { hub: pt, ui: uiResources.pt },
  });
}
