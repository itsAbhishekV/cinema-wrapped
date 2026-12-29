import { MONTHS, dayNumber, monthOf, prettyDate, yearOf } from './dates';
import type { Entry, Film, Library, Meta, MetaMap, Scope } from './types';

export const DEFAULT_RUNTIME = 110;

export interface ScopedFilm extends Film {
  meta: Meta | null;
  /** Rating that applies inside this scope. */
  score: number | null;
  plays: number;
  dates: string[];
}

export interface Tally { name: string; count: number; avg: number | null; rated: number; films: ScopedFilm[] }

export interface Month {
  index: number;
  name: string;
  count: number;
  avg: number | null;
  genre: string | null;
  /** False when the month is in the future, or before the diary began. */
  covered: boolean;
  watches: { film: ScopedFilm; entry: Entry }[];
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function availableYears(lib: Library): number[] {
  return [...new Set(lib.entries.map((e) => yearOf(e.date)))].sort((a, b) => b - a);
}

/** Highest first: rating, then favourite, like, rewatches, then how recently it was watched. */
export function compareFilms(a: ScopedFilm, b: ScopedFilm) {
  return (
    (b.score ?? 0) - (a.score ?? 0) ||
    Number(b.favorite) - Number(a.favorite) ||
    Number(b.liked) - Number(a.liked) ||
    b.plays - a.plays ||
    (b.dates.at(-1) ?? '').localeCompare(a.dates.at(-1) ?? '') ||
    a.name.localeCompare(b.name)
  );
}

function tally(films: ScopedFilm[], keys: (f: ScopedFilm) => string[]): Tally[] {
  const map = new Map<string, ScopedFilm[]>();
  for (const f of films) for (const k of new Set(keys(f))) map.set(k, [...(map.get(k) ?? []), f]);
  return [...map]
    .map(([name, list]) => {
      const scores = list.flatMap((f) => (f.score === null ? [] : [f.score]));
      return { name, count: list.length, avg: mean(scores), rated: scores.length, films: [...list].sort(compareFilms) };
    })
    .sort((a, b) => b.count - a.count || (b.avg ?? 0) - (a.avg ?? 0) || a.name.localeCompare(b.name));
}

export function computeStats(lib: Library, meta: MetaMap, scope: Scope) {
  const entries = scope === 'all' ? lib.entries : lib.entries.filter((e) => yearOf(e.date) === scope);
  const byFilm = new Map<string, Entry[]>();
  entries.forEach((e) => byFilm.set(e.filmKey, [...(byFilm.get(e.filmKey) ?? []), e]));
  // All-time includes films marked watched without a diary date. Films only reviewed or liked are excluded.
  const rated = new Set(lib.reviews.map((r) => r.filmKey));
  const keys =
    scope === 'all'
      ? Object.values(lib.films)
          .filter((f) => byFilm.has(f.key) || f.uri || f.rating !== null || rated.has(f.key))
          .map((f) => f.key)
      : [...byFilm.keys()];

  const films: ScopedFilm[] = keys.map((key) => {
    const f = lib.films[key];
    const es = byFilm.get(key) ?? [];
    const diaryScore = [...es].reverse().find((e) => e.rating !== null)?.rating ?? null;
    return {
      ...f,
      meta: meta[key] ?? null,
      score: scope === 'all' ? (f.rating ?? diaryScore) : (diaryScore ?? f.rating),
      plays: Math.max(es.length, 1),
      dates: es.map((e) => e.date),
    };
  });
  const filmMap = new Map(films.map((f) => [f.key, f]));
  const ranked = [...films].sort(compareFilms);
  const ratedFilms = ranked.filter((f) => f.score !== null);

  // A rewatch is flagged by Letterboxd, or is a repeat of a film already in the diary.
  const firstSeen = new Set<string>();
  let rewatches = 0;
  for (const e of lib.entries) {
    const repeat = firstSeen.has(e.filmKey);
    firstSeen.add(e.filmKey);
    if ((scope === 'all' || yearOf(e.date) === scope) && (e.rewatch || repeat)) rewatches++;
  }

  let minutes = 0;
  let timedWatches = 0;
  let watchCount = 0;
  for (const f of films) {
    watchCount += f.plays;
    const rt = f.meta?.runtime;
    if (rt) timedWatches += f.plays;
    minutes += (rt ?? DEFAULT_RUNTIME) * f.plays;
  }

  // Months
  const first = lib.entries[0]?.date ?? '';
  const months: Month[] = MONTHS.map((name, index) => {
    const watches = entries
      .filter((e) => monthOf(e.date) === index)
      .map((entry) => ({ entry, film: filmMap.get(entry.filmKey)! }));
    const ym = `${scope}-${String(index + 1).padStart(2, '0')}`;
    const covered = scope === 'all' ? true : ym <= lib.asOf.slice(0, 7) && (ym >= first.slice(0, 7) || watches.length > 0);
    const genres = tally(watches.map((w) => w.film), (f) => f.meta?.genres ?? []);
    return {
      index,
      name,
      count: watches.length,
      avg: mean(watches.flatMap((w) => (w.entry.rating === null ? [] : [w.entry.rating]))),
      genre: genres[0]?.name ?? null,
      covered,
      watches,
    };
  });
  const coveredMonths = months.filter((m) => m.covered);
  const activeMonth = entries.length ? [...months].sort((a, b) => b.count - a.count)[0] : null;
  const quietMonth = entries.length && coveredMonths.length > 1 ? [...coveredMonths].sort((a, b) => a.count - b.count)[0] : null;
  const bestMonth =
    [...months].filter((m) => m.count >= 2 && m.avg !== null).sort((a, b) => b.avg! - a.avg! || b.count - a.count)[0] ?? null;

  // Days
  const perDay = new Map<string, number>();
  entries.forEach((e) => perDay.set(e.date, (perDay.get(e.date) ?? 0) + 1));
  const days = [...perDay.keys()].sort();
  let streak = { length: 0, from: '', to: '' };
  let gap = { days: 0, from: '', to: '' };
  let runStart = days[0];
  days.forEach((d, i) => {
    const prev = days[i - 1];
    if (prev) {
      const diff = dayNumber(d) - dayNumber(prev);
      if (diff !== 1) runStart = d;
      if (diff > gap.days) gap = { days: diff, from: prev, to: d };
    }
    const length = dayNumber(d) - dayNumber(runStart) + 1;
    if (length > streak.length) streak = { length, from: runStart, to: d };
  });
  const busiest = [...perDay].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];

  // Release years
  const dated = films.filter((f) => f.year !== null);
  const decades = tally(dated, (f) => [`${Math.floor(f.year! / 10) * 10}s`]);
  const oldest = [...dated].sort((a, b) => a.year! - b.year!)[0] ?? null;
  const newest = [...dated].sort((a, b) => b.year! - a.year!)[0] ?? null;

  // Metadata-derived
  const enriched = films.filter((f) => f.meta);
  const directors = tally(films, (f) => f.meta?.directors ?? []);
  const genres = tally(films, (f) => f.meta?.genres ?? []);
  const combos = tally(films, (f) => {
    const g = [...(f.meta?.genres ?? [])].sort();
    return g.flatMap((a, i) => g.slice(i + 1).map((b) => `${a} × ${b}`));
  }).filter((c) => c.count >= 2);
  const countries = tally(films, (f) => f.meta?.countries ?? []);
  const withCountry = films.filter((f) => f.meta?.countries.length);
  const international = withCountry.length
    ? withCountry.filter((f) => !f.meta!.countries.includes('United States')).length / withCountry.length
    : null;
  const people = (g: 'male' | 'female') =>
    tally(films, (f) => f.meta?.cast.filter((p) => p.gender === g).map((p) => p.name) ?? []).filter((t) => t.count >= 2);
  const series = tally(films, (f) => (f.meta?.series ? [f.meta.series] : [])).filter((t) => t.count >= 2);
  const runtimes = tally(films.filter((f) => f.meta?.runtime), (f) => {
    const r = f.meta!.runtime!;
    return [r < 90 ? 'Under 90 min' : r < 120 ? '90–119 min' : r < 150 ? '120–149 min' : '150 min and up'];
  });
  const controversial =
    films
      .filter((f) => f.score !== null && f.meta?.community != null)
      .map((f) => ({ film: f, delta: f.score! - f.meta!.community! }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0] ?? null;

  const rewatchedDirector =
    directors
      .map((d) => ({ name: d.name, extra: d.films.reduce((n, f) => n + f.plays - 1, 0), count: d.count }))
      .filter((d) => d.extra > 0)
      .sort((a, b) => b.extra - a.extra)[0] ?? null;
  // Emerging obsession: most films by one director first watched in the last 120 days of the diary.
  const lastDay = days.at(-1);
  const emerging = lastDay
    ? (directors
        .map((d) => ({
          name: d.name,
          total: d.count,
          recent: d.films.filter((f) => f.dates[0] && dayNumber(lastDay) - dayNumber(f.dates[0]) <= 120).length,
        }))
        .filter((d) => d.recent >= 2)
        .sort((a, b) => b.recent / b.total - a.recent / a.total || b.recent - a.recent)[0] ?? null)
    : null;

  // Ratings changed since the diary entry was written.
  const secondThoughts = films
    .flatMap((f) => {
      const then = entries.find((e) => e.filmKey === f.key && e.rating !== null)?.rating;
      const now = lib.films[f.key].rating;
      return then != null && now !== null && then !== now ? [{ film: f, then, now }] : [];
    })
    .sort((a, b) => Math.abs(b.now - b.then) - Math.abs(a.now - a.then));

  const timeline = entries.flatMap((e) => {
    const f = filmMap.get(e.filmKey)!;
    return f.year === null ? [] : [{ date: e.date, release: f.year, rating: e.rating, runtime: f.meta?.runtime ?? null, name: f.name }];
  });

  const ratingCounts = Array.from({ length: 10 }, (_, i) => ({
    stars: (i + 1) / 2,
    count: ratedFilms.filter((f) => f.score === (i + 1) / 2).length,
  }));

  const reviews = lib.reviews.filter((r) => scope === 'all' || (r.date && yearOf(r.date) === scope));

  const asOfYear = yearOf(lib.asOf);
  const coverage = lib.recent
    ? 'Recent entries only'
    : scope === 'all'
      ? `Everything up to ${prettyDate(lib.asOf)}`
      : scope === asOfYear && !lib.asOf.endsWith('12-31')
        ? `So far, up to ${prettyDate(lib.asOf, false)}`
        : first && yearOf(first) === scope && monthOf(first) > 0
          ? `Diary starts ${prettyDate(first)}`
          : 'The full calendar year';

  return {
    scope,
    recent: !!lib.recent,
    label: scope === 'all' ? 'All time' : String(scope),
    coverage,
    partial: scope !== 'all' && coverage !== 'The full calendar year',
    films,
    ranked,
    entries,
    totalFilms: films.length,
    diaryEntries: entries.length,
    undatedFilms: films.filter((f) => !f.dates.length).length,
    rewatches,
    hours: Math.round(minutes / 60),
    timedShare: watchCount ? timedWatches / watchCount : 0,
    avgRating: mean(ratedFilms.map((f) => f.score!)),
    ratedCount: ratedFilms.length,
    ratingCounts,
    months,
    coveredMonths: coveredMonths.length,
    activeMonth,
    quietMonth,
    bestMonth,
    streak,
    gap,
    busiest: busiest ? { date: busiest[0], count: busiest[1] } : null,
    decades,
    oldest,
    newest,
    medianRelease: median(dated.map((f) => f.year!)),
    mostRewatched: ranked.filter((f) => f.plays > 1).sort((a, b) => b.plays - a.plays),
    // Discoveries: first-time watches of older films that landed at 4★ or better.
    discoveries: ratedFilms.filter(
      (f) => f.score! >= 4 && f.year !== null && f.dates[0] && yearOf(f.dates[0]) - f.year >= 10 &&
        !lib.entries.some((e) => e.filmKey === f.key && e.rewatch),
    ),
    enrichedShare: films.length ? enriched.length / films.length : 0,
    directors,
    ratedDirectors: directors.filter((d) => d.rated >= 2).sort((a, b) => b.avg! - a.avg! || b.count - a.count),
    rewatchedDirector,
    emerging,
    genres,
    combos,
    countries,
    international,
    actors: people('male'),
    actresses: people('female'),
    series,
    runtimes,
    controversial,
    secondThoughts,
    timeline,
    reviews,
    likedCount: films.filter((f) => f.liked).length,
  };
}

export type Stats = ReturnType<typeof computeStats>;
