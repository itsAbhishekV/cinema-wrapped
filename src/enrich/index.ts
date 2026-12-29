import type { Film, MetaMap } from '../lib/types';
import type { EnrichOptions, Provider } from './types';

export { tmdbProvider } from './tmdb';
export { wikidataProvider } from './wikidata';

const CACHE = 'aftercredits.meta.v1.';

const readCache = (id: string): MetaMap => {
  try {
    return JSON.parse(localStorage.getItem(CACHE + id) ?? '{}');
  } catch {
    return {};
  }
};

/** Looks up only films not already cached on this device. */
export async function enrich(films: Film[], provider: Provider, opts: EnrichOptions = {}) {
  const cache = readCache(provider.id);
  const missing = films.filter((f) => !cache[f.key]);
  const { meta, failed } = missing.length ? await provider.lookup(missing, opts) : { meta: {}, failed: 0 };
  const all: MetaMap = { ...cache, ...meta };
  try {
    localStorage.setItem(CACHE + provider.id, JSON.stringify(all));
  } catch {
    /* storage full or blocked: caching is optional */
  }
  const out: MetaMap = {};
  films.forEach((f) => all[f.key] && (out[f.key] = all[f.key]));
  return { meta: out, failed, matched: Object.keys(out).length };
}

export const clearCache = () => ['wikidata', 'tmdb'].forEach((id) => localStorage.removeItem(CACHE + id));
