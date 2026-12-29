import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { personality } from '../lib/narrative';
import { availableYears, computeStats, DEFAULT_RUNTIME, type ScopedFilm } from '../lib/stats';
import type { Library, MetaMap, Scope } from '../lib/types';
import { Calendar, YearInCinema } from './chapters/opening';
import { Obsessions, Reviews, Soundtrack, Verdict } from './chapters/closing';
import { Directors, PersonalityChapter, TopFilms } from './chapters/taste';
import { Genres, Passport } from './chapters/world';
import { FilmDetail, Modal } from './common';

const StoryStudio = lazy(() => import('./StoryStudio'));
const NAMES = ['Year', 'Calendar', 'Personality', 'Directors', 'Films', 'Genres', 'Passport', 'Obsessions', 'Soundtrack', 'Reviews', 'Verdict'];
const IDS = ['year', 'calendar', 'personality', 'directors', 'films', 'genres', 'passport', 'obsessions', 'soundtrack', 'reviews', 'verdict'];

interface Props {
  lib: Library;
  meta: MetaMap;
  scope: Scope;
  notice: string | null;
  onScope: (s: Scope) => void;
  onEnrich: () => void;
  onRestart: () => void;
  onBack: () => void;
}

export function Wrapped({ lib, meta, scope, notice, onScope, onEnrich, onRestart, onBack }: Props) {
  const stats = useMemo(() => computeStats(lib, meta, scope), [lib, meta, scope]);
  const persona = useMemo(() => personality(stats), [stats]);
  const [active, setActive] = useState(1);
  const [film, setFilm] = useState<ScopedFilm | null>(null);
  const [studio, setStudio] = useState(false);
  const [about, setAbout] = useState(false);
  const data = useMemo(() => ({ stats, persona, name: lib.displayName }), [stats, persona, lib.displayName]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.chapter))),
      { rootMargin: '-45% 0px -54% 0px' },
    );
    document.querySelectorAll('[data-chapter]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jump = (n: number) => document.getElementById(IDS[Math.max(0, Math.min(IDS.length - 1, n - 1))])?.scrollIntoView();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('select, input')) return;
      if (e.key === 'ArrowRight') jump(active + 1);
      if (e.key === 'ArrowLeft') jump(active - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const props = { stats, persona, name: lib.displayName, onOpen: setFilm, onEnrich: lib.isDemo ? onRestart : onEnrich };

  return (
    <>
      <nav className="bar" aria-label="Wrapped controls">
        <button type="button" onClick={onBack} aria-label="Back" title="Back">←</button>
        <button type="button" className="brand" onClick={onRestart} title="Start over">
          <span className="wordmark">Aftercredits</span>
        </button>
        {!lib.recent && (
          <select value={String(scope)} onChange={(e) => onScope(e.target.value === 'all' ? 'all' : Number(e.target.value))} aria-label="Year">
            {availableYears(lib).map((y) => <option key={y} value={y}>{y}</option>)}
            <option value="all">All time</option>
          </select>
        )}
        <button type="button" onClick={() => setAbout(true)} aria-label="How this is calculated">?</button>
        <button type="button" className="share" onClick={() => setStudio(true)}>Share</button>
        <div className="progress" aria-hidden><i style={{ width: `${(active / IDS.length) * 100}%` }} /></div>
      </nav>
      <ol className="rail" aria-label="Chapters">
        {IDS.map((id, i) => (
          <li key={id}>
            <button type="button" aria-current={active === i + 1 ? 'step' : undefined} onClick={() => jump(i + 1)}>
              <span>{NAMES[i]}</span>
            </button>
          </li>
        ))}
      </ol>
      <main className="wrapped">
        {(lib.isDemo || lib.recent || notice) && (
          <p className="notice" role="status">
            {lib.isDemo ? <>Sample screening with a fictional viewer. <button type="button" className="link" onClick={onRestart}>Use my own export</button></> : lib.recent ? <>Quick preview from your last {lib.entries.length} diary entries. <button type="button" className="link" onClick={onRestart}>Upload your export for the full year</button></> : notice}
          </p>
        )}
        <YearInCinema {...props} />
        <Calendar {...props} />
        <PersonalityChapter {...props} />
        <Directors {...props} />
        <TopFilms {...props} />
        <Genres {...props} />
        <Passport {...props} />
        <Obsessions {...props} />
        <Soundtrack {...props} />
        <Reviews {...props} />
        <Verdict {...props} onShare={() => setStudio(true)} onReplay={() => jump(1)} />
        <footer className="legal">
          <p>
            An independent fan project, not affiliated with Letterboxd.
            {Object.values(meta).some((m) => m.source === 'tmdb')
              ? ' This product uses the TMDB API but is not endorsed or certified by TMDB.'
              : ' Film data from Wikidata (CC0); poster images from Wikipedia remain the property of their rights holders.'}
          </p>
          <button type="button" className="link" onClick={() => setAbout(true)}>How these numbers work</button>
        </footer>
      </main>
      {film && (
        <Modal label={film.name} onClose={() => setFilm(null)}>
          <FilmDetail film={film} review={stats.reviews.find((r) => r.filmKey === film.key)?.text} />
        </Modal>
      )}
      {about && (
        <Modal label="How this is calculated" onClose={() => setAbout(false)}>
          <h3>How the numbers work</h3>
          <dl className="method">
            <dt>Which watches count</dt>
            <dd>A year uses diary <em>watched dates</em>, never release dates or the date you logged. “All time” also includes films marked watched with no diary date.</dd>
            <dt>Films vs entries</dt>
            <dd>A film counts once however often you watched it. A rewatch is an entry you flagged, or a repeat of a film already in your diary.</dd>
            <dt>Ratings</dt>
            <dd>A year uses the latest diary rating from that year. All time uses your current rating. Unrated films are left out of averages.</dd>
            <dt>Hours</dt>
            <dd>Listed runtimes where found, {DEFAULT_RUNTIME} minutes otherwise, times each viewing. Treat it as an estimate.</dd>
            <dt>Directors, genres, countries, cast</dt>
            <dd>Not in the export. Matched by title and release year; {Math.round(stats.enrichedShare * 100)}% of this cut matched. Unmatched films are left out of those stats. Genre tags are simplified, and cast counts include voice roles.</dd>
            <dt>Personality</dt>
            <dd>A playful score over your genres, release years, ratings, rewatches and pacing. Not science.</dd>
          </dl>
          {lib.warnings.length > 0 && <><h4>Notes about your export</h4><ul>{lib.warnings.map((w) => <li key={w}>{w}</li>)}</ul></>}
        </Modal>
      )}
      {studio && (
        <Suspense fallback={null}>
          <StoryStudio data={data} onClose={() => setStudio(false)} />
        </Suspense>
      )}
    </>
  );
}
