/** The tour's sections, in reading order. Titles and descriptions live in `locales/*.json`. */
export const SECTIONS = [
  { id: 'app', icon: '🧩' },
  { id: 'you', icon: '🙋' },
  { id: 'translations', icon: '🔤' },
  { id: 'formatting', icon: '🧮' },
  { id: 'settings', icon: '🎛️' },
  { id: 'gallery', icon: '🎨' },
  { id: 'states', icon: '⏳' },
  { id: 'saving', icon: '💾' },
  { id: 'soon', icon: '🌱' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];
