import { parseCsv, type Row } from './csv';
import { isDate } from './dates';
import type { Entry, Film, Library, Review } from './types';
import { ExportError } from './zip';

export const filmKey = (name: string, year: number | null) =>
  `${name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()}|${year ?? ''}`;

const parseRating = (s: string | undefined): number | null => {
  const n = Number(s);
  return s && n >= 0.5 && n <= 5 ? Math.round(n * 2) / 2 : null;
};
const parseYear = (s: string | undefined): number | null => {
  const n = Number(s);
  return Number.isInteger(n) && n >= 1870 && n <= 2100 ? n : null;
};

export function cleanReview(s: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return s
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] !== '#') return named[e.toLowerCase()] ?? m;
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildLibrary(files: Record<string, string>): Library {
  const films: Record<string, Film> = {};
  const byFilmUri = new Map<string, string>();
  const warnings: string[] = [];
  let skipped = 0;
  let asOf = '';

  const seeDate = (d: string | undefined) => {
    if (d && isDate(d) && d > asOf) asOf = d;
  };

  const film = (row: Row, isFilmUri: boolean): Film | null => {
    const name = row['name'] || row['title'];
    if (!name) {
      skipped++;
      return null;
    }
    const year = parseYear(row['year']);
    const key = filmKey(name, year);
    const f = (films[key] ??= { key, name, year, uri: '', rating: null, liked: false, favorite: false });
    const uri = row['letterboxd uri'] || row['url'];
    if (isFilmUri && uri) {
      f.uri ||= uri;
      byFilmUri.set(uri, key);
    }
    return f;
  };

  const read = (path: string, label = path) => {
    const rows = parseCsv(files[path]);
    if (files[path] === undefined) warnings.push(`${label} is missing from the export.`);
    else if (!rows.length && files[path].trim().split('\n').length > 1) warnings.push(`${label} couldn’t be read.`);
    rows.forEach((r) => seeDate(r['date']));
    return rows;
  };

  read('watched.csv').forEach((r) => film(r, true));

  // ratings.csv can repeat a film; the latest dated rating wins.
  [...read('ratings.csv')]
    .sort((a, b) => (a['date'] ?? '').localeCompare(b['date'] ?? ''))
    .forEach((r) => {
      const f = film(r, true);
      const v = parseRating(r['rating']);
      if (f && v !== null) f.rating = v;
    });

  const entries: Entry[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const r of read('diary.csv')) {
    // The logged date is never a substitute for a watched date, unless the file has no such column.
    const date = r['watched date'] ?? r['date'];
    const f = film(r, false);
    if (!f) continue;
    if (!date || !isDate(date)) {
      skipped++;
      continue;
    }
    seeDate(date);
    const uri = r['letterboxd uri'] ?? '';
    const sig = `${f.key}|${date}|${uri}`;
    if (seen.has(sig)) {
      duplicates++;
      continue;
    }
    seen.add(sig);
    entries.push({
      filmKey: f.key,
      date,
      rating: parseRating(r['rating']),
      rewatch: /^(yes|true|1)$/i.test(r['rewatch'] ?? ''),
      tags: (r['tags'] ?? '').split(',').map((t) => t.trim()).filter(Boolean),
      uri,
    });
  }
  entries.sort((a, b) => a.date.localeCompare(b.date));

  const reviews: Review[] = [];
  const seenReview = new Set<string>();
  for (const r of read('reviews.csv')) {
    const f = film(r, false);
    const text = cleanReview(r['review'] ?? '');
    if (!f || !text) continue;
    const date = [r['watched date'], r['date']].find((d) => d && isDate(d)) ?? '';
    const sig = `${f.key}|${date}|${text}`;
    if (seenReview.has(sig)) continue;
    seenReview.add(sig);
    reviews.push({ filmKey: f.key, date, rating: parseRating(r['rating']), text });
  }

  parseCsv(files['likes/films.csv']).forEach((r) => {
    const f = film(r, true);
    if (f) f.liked = true;
  });

  const profile = parseCsv(files['profile.csv'], ['username'])[0] ?? {};
  (profile['favorite films'] ?? '').split(',').forEach((u) => {
    const key = byFilmUri.get(u.trim());
    if (key) films[key].favorite = true;
  });

  const lists = Object.entries(files)
    .filter(([p]) => p.startsWith('lists/'))
    .map(([path, text]) => {
      const meta = parseCsv(text, ['date', 'name', 'url'])[0];
      return { name: meta?.['name'] || path.slice(6, -4), count: parseCsv(text, ['position', 'name']).length };
    });

  if (!Object.keys(films).length) {
    throw new ExportError('We opened the export but found no films in it. Log or rate a few, then export again.');
  }
  if (skipped) warnings.push(`${skipped} malformed row${skipped > 1 ? 's were' : ' was'} skipped.`);
  if (duplicates) warnings.push(`${duplicates} duplicate diary row${duplicates > 1 ? 's were' : ' was'} ignored.`);

  const username = profile['username'] ?? '';
  return {
    username,
    displayName: profile['given name'] || username || 'You',
    films,
    entries,
    reviews,
    lists,
    watchlistCount: parseCsv(files['watchlist.csv']).length,
    asOf: asOf || new Date().toISOString().slice(0, 10),
    warnings,
  };
}
