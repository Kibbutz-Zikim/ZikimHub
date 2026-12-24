import type { RegisterSWOptions } from 'vite-plugin-pwa/types';

/** Right after opening, a reload goes unnoticed. Later it would interrupt someone. */
const JUST_OPENED_MS = 15_000;
/** On coming back to the app, look for a new version at most this often. */
const CHECK_EVERY_MS = 10 * 60_000;

const TEXT_FIELDS =
  'textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=button])';

/** Something a reload would lose: text in a field, or an open dialog. */
function isBusy(): boolean {
  if (document.querySelector('[role=dialog]')) return true;
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(TEXT_FIELDS);
  return [...fields].some((field) => field.value !== '');
}

/**
 * Offline support, and moving to new versions. An installed app often stays open for days, so it also
 * looks for a new version whenever someone comes back to it. The new version starts right away if the
 * app was just opened, otherwise when the person leaves the app, and never while they are typing.
 */
export function keepUpToDate(
  registerSW: (options: RegisterSWOptions) => unknown,
  reload: () => void = () => window.location.reload(),
): void {
  const openedAt = Date.now();
  let checkedAt = openedAt;
  let newVersionReady = false;

  registerSW({
    immediate: true,
    onNeedReload() {
      newVersionReady = true;
      const unnoticed = document.hidden || Date.now() - openedAt < JUST_OPENED_MS;
      if (unnoticed && !isBusy()) reload();
    },
    onRegisteredSW(_url, registration) {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (newVersionReady && !isBusy()) reload();
        } else if (!newVersionReady && Date.now() - checkedAt >= CHECK_EVERY_MS) {
          checkedAt = Date.now();
          registration?.update().catch(() => {}); // offline: try again next time
        }
      });
    },
  });
}
