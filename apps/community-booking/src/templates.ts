import type { Service } from './data';

/**
 * Starting points for a new service. They only fill in settings the manager can change; nothing
 * else in the app knows which template a service came from.
 */
export type TemplateId = 'hall' | 'football' | 'tennis' | 'general';

type Settings = Omit<
  Service,
  | 'managerId'
  | 'name'
  | 'lang'
  | 'active'
  | 'rulesText'
  | 'equipmentText'
  | 'keyText'
  | 'costText'
  | 'moreText'
>;

const daily = (open: string, close: string) => Array.from({ length: 7 }, () => ({ open, close }));

const court: Omit<Settings, 'icon'> = {
  approval: 'auto',
  timeMode: 'slots',
  slotMinutes: 60,
  maxMinutes: 3 * 60,
  allowOvernight: false,
  weekly: daily('08:00', '22:00'),
  bookableFrom: null,
  bookableUntil: null,
  eventTypeField: 'off',
  participantsField: 'optional',
  phoneField: 'off',
};

export const TEMPLATES: Record<TemplateId, Settings> = {
  hall: {
    ...court,
    icon: '🏠',
    approval: 'manual',
    timeMode: 'free',
    maxMinutes: 12 * 60,
    allowOvernight: true,
    weekly: daily('08:00', '02:00'),
    eventTypeField: 'required',
    participantsField: 'required',
    phoneField: 'required',
  },
  football: { ...court, icon: '⚽' },
  tennis: { ...court, icon: '🎾' },
  general: {
    ...court,
    icon: '📍',
    approval: 'manual',
    timeMode: 'free',
    maxMinutes: 4 * 60,
    eventTypeField: 'optional',
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];
