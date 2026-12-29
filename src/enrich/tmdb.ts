import type { Meta, MetaMap } from '../lib/types';
import { getJson, pool } from './http';
import type { Provider } from './types';

const API = 'https://api.themoviedb.org/3';
const GENRES: Record<string, string> = { 'Science Fiction': 'Sci-Fi', Music: 'Musical' };

/** Optional. Uses the visitor's own TMDB key (v3 key or v4 read token), kept in memory only. */
export function tmdbProvider(key: string): Provider {
  const bearer = key.length > 40;
  const call = (path: string, params: Record<string, string>, signal?: AbortSignal) =>
    getJson(
      `${API}${path}?${new URLSearchParams(bearer ? params : { ...params, api_key: key })}`,
      bearer ? { headers: { Authorization: `Bearer ${key}` } } : {},
      signal,
    );
  return {
    id: 'tmdb',
    async lookup(films, { onProgress, signal }) {
      await call('/configuration', {}, signal).catch(() => {
        throw new Error('TMDB didn’t accept that key. Check it, or switch to Wikipedia.');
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
