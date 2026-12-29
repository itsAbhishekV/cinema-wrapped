import type { Film, MetaMap } from '../lib/types';

export interface EnrichOptions {
  onProgress?: (done: number, total: number, label: string) => void;
  signal?: AbortSignal;
}

export interface Provider {
  id: 'wikidata' | 'tmdb';
  lookup(films: Film[], opts: EnrichOptions): Promise<{ meta: MetaMap; failed: number }>;
}
