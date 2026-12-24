import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RegisterSWOptions } from 'vite-plugin-pwa/types';
import { keepUpToDate } from './keepUpToDate';

let hidden = false;
let options: RegisterSWOptions;
let leave: AbortController;
const update = vi.fn(async () => {});
const reload = vi.fn();

function show(visible: boolean) {
  hidden = !visible;
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  hidden = false;
  update.mockClear();
  reload.mockClear();
  // Remove each test's listeners afterwards, or they would answer in the next one.
  leave = new AbortController();
  const add = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) =>
      add(type, listener, { signal: leave.signal }),
  );
  keepUpToDate((o) => (options = o), reload);
  options.onRegisteredSW?.('sw.js', { update } as unknown as ServiceWorkerRegistration);
});

afterEach(() => {
  leave.abort();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('new versions', () => {
  it('start right away when the app was just opened', () => {
    options.onNeedReload?.();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('wait until the person leaves the app when it has been open for a while', () => {
    vi.advanceTimersByTime(60_000);
    options.onNeedReload?.();
    expect(reload).not.toHaveBeenCalled();
    show(false);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('never throw away what someone typed', () => {
    document.body.innerHTML = '<textarea>Half a message</textarea>';
    options.onNeedReload?.();
    show(false);
    expect(reload).not.toHaveBeenCalled();
    document.querySelector('textarea')!.value = '';
    show(false);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('are looked for when coming back, but not every time', () => {
    show(false);
    show(true);
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(11 * 60_000);
    show(true);
    show(true);
    expect(update).toHaveBeenCalledOnce();
  });
});
