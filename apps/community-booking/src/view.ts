export type ManageTab = 'list' | 'calendar' | 'settings';
export const SETTINGS_PARTS = ['info', 'hours', 'booking', 'closures'] as const;
export type SettingsPart = (typeof SETTINGS_PARTS)[number];

/** Which screen is open. There is no router inside a sub-app, so this lives in state. */
export type View =
  | { name: 'home' }
  | { name: 'service'; serviceId: string; date?: string }
  | { name: 'request'; serviceId: string; date: string; start?: string; end?: string }
  | { name: 'mine' }
  | { name: 'manageHome' }
  | { name: 'manage'; serviceId: string; tab?: ManageTab; date?: string }
  | { name: 'settings'; serviceId: string; part: SettingsPart }
  | { name: 'manageBooking'; serviceId: string; bookingId: string }
  | { name: 'newService' };

export type Navigate = (view: View) => void;

/** The screen "Back" leads to: always one level up. */
export function parentOf(view: View): View | null {
  switch (view.name) {
    case 'home':
      return null;
    case 'service':
    case 'mine':
    case 'manageHome':
      return { name: 'home' };
    case 'request':
      return { name: 'service', serviceId: view.serviceId, date: view.date };
    case 'manage':
    case 'newService':
      return { name: 'manageHome' };
    case 'settings':
      return { name: 'manage', serviceId: view.serviceId, tab: 'settings' };
    case 'manageBooking':
      return { name: 'manage', serviceId: view.serviceId };
  }
}
