import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createI18n, resetSettingsCache, updateSettings } from '@zikim/sdk';
import { ZikimProvider } from './ZikimProvider';
import { uiResources } from './resources';
import { UserText } from './UserText';

const g = globalThis as Record<string, unknown>;

function fakeTranslator(translations: Record<string, string>) {
  g.Translator = {
    availability: async () => 'available',
    create: async () => ({ translate: async (text: string) => translations[text] ?? text }),
  };
}

async function renderText(node: React.ReactNode, locale: 'he' | 'en' = 'en') {
  updateSettings({ locale });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
  await act(async () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ZikimProvider env="test">{node}</ZikimProvider>
      </I18nextProvider>,
    );
  });
}

describe('UserText', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
  });
  afterEach(() => {
    delete g.Translator;
    delete g.LanguageDetector;
  });

  it('always shows the original, with no button where the device cannot translate', async () => {
    await renderText(<UserText>שלום לכולם</UserText>);
    expect(screen.getByText('שלום לכולם')).toHaveAttribute('dir', 'auto');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('translates on request and switches back to the original', async () => {
    fakeTranslator({ 'שלום לכולם': 'Hello everyone' });
    const user = userEvent.setup();
    await renderText(<UserText>שלום לכולם</UserText>);
    await user.click(screen.getByRole('button', { name: 'Translate to English' }));
    expect(await screen.findByText('Hello everyone')).toBeInTheDocument();
    expect(screen.getByText(/Translated automatically from Hebrew/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show original' }));
    expect(screen.getByText('שלום לכולם')).toBeInTheDocument();
  });

  it("doesn't offer a translation of text already in the reader's language", async () => {
    fakeTranslator({});
    await renderText(<UserText>שלום לכולם</UserText>, 'he');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    cleanup();
    await renderText(<UserText lang="en">Hello</UserText>, 'en');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('explains when the device has no translation for the language pair', async () => {
    g.Translator = { availability: async () => 'unavailable', create: async () => ({}) };
    const user = userEvent.setup();
    await renderText(<UserText lang="he">שלום</UserText>);
    await user.click(screen.getByRole('button', { name: 'Translate to English' }));
    expect(await screen.findByText(/can't translate between these languages/)).toBeInTheDocument();
    expect(screen.getByText('שלום')).toBeInTheDocument();
  });
});
