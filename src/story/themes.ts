export interface Look { ground: string; ink: string; accent: string; pop: string }
export type Slot = 'year' | 'personality' | 'top4' | 'directors' | 'calendar' | 'stats' | 'taste';

const INK = '#0c0a09';
const CREAM = '#efe6d2';
const ORANGE = '#e4572e';
const RED = '#9f1d20';
const MUSTARD = '#e3a93b';

const look = (ground: string, ink: string, accent: string, pop = accent): Look => ({ ground, ink, accent, pop });
const all = (l: Look) => () => l;
const ORIGINAL: Record<Slot, Look> = {
  year: look(INK, CREAM, ORANGE, MUSTARD),
  personality: look(ORANGE, INK, INK, CREAM),
  top4: look(CREAM, INK, RED),
  directors: look(RED, CREAM, MUSTARD),
  calendar: look(CREAM, INK, RED),
  stats: look(MUSTARD, INK, INK),
  taste: look('#14342b', CREAM, MUSTARD),
};

export const THEMES = [
  { id: 'original', name: 'Original', swatch: [ORANGE, MUSTARD], of: (s: Slot) => ORIGINAL[s] },
  { id: 'noir', name: 'Noir', swatch: ['#000000', '#ffffff'], of: all(look('#000000', '#ffffff', '#ffffff', '#a8a8a8')) },
  { id: 'paper', name: 'Paper', swatch: [CREAM, RED], of: all(look(CREAM, INK, RED)) },
  { id: 'midnight', name: 'Midnight', swatch: ['#0b1426', '#7aa2ff'], of: all(look('#0b1426', '#eef2ff', '#7aa2ff')) },
  { id: 'forest', name: 'Forest', swatch: ['#14342b', MUSTARD], of: all(look('#14342b', CREAM, MUSTARD)) },
  { id: 'blush', name: 'Blush', swatch: ['#e8b4a8', '#7d1518'], of: all(look('#e8b4a8', '#2a0f10', '#7d1518')) },
];
