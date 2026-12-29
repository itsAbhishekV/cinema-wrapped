export interface Film {
  key: string;
  name: string;
  year: number | null;
  uri: string;
  /** Current rating from ratings.csv (0.5–5). */
  rating: number | null;
  liked: boolean;
  favorite: boolean;
}

export interface Entry {
  filmKey: string;
  /** Watched date, YYYY-MM-DD. */
  date: string;
  rating: number | null;
  rewatch: boolean;
  tags: string[];
  uri: string;
}

export interface Review {
  filmKey: string;
  date: string;
  rating: number | null;
  text: string;
}

export interface Library {
  username: string;
  displayName: string;
  films: Record<string, Film>;
  entries: Entry[];
  reviews: Review[];
  lists: { name: string; count: number }[];
  watchlistCount: number;
  /** Latest date seen anywhere in the export. */
  asOf: string;
  warnings: string[];
  isDemo?: boolean;
  /** Built from the RSS feed, so only the latest entries are here. */
  recent?: boolean;
}

export interface Person { name: string; gender: 'male' | 'female' | null }

export interface Meta {
  directors: string[];
  genres: string[];
  countries: string[];
  runtime: number | null;
  cast: Person[];
  poster: string | null;
  series: string | null;
  /** Audience score out of 5 (TMDB only). */
  community: number | null;
  source: 'wikidata' | 'tmdb' | 'demo';
}

export type MetaMap = Record<string, Meta>;
export type Scope = number | 'all';
