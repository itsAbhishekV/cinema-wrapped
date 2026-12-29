import { useState } from 'react';
import { plural, stars } from '../../lib/narrative';
import type { Tally } from '../../lib/stats';
import { hue } from '../../story/canvas';
import { Chapter, Modal, Poster, Reveal } from '../common';
import { Locked } from './taste';
import type { ChapterProps } from './types';

const PALETTE = ['#b3261e', '#e4572e', '#e3a93b', '#1f5c4d', '#2f4b7c', '#7a3b69', '#6b6f2a', '#8a5a36', '#3d3a36', '#c9776a'];
const COMMON = ['Drama', 'Comedy', 'Thriller', 'Crime', 'Action', 'Horror', 'Romance', 'Sci-Fi', 'Animation', 'Documentary', 'Western', 'War', 'Musical', 'Fantasy', 'Mystery'];

export function Genres({ stats: s, onEnrich, onOpen }: ChapterProps) {
  const [active, setActive] = useState<Tally | null>(null);
  const g = s.genres;
  const total = g.reduce((n, x) => n + x.count, 0);
  const best = g.filter((x) => x.rated >= 3).sort((a, b) => b.avg! - a.avg!).slice(0, 4);
  const absent = COMMON.filter((c) => !g.some((x) => x.name === c));
  return (
    <Chapter n={6} id="genres" tone="bone" kicker="Your genre DNA" title={<>Sequenced, <em>with concerns.</em></>}>
      {!g.length ? (
        <Locked what="genres" onEnrich={onEnrich} />
      ) : (
        <>
          <Reveal>
            <div className="orbs">
              {g.slice(0, 9).map((x, i) => {
                const size = 0.42 + 0.58 * Math.sqrt(x.count / g[0].count);
                return (
                  <button key={x.name} type="button" style={{ ['--s' as string]: size, background: PALETTE[i % PALETTE.length] }} onClick={() => setActive(x)}>
                    <b>{x.name}</b>
                    <small>{x.count}</small>
                  </button>
                );
              })}
            </div>
          </Reveal>
          <div className="stock" role="img" aria-label={g.map((x) => `${x.name} ${Math.round((x.count / total) * 100)}%`).join(', ')}>
            {g.map((x, i) => (
              <span key={x.name} style={{ flexGrow: x.count, background: PALETTE[i % PALETTE.length] }} title={`${x.name}: ${x.count}`} />
            ))}
          </div>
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
    <Chapter n={7} id="passport" tone="forest" kicker="International cinema passport" title={<>No visa. <em>Just subtitles.</em></>}>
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
          <ul className="stamps">
            {c.map((x, i) => (
              <li key={x.name}>
                <Reveal as="stamp" delay={(i % 6) * 0.09}>
                  <button type="button" className={`stamp s${hue(x.name) % 4}`} style={{ rotate: `${(hue(x.name) % 15) - 7}deg` }} onClick={() => setActive(x)}>
                    <small>Admitted</small>
                    <b>{x.name}</b>
                    <span>× {x.count}</span>
                  </button>
                </Reveal>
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
