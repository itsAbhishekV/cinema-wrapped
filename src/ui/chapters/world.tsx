import { useState } from 'react';
import { plural, stars } from '../../lib/narrative';
import type { Tally } from '../../lib/stats';
import { Chapter, Modal, Poster, Reveal } from '../common';
import { Locked } from './taste';
import type { ChapterProps } from './types';

const COMMON = ['Drama', 'Comedy', 'Thriller', 'Crime', 'Action', 'Horror', 'Romance', 'Sci-Fi', 'Animation', 'Documentary', 'Western', 'War', 'Musical', 'Fantasy', 'Mystery'];

export function Genres({ stats: s, onEnrich, onOpen }: ChapterProps) {
  const [active, setActive] = useState<Tally | null>(null);
  const g = s.genres;
  const best = g.filter((x) => x.rated >= 3).sort((a, b) => b.avg! - a.avg!).slice(0, 4);
  const absent = COMMON.filter((c) => !g.some((x) => x.name === c));
  return (
    <Chapter n={6} id="genres" tone="bone" title="Genres">
      {!g.length ? (
        <Locked what="genres" onEnrich={onEnrich} />
      ) : (
        <>
          <ol className="bars">
            {g.slice(0, 9).map((x) => (
              <li key={x.name}>
                <button type="button" onClick={() => setActive(x)}>
                  <b>{x.name}</b>
                  <i style={{ width: `${(x.count / g[0].count) * 100}%` }} />
                  <span>{x.count}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="aside">Films usually carry several genres, so counts add up to more than your film total.</p>
          <div className="columns">
            <div>
              <h4>You rate highest <small>min. 3 rated</small></h4>
              <ul>
                {best.map((x) => (
                  <li key={x.name}>
                    <span>{x.name}</span> <b>{stars(x.avg)}</b>
                  </li>
                ))}
                {!best.length && <li>Not enough ratings yet.</li>}
              </ul>
            </div>
            <div>
              <h4>Defining combinations</h4>
              <ul>
                {s.combos.slice(0, 4).map((c) => (
                  <li key={c.name}>
                    <span>{c.name}</span> <b>{c.count}</b>
                  </li>
                ))}
                {!s.combos.length && <li>No pairing has repeated yet.</li>}
              </ul>
            </div>
            <div>
              <h4>Barely visited</h4>
              <p>{[...g.filter((x) => x.count === 1).map((x) => x.name), ...absent].slice(0, 6).join(', ') || 'You’ve been everywhere.'}</p>
              {absent.length > 0 && <small>Not once: {absent.slice(0, 4).join(', ')}.</small>}
            </div>
          </div>
        </>
      )}
      {active && (
        <Modal label={active.name} onClose={() => setActive(null)}>
          <h3>{active.name}</h3>
          <div className="grid">
            {active.films.map((f) => (
              <Poster key={f.key} film={f} onOpen={(x) => (setActive(null), onOpen(x))} />
            ))}
          </div>
        </Modal>
      )}
    </Chapter>
  );
}

export function Passport({ stats: s, onEnrich, onOpen }: ChapterProps) {
  const [active, setActive] = useState<Tally | null>(null);
  const c = s.countries;
  const once = c.filter((x) => x.count === 1).flatMap((x) => x.films.map((f) => ({ f, country: x.name })));
  const surprise = once.filter((x) => x.f.score !== null).sort((a, b) => b.f.score! - a.f.score!)[0];
  return (
    <Chapter n={7} id="passport" tone="forest" title="Countries">
      {!c.length ? (
        <Locked what="countries of production" onEnrich={onEnrich} />
      ) : (
        <>
          <Reveal className="headline-facts">
            <p>
              <span>Countries stamped</span>
              <b>{c.length}</b>
              co-productions count for each
            </p>
            <p>
              <span>Most visited</span>
              <b>{c[0].name}</b>
              {plural(c[0].count, 'film')}
            </p>
            {s.international !== null && (
              <p>
                <span>Beyond Hollywood</span>
                <b>{Math.round(s.international * 100)}%</b>
                of films with no US production credit
              </p>
            )}
          </Reveal>
          <ul className="countries">
            {c.map((x) => (
              <li key={x.name}>
                <button type="button" onClick={() => setActive(x)}>
                  <b>{x.name}</b>
                  <span>{x.count}</span>
                </button>
              </li>
            ))}
          </ul>
          {surprise && (
            <p className="aside">
              Unexpected discovery: <button type="button" className="link" onClick={() => onOpen(surprise.f)}>{surprise.f.name}</button>, your only trip to {surprise.country}, came back with {stars(surprise.f.score)}.
            </p>
          )}
        </>
      )}
      {active && (
        <Modal label={active.name} onClose={() => setActive(null)}>
          <h3>{active.name}</h3>
          <div className="grid">
            {active.films.map((f) => (
              <Poster key={f.key} film={f} onOpen={(x) => (setActive(null), onOpen(x))} />
            ))}
          </div>
        </Modal>
      )}
    </Chapter>
  );
}
