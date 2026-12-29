import type { Personality } from '../../lib/narrative';
import type { ScopedFilm, Stats } from '../../lib/stats';

export interface ChapterProps {
  stats: Stats;
  persona: Personality;
  name: string;
  onOpen: (f: ScopedFilm) => void;
  onEnrich: () => void;
}
