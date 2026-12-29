import type { Film, Meta, MetaMap, Person } from '../lib/types';
import { canonicalGenres } from './genres';
import { getJson, pool } from './http';
import type { Provider } from './types';

const WIKI = 'https://en.wikipedia.org/w/api.php';
const SPARQL = 'https://query.wikidata.org/sparql';
const MALE = new Set(['Q6581097', 'Q2449503']);
const FEMALE = new Set(['Q6581072', 'Q1052281']);
const NOT_A_SERIES = /greatest|best|\blist\b|registry|feature films|top \d|\bAFI\b|\bBBC\b/i;

export const simple = (s: string) =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');

export interface Candidate { qid: string; title: string; poster: string | null; rank: number }
export interface Facts {
  names: Set<string>;
  years: number[];
  directors: string[];
  genres: string[];
  countries: string[];
  runtime: number | null;
  cast: Person[];
  series: string | null;
}

/** Picks the candidate whose release year and title both agree. Returns null rather than guess. */
export function chooseMatch(film: Pick<Film, 'name' | 'year'>, candidates: Candidate[], facts: Map<string, Facts>) {
  const want = simple(film.name);
  let best: { c: Candidate; score: number } | null = null;
  for (const c of candidates) {
    const f = facts.get(c.qid);
    if (!f || !f.directors.length) continue;
    const yearGap = film.year === null || !f.years.length ? 2 : Math.min(...f.years.map((y) => Math.abs(y - film.year!)));
    if (film.year !== null && yearGap > 1) continue;
    const names = [simple(c.title), ...[...f.names].map(simple)];
    const exact = names.includes(want);
    // Allows "Gangs of Wasseypur – Part 1" to match the article for the whole work.
    const partial = !exact && names.some((x) => x.length > 7 && (want.startsWith(x) || x.startsWith(want)));
    if (!exact && !partial) continue;
    const score = (exact ? 100 : 0) - yearGap * 10 - c.rank;
    if (!best || score > best.score) best = { c, score };
  }
  return best ? { ...best.c, exact: best.score > 50 } : null;
}

const PAGE_PARAMS = {
  action: 'query', format: 'json', origin: '*', redirects: '1',
  prop: 'pageprops|pageimages', ppprop: 'wikibase_item', piprop: 'thumbnail', pithumbsize: '500', pilicense: 'any', pilimit: '50',
};

const toCandidate = (p: any, rank: number): Candidate => ({
  qid: p.pageprops.wikibase_item, title: p.title, poster: p.thumbnail?.source ?? null, rank,
});

/** Guesses the usual article names and fetches them 50 at a time, which keeps request counts tiny. */
export const titleGuesses = (f: Pick<Film, 'name' | 'year'>) => {
  const name = f.name.replace(/[#<>[\]{}|_]/g, ' ').replace(/\s+/g, ' ').trim();
  return name ? [...(f.year ? [`${name} (${f.year} film)`] : []), `${name} (film)`, name] : [];
};

async function byTitles(films: Film[], candidates: Map<string, Candidate[]>, signal?: AbortSignal) {
  const titles = [...new Set(films.flatMap(titleGuesses))];
  const pages = new Map<string, any>();
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const json = await getJson(`${WIKI}?${new URLSearchParams({ ...PAGE_PARAMS, titles: batch.join('|') })}`, {}, signal);
    const alias = new Map<string, string>(
      [...(json.query?.normalized ?? []), ...(json.query?.redirects ?? [])].map((r: any) => [r.from, r.to]),
    );
    const found = new Map(Object.values<any>(json.query?.pages ?? {}).map((p) => [p.title, p]));
    for (const t of batch) {
      let to = t;
      for (let hop = 0; hop < 3 && alias.has(to); hop++) to = alias.get(to)!;
      const page = found.get(to);
      if (page?.pageprops?.wikibase_item) pages.set(t, page);
    }
  }
  for (const film of films) {
    const hits = titleGuesses(film).flatMap((t, i) => (pages.has(t) ? [toCandidate(pages.get(t), i)] : []));
    candidates.set(film.key, hits);
  }
}

async function search(film: Film, signal?: AbortSignal): Promise<Candidate[]> {
  const params = new URLSearchParams({
    ...PAGE_PARAMS, generator: 'search', gsrsearch: `${film.name.replace(/[–—]/g, ' ')} ${film.year ?? ''} film`,
    gsrlimit: '7', gsrnamespace: '0',
  });
  const json = await getJson(`${WIKI}?${params}`, {}, signal);
  return Object.values<any>(json.query?.pages ?? {})
    .filter((p) => p.pageprops?.wikibase_item)
    .map((p) => toCandidate(p, p.index ?? 9));
}

async function fetchFacts(qids: string[], signal?: AbortSignal): Promise<Map<string, Facts>> {
  const query = `SELECT ?f ?p ?v ?vl ?g WHERE {
    VALUES ?f { ${qids.map((q) => 'wd:' + q).join(' ')} }
    {
      VALUES ?p { wdt:P57 wdt:P136 wdt:P31 wdt:P495 wdt:P2047 wdt:P161 wdt:P725 wdt:P179 wdt:P577 }
      ?f ?p ?v .
      OPTIONAL { ?v rdfs:label ?en FILTER(lang(?en) = "en") }
      OPTIONAL { ?v rdfs:label ?mul FILTER(lang(?mul) = "mul") }
      BIND(COALESCE(?en, ?mul) AS ?vl)
      OPTIONAL { ?v wdt:P21 ?g }
    } UNION {
      VALUES ?p { rdfs:label skos:altLabel wdt:P1476 }
      ?f ?p ?v FILTER(lang(?v) IN ("en", "mul") || ?p = wdt:P1476)
    }
  }`;
  const json = await getJson(
    SPARQL,
    { method: 'POST', headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }) },
    signal,
  );
  return parseFacts(json.results.bindings);
}

export function parseFacts(rows: any[]): Map<string, Facts> {
  const out = new Map<string, Facts & { genreLabels: Set<string> }>();
  for (const row of rows) {
    const qid = row.f.value.split('/').pop();
    let f = out.get(qid);
    if (!f) out.set(qid, (f = { names: new Set(), years: [], directors: [], genres: [], countries: [], runtime: null, cast: [], series: null, genreLabels: new Set() }));
    const prop = row.p.value.split(/[/#]/).pop();
    const label: string | undefined = row.vl?.value;
    const add = (list: string[]) => label && !list.includes(label) && list.push(label);
    if (prop === 'label' || prop === 'altLabel' || prop === 'P1476') f.names.add(row.v.value);
    else if (prop === 'P577') f.years.push(Number(row.v.value.slice(0, 4)));
    else if (prop === 'P2047') {
      const m = Math.round(Number(row.v.value));
      if (m >= 1 && m <= 900) f.runtime = f.runtime ? Math.min(f.runtime, m) : m;
    } else if (prop === 'P57') add(f.directors);
    else if (prop === 'P495') label && add(f.countries);
    else if (prop === 'P136' || prop === 'P31') label && f.genreLabels.add(label);
    else if (prop === 'P179') {
      // Wikidata also files canon lists and studio slates as "series"; those aren't franchises.
      if (label && !NOT_A_SERIES.test(label)) f.series ??= label;
    }
    else if (label && !f.cast.some((p) => p.name === label)) {
      const g = row.g?.value.split('/').pop();
      f.cast.push({ name: label, gender: MALE.has(g) ? 'male' : FEMALE.has(g) ? 'female' : null });
    }
  }
  out.forEach((f) => {
    f.genres = canonicalGenres([...f.genreLabels]);
    f.countries = [...new Set(f.countries.map((c) => c.replace(/^United States of America$/, 'United States').replace(/^People's Republic of China$/, 'China')))];
  });
  return out;
}

export const wikidataProvider: Provider = {
  id: 'wikidata',
  async lookup(films, { onProgress, signal }) {
    const meta: MetaMap = {};
    const candidates = new Map<string, Candidate[]>();
    const facts = new Map<string, Facts>();
    const asked = new Set<string>();
    let failed = 0;

    const readCredits = async (targets: Film[]) => {
      const qids = [...new Set(targets.flatMap((f) => candidates.get(f.key) ?? []).map((c) => c.qid))].filter((q) => !asked.has(q));
      for (let i = 0; i < qids.length; i += 60) {
        signal?.throwIfAborted();
        const batch = qids.slice(i, i + 60);
        batch.forEach((q) => asked.add(q));
        try {
          (await fetchFacts(batch, signal)).forEach((v, k) => facts.set(k, v));
        } catch (e) {
          if (signal?.aborted) throw e;
          failed++;
        }
      }
    };
    const settle = (film: Film) => {
      const match = chooseMatch(film, candidates.get(film.key) ?? [], facts);
      if (!match) return false;
      const { names: _n, years: _y, genreLabels: _g, ...f } = facts.get(match.qid) as Facts & { genreLabels?: unknown };
      // A partial match is the whole work, so its runtime would overstate a single part.
      if (!match.exact) f.runtime = null;
      meta[film.key] = { ...f, poster: match.poster, community: null, source: 'wikidata' } satisfies Meta;
      return true;
    };

    onProgress?.(0, films.length, 'Finding your films');
    await byTitles(films, candidates, signal);
    onProgress?.(0, films.length, 'Reading the credits');
    await readCredits(films);
    const misses = films.filter((f) => !settle(f));

    // Stragglers are searched one by one, politely.
    let done = films.length - misses.length;
    let strikes = 0;
    for (const film of misses) {
      signal?.throwIfAborted();
      onProgress?.(done++, films.length, `Searching for ${film.name}`);
      if (strikes >= 3) {
        failed++;
        continue;
      }
      try {
        candidates.set(film.key, await search(film, signal));
        await readCredits([film]);
        settle(film);
        strikes = 0;
        await new Promise((r) => setTimeout(r, 400));
      } catch (e) {
        if (signal?.aborted) throw e;
        failed++;
        strikes++;
      }
    }
    return { meta, failed };
  },
};
