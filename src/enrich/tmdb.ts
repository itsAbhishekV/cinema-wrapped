import type { Meta, MetaMap } from '../lib/types';
import { getJson, pool } from './http';
import type { Provider } from './types';

const API = 'https://api.themoviedb.org/3';
/** This site's relay, which holds the key server-side. Empty means visitors bring their own. */
export const TMDB_PROXY: string = (import.meta.env.VITE_TMDB_PROXY ?? '').trim().replace(/\/$/, '');
const GENRES: Record<string, string> = { 'Science Fiction': 'Sci-Fi', Music: 'Musical' };

/** Optional. Goes through the relay, or uses the visitor's own key (v3 or v4), kept in memory only. */
export function tmdbProvider(key: string): Provider {
  const bearer = key.length > 40;
  const call = (path: string, params: Record<string, string>, signal?: AbortSignal) =>
    TMDB_PROXY
      ? getJson(`${TMDB_PROXY}${path}?${new URLSearchParams(params)}`, {}, signal)
      : getJson(
      `${API}${path}?${new URLSearchParams(bearer ? params : { ...params, api_key: key })}`,
      bearer ? { headers: { Authorization: `Bearer ${key}` } } : {},
      signal,
    );
  return {
    id: 'tmdb',
    async lookup(films, { onProgress, signal }) {
      await call('/configuration', {}, signal).catch(() => {
        throw new Error(TMDB_PROXY ? 'TMDB is unavailable right now. Try Wikipedia instead.' : 'TMDB didn’t accept that key. Check it, or switch to Wikipedia.');
      });
      const meta: MetaMap = {};
      let done = 0;
      let failed = 0;
      await pool(films, 5, async (film) => {
        signal?.throwIfAborted();
        try {
          const q: Record<string, string> = { query: film.name, include_adult: 'false' };
          if (film.year) q.year = String(film.year);
          let { results } = await call('/search/movie', q, signal);
          if (!results.length && film.year) ({ results } = await call('/search/movie', { query: film.name }, signal));
          const hit = results.find((r: any) => !film.year || Math.abs(Number(r.release_date?.slice(0, 4)) - film.year) <= 1);
          if (hit) {
            const d = await call(`/movie/${hit.id}`, { append_to_response: 'credits' }, signal);
            meta[film.key] = {
              directors: d.credits.crew.filter((c: any) => c.job === 'Director').map((c: any) => c.name),
              genres: d.genres.map((g: any) => GENRES[g.name] ?? g.name),
              countries: d.production_countries.map((c: any) => (c.iso_3166_1 === 'US' ? 'United States' : c.iso_3166_1 === 'GB' ? 'United Kingdom' : c.name)),
              runtime: d.runtime || null,
              cast: d.credits.cast.slice(0, 10).map((c: any) => ({ name: c.name, gender: c.gender === 1 ? 'female' : c.gender === 2 ? 'male' : null })),
              poster: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : null,
              series: d.belongs_to_collection?.name?.replace(/ Collection$/, '') ?? null,
              community: d.vote_count >= 20 ? d.vote_average / 2 : null,
              source: 'tmdb',
            } satisfies Meta;
          }
        } catch (e) {
          if (signal?.aborted) throw e;
          failed++;
        }
        onProgress?.(++done, films.length, `Finding ${film.name}`);
      });
      return { meta, failed };
    },
  };
}

/** Other posters for one film, as TMDB file paths. Only through this site's relay. */
export async function posterChoices(name: string, year: number | null, signal?: AbortSignal): Promise<string[]> {
  const get = (path: string, params: Record<string, string>) => getJson(`${TMDB_PROXY}${path}?${new URLSearchParams(params)}`, {}, signal);
  const { results } = await get('/search/movie', year ? { query: name, year: String(year) } : { query: name });
  const hit = results.find((r: any) => !year || Math.abs(Number(r.release_date?.slice(0, 4)) - year) <= 1);
  if (!hit) return [];
  const { posters } = await get(`/movie/${hit.id}/images`, { include_image_language: 'en,null,hi' });
  return posters.slice(0, 12).map((p: any) => p.file_path);
}
