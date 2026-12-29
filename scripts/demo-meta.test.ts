import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { demoFiles } from '../src/demo/sample';
import { wikidataProvider } from '../src/enrich/wikidata';
import { buildLibrary } from '../src/lib/normalize';

test('regenerate demo metadata', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const res = await real(url, { ...init, headers: { ...(init.headers as object), 'User-Agent': 'cinema-wrapped-dev/1.0' } });
    if (!res.ok) console.log('HTTP', res.status, res.headers.get('retry-after'), String(url).slice(0, 60));
    return res;
  };
  const lib = buildLibrary(demoFiles());
  const films = Object.values(lib.films);
  const { meta, failed } = await wikidataProvider.lookup(films, {});
  for (const m of Object.values(meta)) Object.assign(m, { source: 'demo', cast: m.cast.slice(0, 12) });
  writeFileSync('src/demo/meta.json', JSON.stringify(meta));
  console.log('matched', Object.keys(meta).length, '/', films.length, 'failed', failed);
  console.log('unmatched', films.filter((f) => !meta[f.key]).map((f) => f.name));
  for (const [k, m] of Object.entries(meta)) console.log(k, m.directors.join('+'), m.runtime, m.countries.join('/'), m.genres.join('/'), m.cast.length, m.series, !!m.poster);
  expect(Object.keys(meta).length).toBeGreaterThan(20);
}, 570_000);
