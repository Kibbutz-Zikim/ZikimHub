/**
 * Translation that runs on the person's own device, through the browser's built-in Translator and
 * LanguageDetector (where available). Nothing is sent to an outside service: it's free and keeps
 * residents' words private (ADR 0007, 0008). Where the browser doesn't offer it, callers simply
 * don't show a translate option.
 *
 * Every step has a time limit: some browsers expose the API but never answer.
 */

interface TranslatorLike {
  translate(text: string): Promise<string>;
}
interface TranslatorStatic {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: {
    sourceLanguage: string;
    targetLanguage: string;
    monitor?: (m: EventTarget) => void;
  }): Promise<TranslatorLike>;
}
interface DetectorLike {
  detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]>;
}
interface DetectorStatic {
  availability(): Promise<string>;
  create(): Promise<DetectorLike>;
}

const api = () =>
  globalThis as unknown as { Translator?: TranslatorStatic; LanguageDetector?: DetectorStatic };

/** Whether this browser offers on-device translation at all. */
export function canTranslateOnDevice(): boolean {
  return typeof api().Translator?.create === 'function';
}

export class TranslationError extends Error {
  constructor(public readonly reason: 'unavailable' | 'unknownLanguage' | 'failed') {
    super(reason);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TranslationError('unavailable')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof TranslationError ? error : new TranslationError('failed'));
      },
    );
  });
}

const HEBREW = /[\u0590-\u05FF]/g;
const LETTERS = /\p{L}/gu;

/** A cheap guess from the alphabet: mostly Hebrew letters means Hebrew. */
export function looksHebrew(text: string): boolean {
  const letters = text.match(LETTERS)?.length ?? 0;
  const hebrew = text.match(HEBREW)?.length ?? 0;
  return letters > 0 && hebrew / letters > 0.5;
}

/** The main language code, e.g. "pt-BR" → "pt". */
const base = (code: string) => code.toLowerCase().split('-')[0]!;

async function detectLanguage(text: string): Promise<string | null> {
  const Detector = api().LanguageDetector;
  if (Detector) {
    try {
      const detector = await withTimeout(Detector.create(), 20_000);
      const [best] = await withTimeout(detector.detect(text), 10_000);
      if (best && best.confidence >= 0.5) return base(best.detectedLanguage);
    } catch {
      // Fall through to the alphabet guess.
    }
  }
  return looksHebrew(text) ? 'he' : null;
}

const cache = new Map<string, Promise<{ text: string; from: string }>>();

/**
 * Translates `text` into `target` on the device. `source` is the language the text was written in,
 * if the app knows it; otherwise it's detected. A first use may download a language pack, which
 * `onProgress` reports (0 to 1). Must be called from a click (browsers require it for downloads).
 */
export function translateOnDevice(
  text: string,
  target: string,
  source?: string | null,
  onProgress?: (fraction: number) => void,
): Promise<{ text: string; from: string }> {
  const key = `${source ?? ''}|${target}|${text}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = (async () => {
      const Translator = api().Translator;
      if (!Translator) throw new TranslationError('unavailable');
      const from = source ? base(source) : await detectLanguage(text);
      if (!from) throw new TranslationError('unknownLanguage');
      if (from === base(target)) return { text, from };
      const status = await withTimeout(
        Translator.availability({ sourceLanguage: from, targetLanguage: base(target) }),
        8_000,
      );
      if (status === 'unavailable') throw new TranslationError('unavailable');
      const translator = await withTimeout(
        Translator.create({
          sourceLanguage: from,
          targetLanguage: base(target),
          monitor: (m) =>
            m.addEventListener('downloadprogress', (e) =>
              onProgress?.((e as ProgressEvent).loaded / ((e as ProgressEvent).total || 1)),
            ),
        }),
        120_000,
      );
      return { text: await withTimeout(translator.translate(text), 30_000), from };
    })();
    cache.set(key, pending);
    pending.catch(() => cache.delete(key));
  }
  return pending;
}
