import { useState } from 'react';
import { availableYears } from '../lib/stats';
import { yearOf } from '../lib/dates';
import type { Library, Scope } from '../lib/types';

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

export function Setup({ lib, initial, onStart, onBack }: { lib: Library; initial: Scope; onStart: (scope: Scope) => void; onBack: () => void }) {
  const years = availableYears(lib);
  const [scope, setScope] = useState<Scope>(initial);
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

      <p className="sends">Posters and credits come from TMDB. Only film titles and years are sent.</p>

      <div className="actions">
        <button type="button" className="ticket" onClick={() => onStart(scope)}>
          <span>Roll film</span>
          <small>{scope === 'all' ? 'The complete filmography' : `The ${scope} retrospective`}</small>
        </button>
        <button type="button" className="ghost" onClick={onBack}>
          ← Back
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
