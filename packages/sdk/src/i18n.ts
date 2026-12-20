import i18next, { type i18n as I18nInstance, type Resource } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './locales';
import { getSettings } from './settings';

export type NamespaceLoader = (locale: Locale) => Promise<Record<string, unknown>>;

/**
 * Create the hub's single i18next instance. `resources` are bundled namespaces
 * (hub, ui); sub-app namespaces are added on demand with `loadNamespace`.
 */
export function createI18n(resources: Resource): I18nInstance {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    resources,
    lng: getSettings().locale,
    fallbackLng: ['en', DEFAULT_LOCALE],
    supportedLngs: [...SUPPORTED_LOCALES],
    defaultNS: 'hub',
    interpolation: { escapeValue: false }, // React already escapes.
    returnNull: false,
    initAsync: false,
  });
  return instance;
}

/** Load one namespace (e.g. a sub-app's) for every supported locale, once. */
export async function loadNamespace(
  instance: I18nInstance,
  namespace: string,
  loader: NamespaceLoader,
): Promise<void> {
  await Promise.all(
    SUPPORTED_LOCALES.map(async (locale) => {
      if (instance.hasResourceBundle(locale, namespace)) return;
      const bundle = await loader(locale);
      instance.addResourceBundle(locale, namespace, bundle, true, false);
    }),
  );
}

/** Translate with a specific namespace. Sub-apps use `useAppT()` instead. */
export function useT(namespace?: string) {
  return useTranslation(namespace);
}
