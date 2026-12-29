# Aftercredits — Letterboxd Wrapped

Turns a Letterboxd data export (ZIP) into an 11-chapter cinematic retrospective with downloadable 1080×1920 story cards.

**Live:** https://itsabhishekv.github.io/cinema-wrapped/

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # parser, stats and matching tests
npm run build      # static site in dist/, host anywhere
```

Set `VITE_SITE_URL=yourdomain.com` when building to print your address on story cards.

## Layout

| Path | Job |
| --- | --- |
| `src/lib/zip.ts`, `csv.ts`, `normalize.ts` | Read and clean the export |
| `src/lib/stats.ts`, `writing.ts` | Statistics |
| `src/lib/narrative.ts` | Personality, director takes, post-credits line |
| `src/enrich/` | Optional metadata (Wikipedia + Wikidata, or TMDB through the relay in `worker/` or with the visitor's key) |
| `src/ui/` | Screens and chapters |
| `src/story/` | Canvas story cards |
| `src/demo/` | Fictional sample viewer (`npx vitest run --dir scripts` regenerates its metadata) |

## Export format notes

- `diary.csv` and `reviews.csv` link to diary entries; `watched`, `ratings` and likes link to films. They are joined on title + year.
- `Watched Date` is when a film was watched. `Date` is when it was logged.
- There are no directors, genres, countries, runtimes or posters in the export.
- `deleted/` and `orphaned/` are ignored.

## Privacy

The ZIP is parsed in the browser. Only if the visitor opts in, film titles and years are sent to Wikipedia/Wikidata or TMDB, and results are cached in `localStorage`.

Browser tests: `npm run preview -- --port 4317`, then `node scripts/e2e.mjs <outDir> demo|tricky|real [zip]`.

Not affiliated with Letterboxd. TMDB's terms apply if you use that option.

## TMDB relay

`worker/` is a Cloudflare Worker that keeps the TMDB key off the client.

```sh
cd worker
npx wrangler secret put TMDB_KEY
npx wrangler deploy
```

Then build the site with `VITE_TMDB_PROXY=<worker URL>`. For local runs put `TMDB_KEY=…` in `worker/.dev.vars` and run `npx wrangler dev`.

## Thanks

- [Letterboxd](https://letterboxd.com) for the data export this is built on
- [TMDB](https://www.themoviedb.org) for posters and credits. This product uses the TMDB API but is not endorsed or certified by TMDB.
- [Wikipedia](https://www.wikipedia.org) and [Wikidata](https://www.wikidata.org) for the no-key lookup
- [Cloudflare Workers](https://workers.cloudflare.com) for the relay and [GitHub Pages](https://pages.github.com) for hosting
- [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) and [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans) and [Archivo Black](https://fonts.google.com/specimen/Archivo+Black) for the type
