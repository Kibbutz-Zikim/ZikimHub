import { useState } from 'react';
import { Box, Button, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useSettings } from '@zikim/sdk';
import {
  TranslationError,
  canTranslateOnDevice,
  looksHebrew,
  translateOnDevice,
} from './onDeviceTranslation';

export interface UserTextProps {
  /** What a resident wrote: a post, a comment, a description. Shown exactly as written. */
  children: string;
  /** The language it was written in, if your app saved it (e.g. 'he'). Otherwise it's detected. */
  lang?: string | null;
  /** Text size; defaults to the normal body size. */
  fz?: 'sm' | 'md' | 'lg';
}

type State =
  | { kind: 'original' }
  | { kind: 'working'; progress: number | null }
  | { kind: 'translated'; text: string; from: string }
  | { kind: 'same' }
  | { kind: 'error'; reason: TranslationError['reason'] };

/**
 * Text written by a resident. Always shown in its original language, whatever the reader's
 * settings; where the device can translate on its own, a small button below offers a translation
 * into the reader's language and back. Nothing is sent to an outside service.
 */
export function UserText({ children, lang, fz = 'md' }: UserTextProps) {
  const { t } = useTranslation('ui');
  const { locale } = useSettings();
  const [state, setState] = useState<State>({ kind: 'original' });

  // Offer translation only where it can work and probably helps: not when the text is clearly
  // already in the reader's language.
  const known = lang ? lang.toLowerCase().split('-')[0] : looksHebrew(children) ? 'he' : null;
  const offer = canTranslateOnDevice() && known !== locale && children.trim().length > 0;
  const languageName = (code: string) =>
    new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;

  async function translate() {
    setState({ kind: 'working', progress: null });
    try {
      const result = await translateOnDevice(children, locale, known, (progress) =>
        setState({ kind: 'working', progress }),
      );
      setState(result.from === locale ? { kind: 'same' } : { kind: 'translated', ...result });
    } catch (error) {
      setState({
        kind: 'error',
        reason: error instanceof TranslationError ? error.reason : 'failed',
      });
    }
  }

  const showing = state.kind === 'translated' ? state : null;

  return (
    <Box>
      {showing ? (
        <Text fz={fz} lang={locale} dir="auto" style={{ whiteSpace: 'pre-wrap' }}>
          {showing.text}
        </Text>
      ) : (
        <Text fz={fz} lang={known ?? undefined} dir="auto" style={{ whiteSpace: 'pre-wrap' }}>
          {children}
        </Text>
      )}

      {offer && (
        <Box mt={4} aria-live="polite">
          {showing && (
            <Text c="dimmed" fz="sm">
              {t('userText.translatedFrom', { language: languageName(showing.from) })}
            </Text>
          )}
          {state.kind === 'working' && (
            <Text c="dimmed" fz="sm">
              {state.progress !== null && state.progress < 1
                ? t('userText.downloading', { percent: Math.round(state.progress * 100) })
                : t('userText.working')}
            </Text>
          )}
          {state.kind === 'same' && (
            <Text c="dimmed" fz="sm">
              {t('userText.same')}
            </Text>
          )}
          {state.kind === 'error' && (
            <Text c="dimmed" fz="sm">
              {t(`userText.${state.reason}`)}
            </Text>
          )}
          {showing ? (
            <Button variant="subtle" fz="sm" px={0} onClick={() => setState({ kind: 'original' })}>
              {t('userText.showOriginal')}
            </Button>
          ) : (
            state.kind !== 'same' &&
            state.kind !== 'error' && (
              <Button
                variant="subtle"
                fz="sm"
                px={0}
                loading={state.kind === 'working'}
                onClick={() => void translate()}
              >
                {t('userText.translate', { language: languageName(locale) })}
              </Button>
            )
          )}
        </Box>
      )}
    </Box>
  );
}
