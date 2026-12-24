import { useEffect, useRef } from 'react';

/**
 * Proposed for the SDK (ADR 0012), until it has navigation: the phone's or browser's back button closes
 * the screen on top instead of leaving the app. The address never changes.
 *
 * `depth` is how many screens are open on top of the app's first one. `onBack` gets how many should be
 * left; it returns false to stay, for example to ask about unsaved changes first. Closing screens inside
 * the app also works: the browser's history follows along.
 */
export function useBackButton(depth: number, onBack: (depth: number) => boolean): void {
  const latest = useRef({ onBack });
  /** The browser moves through its history a moment after it is asked to. */
  const moving = useRef(false);
  useEffect(() => {
    latest.current = { onBack };
  });

  useEffect(() => {
    /** Makes the history as long as there are screens open. */
    const follow = (depth: number) => {
      if (position() > depth && !moving.current) {
        moving.current = true;
        history.go(depth - position());
      }
      while (position() < depth) {
        history.pushState({ ...(history.state as object), [KEY]: position() + 1 }, '');
      }
    };
    // After a reload, or on coming back from elsewhere, the screens that were open are gone.
    follow(depth);
    const moved = () => {
      moving.current = false;
      const { onBack } = latest.current;
      if (position() >= depth || !onBack(position())) follow(depth);
    };
    window.addEventListener('popstate', moved);
    return () => window.removeEventListener('popstate', moved);
  }, [depth]);

  useEffect(() => {
    // The app decides where each screen starts; the browser would jump to where it was before.
    const before = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => {
      history.scrollRestoration = before;
    };
  }, []);
}

const KEY = 'zikimScreens';
/** How many screens the browser's history thinks are open. */
const position = (): number =>
  Number((history.state as Record<string, unknown> | null)?.[KEY] ?? 0);
