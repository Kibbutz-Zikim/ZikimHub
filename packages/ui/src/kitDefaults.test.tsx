import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18n, resetSettingsCache, updateSettings, type Locale } from '@zikim/sdk';
import { Badge, Modal, ZikimProvider, uiResources } from './index';

async function renderIn(locale: Locale, node: ReactNode) {
  updateSettings({ locale });
  const i18n = createI18n({
    he: { ui: uiResources.he },
    en: { ui: uiResources.en },
    es: { ui: uiResources.es },
    pt: { ui: uiResources.pt },
  });
  await act(async () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ZikimProvider env="test">{node}</ZikimProvider>
      </I18nextProvider>,
    );
  });
}

describe('kit defaults', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
  });

  it('shows badges as written, not in capitals', async () => {
    await renderIn('pt', <Badge>Fixado</Badge>);
    expect(screen.getByText('Fixado').closest('.mantine-Badge-root')).toHaveStyle({
      textTransform: 'none',
    });
  });

  it.each([
    ['he', 'לסגור'],
    ['en', 'Close'],
    ['es', 'Cerrar'],
    ['pt', 'Fechar'],
  ] as const)('labels the close button of a dialog in %s', async (locale, label) => {
    const onClose = vi.fn();
    await renderIn(
      locale,
      <Modal opened onClose={onClose} title="Dialog">
        Content
      </Modal>,
    );
    const button = screen.getByRole('button', { name: label });
    expect(button).toHaveTextContent(label);
    await userEvent.click(button);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('lets an app word the close button differently', async () => {
    await renderIn(
      'en',
      <Modal opened onClose={() => {}} title="Dialog" closeButtonProps={{ children: 'Not now' }}>
        Content
      </Modal>,
    );
    expect(screen.getByRole('button', { name: 'Not now' })).toBeInTheDocument();
  });
});
