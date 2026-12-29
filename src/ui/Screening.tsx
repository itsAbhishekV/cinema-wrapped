import { useState } from 'react';
import { TMDB_PROXY } from '../enrich/tmdb';
import { availableYears } from '../lib/stats';
import { yearOf } from '../lib/dates';
import type { Library, Scope } from '../lib/types';

export type Source = { kind: 'wikidata' } | { kind: 'tmdb'; key: string } | { kind: 'none' };

export function Leader({ message, progress, onSkip }: { message: string; progress: number | null; onSkip?: () => void }) {
  return (
    <main className="leader" aria-busy="true">
      <div className="dial" aria-hidden>
        <i />
        <b />
      </div>
      <p className="status" role="status">
        {message}
      </p>
      <progress value={progress ?? undefined} max={1} aria-label="Progress" />
      {onSkip && (
        <button type="button" className="ghost" onClick={onSkip}>
          Skip posters and credits
        </button>
      )}
    </main>
  );
}

export function Setup({ lib, initial, onStart, onBack }: { lib: Library; initial: Scope; onStart: (scope: Scope, source: Source) => void; onBack: () => void }) {
  const years = availableYears(lib);
  const [scope, setScope] = useState<Scope>(initial);
  const [kind, setKind] = useState<Source['kind']>(TMDB_PROXY ? 'tmdb' : 'wikidata');
  const [key, setKey] = useState('');
  const films = Object.keys(lib.films).length;

  return (
    <main className="setup">
      <p className="kicker">
        <span>Reels received</span>
        <span>@{lib.username || 'you'}</span>
      </p>
      <h1>
        {lib.entries.length} diary entries. <em>Which cut are we screening?</em>
      </h1>
      <div className="chips" role="radiogroup" aria-label="Year">
        {years.map((y) => (
          <button key={y} type="button" role="radio" aria-checked={scope === y} onClick={() => setScope(y)}>
            {y}
            <small>{lib.entries.filter((e) => yearOf(e.date) === y).length} logs</small>
          </button>
        ))}
        <button type="button" role="radio" aria-checked={scope === 'all'} onClick={() => setScope('all')}>
          All time
          <small>{films} films</small>
        </button>
      </div>

      <fieldset>
        <legend>Posters, directors, genres and countries aren’t in the export. Fetch them?</legend>
        <label>
          <input type="radio" name="src" checked={kind === 'wikidata'} onChange={() => setKind('wikidata')} />
          <span>
            <b>Yes, from Wikipedia + Wikidata</b> Free, no key. Sends only film titles and years.
          </span>
        </label>
        <label>
          <input type="radio" name="src" checked={kind === 'tmdb'} onChange={() => setKind('tmdb')} />
          <span>
            <b>{TMDB_PROXY ? 'Yes, from TMDB' : 'Yes, from TMDB with my key'}</b> Better matching, plus audience scores.{TMDB_PROXY ? ' Sends only titles and years, through this site’s relay.' : ' Your key is not saved.'}
          </span>
        </label>
        {kind === 'tmdb' && !TMDB_PROXY && (
          <input
            type="password"
            className="key"
            value={key}
            onChange={(e) => setKey(e.target.value.trim())}
            placeholder="TMDB API key or read access token"
            aria-label="TMDB API key"
            autoComplete="off"
          />
        )}
        <label>
          <input type="radio" name="src" checked={kind === 'none'} onChange={() => setKind('none')} />
          <span>
            <b>No, keep it offline</b> Director, genre and country chapters stay locked.
          </span>
        </label>
      </fieldset>

      <div className="actions">
        <button type="button" className="ticket" disabled={kind === 'tmdb' && !TMDB_PROXY && !key} onClick={() => onStart(scope, kind === 'tmdb' ? { kind, key } : { kind })}>
          <span>Roll film</span>
          <small>{scope === 'all' ? 'The complete filmography' : `The ${scope} retrospective`}</small>
        </button>
        <button type="button" className="ghost" onClick={onBack}>
          Different file
        </button>
      </div>
      {lib.warnings.length > 0 && (
        <details>
          <summary>Projectionist’s notes ({lib.warnings.length})</summary>
          <ul>
            {lib.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
