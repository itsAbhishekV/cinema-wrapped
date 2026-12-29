import { existsSync, readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { describe, expect, test } from 'vitest';
import meta from '../src/demo/meta.json';
import { demoFiles } from '../src/demo/sample';
import { chooseMatch, parseFacts, type Facts } from '../src/enrich/wikidata';
import { parseCsv } from '../src/lib/csv';
import { directorTake, easterEgg, personality } from '../src/lib/narrative';
import { buildLibrary, cleanReview } from '../src/lib/normalize';
import { availableYears, computeStats } from '../src/lib/stats';
import type { MetaMap } from '../src/lib/types';
import { analyzeWriting } from '../src/lib/writing';
import { extractExport } from '../src/lib/zip';

const DIARY = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n';
const zipOf = async (files: Record<string, string>) => {
  const z = new JSZip();
  Object.entries(files).forEach(([k, v]) => z.file(k, v));
  return z.generateAsync({ type: 'uint8array' });
};

describe('zip', () => {
  test('handles a wrapper folder and ignores deleted/orphaned', async () => {
    const out = await extractExport(
      await zipOf({ 'x/diary.csv': DIARY, 'x/deleted/diary.csv': 'no', 'x/orphaned/diary.csv': 'no', '__MACOSX/x/._diary.csv': 'junk' }),
    );
    expect(Object.keys(out)).toEqual(['diary.csv']);
  });
  test('rejects non-exports with a readable message', async () => {
    await expect(extractExport(await zipOf({ 'a.txt': 'hi' }))).rejects.toThrow(/Letterboxd export/);
    await expect(extractExport(new Uint8Array([1, 2, 3]))).rejects.toThrow(/couldn’t open/);
    await expect(extractExport(new Uint8Array(), 'x.zip')).rejects.toThrow(/empty/);
    await expect(extractExport(new Uint8Array([1]), 'diary.csv')).rejects.toThrow(/ZIP/);
  });
});

describe('parsing', () => {
  test('finds the header under a list preamble, tolerates BOM and ragged rows', () => {
    const list = 'Letterboxd list export v7\nDate,Name,Tags,URL,Description\n2025-01-01,L,,u,\n\nPosition,Name,Year,URL,Description\n1,Heat,1995';
    expect(parseCsv(list, ['position', 'name'])[0]).toMatchObject({ name: 'Heat', year: '1995', url: '' });
    expect(parseCsv('\uFEFFName,Year\nHeat,1995')[0].name).toBe('Heat');
    expect(parseCsv('garbage')).toEqual([]);
  });
  test('cleans review markup without inventing text', () => {
    expect(cleanReview('<b><i>what &amp; why?</i></b><br>ok &#128298; &#999999999;')).toBe('what & why?\nok 🔪 &#999999999;');
  });
  test('dedupes, counts rewatches, separates watched date from logged date', () => {
    const lib = buildLibrary({
      'diary.csv':
        DIARY +
        '2026-02-02,Heat,1995,a,4,,,2025-12-31\n2026-03-01,Heat,1995,b,5,,,2026-03-01\n2026-03-01,Heat,1995,b,5,,,2026-03-01\n' +
        '2026-03-02,Ran,1985,c,,Yes,,2026-03-02\n2026-03-03,,1990,d,3,,,2026-03-03\n2026-03-03,Bad,1990,e,9,,,not-a-date\n',
      'watched.csv': 'Date,Name,Year,Letterboxd URI\n2026-01-01,Heat,1995,f1\n2026-01-01,Undated,2000,f2\n',
      'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n2026-04-01,Heat,1995,f1,3\n',
    });
    const s = computeStats(lib, {}, 2026);
    expect(s).toMatchObject({ totalFilms: 2, diaryEntries: 2, rewatches: 2 });
    expect(s.avgRating).toBe(5);
    const all = computeStats(lib, {}, 'all');
    expect(all).toMatchObject({ totalFilms: 3, diaryEntries: 3, undatedFilms: 1 });
    expect(availableYears(lib)).toEqual([2026, 2025]);
    expect(lib.warnings.join()).toMatch(/duplicate/);
    expect(lib.warnings.join()).toMatch(/skipped/);
  });
  test('survives a near-empty export', () => {
    const lib = buildLibrary({ 'watched.csv': 'Date,Name,Year,Letterboxd URI\n2026-01-01,Solo,,x\n' });
    for (const scope of ['all', 2026] as const) {
      const s = computeStats(lib, {}, scope);
      expect(personality(s).evidence.length).toBeGreaterThan(0);
      expect(directorTake(s)).toBeNull();
      expect(easterEgg(s)).toBeTruthy();
    }
    expect(() => buildLibrary({ 'diary.csv': DIARY })).toThrow(/no films/);
  });
  test('streaks and gaps', () => {
    const lib = buildLibrary({
      'diary.csv': DIARY + ['01-01', '01-02', '01-03', '01-20'].map((d, i) => `2026-${d},F${i},2000,${i},3,,,2026-${d}`).join('\n'),
    });
    const s = computeStats(lib, {}, 2026);
    expect(s.streak).toMatchObject({ length: 3, from: '2026-01-01', to: '2026-01-03' });
    expect(s.gap.days).toBe(17);
    expect(s.coverage).toMatch(/^So far, up to /);
  });
});

describe('enrichment matching', () => {
  const facts = (years: number[], names: string[]): Facts => ({
    names: new Set(names), years, directors: ['D'], genres: [], countries: [], runtime: null, cast: [], series: null,
  });
  const c = (qid: string, title: string, rank = 0) => ({ qid, title, poster: null, rank });
  test('requires year and title to agree', () => {
    const f = new Map([['a', facts([1960], ['Heat'])], ['b', facts([1995], ['Heat'])], ['z', facts([1995], ['Something Else'])]]);
    expect(chooseMatch({ name: 'Heat', year: 1995 }, [c('a', 'Heat (1960 film)'), c('z', 'Something Else'), c('b', 'Heat (1995 film)', 2)], f)?.qid).toBe('b');
    expect(chooseMatch({ name: 'Heat', year: 2020 }, [c('a', 'Heat'), c('b', 'Heat')], f)).toBeNull();
  });
  test('drops canon lists from series and unifies country names', () => {
    const row = (p: string, vl: string) => ({ f: { value: 'x/Q1' }, p: { value: `x/${p}` }, v: { value: 'x/Q2' }, vl: { value: vl } });
    const out = parseFacts([row('P179', "BBC's 100 Greatest Films"), row('P179', 'Dune'), row('P495', 'United States of America'), row('P136', 'crime thriller film')]).get('Q1')!;
    expect(out).toMatchObject({ series: 'Dune', countries: ['United States'], genres: ['Thriller', 'Crime'] });
  });
});

test('demo renders every statistic from metadata', () => {
  const s = computeStats(buildLibrary(demoFiles()), meta as unknown as MetaMap, 2026);
  expect(s.directors[0].count).toBeGreaterThanOrEqual(2);
  expect(s.genres.length).toBeGreaterThan(5);
  expect(s.countries.length).toBeGreaterThan(5);
});

const real = process.env.LB_EXPORT;
test.runIf(real && existsSync(real))('real export', async () => {
  const lib = buildLibrary(await extractExport(new Uint8Array(readFileSync(real!)), real!));
  console.log('warnings', lib.warnings, 'asOf', lib.asOf);
  for (const scope of [...availableYears(lib), 'all' as const]) {
    const s = computeStats(lib, {}, scope);
    console.log(
      s.label, s.coverage, '| films', s.totalFilms, 'entries', s.diaryEntries, 'rewatch', s.rewatches, 'avg', s.avgRating?.toFixed(2),
      '| months', s.months.map((m) => (m.covered ? m.count : '·')).join(','), '| streak', s.streak.length, 'gap', s.gap.days,
      '|', personality(s).title, '| top', s.ranked.slice(0, 4).map((f) => f.name).join(', '),
    );
  }
  const w = analyzeWriting(lib.reviews);
  console.log('reviews', w.count, 'words', w.totalWords, 'stretched', w.stretched, 'caps', w.shouted, w.themes, w.words.slice(0, 8), w.phrases);
});
