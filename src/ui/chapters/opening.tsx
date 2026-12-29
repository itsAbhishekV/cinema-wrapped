import { useState } from 'react';
import { MONTHS, prettyDate } from '../../lib/dates';
import { plural, stars } from '../../lib/narrative';
import type { ScopedFilm } from '../../lib/stats';
import { Chapter, Counter, Modal, Poster, Reveal } from '../common';
import type { ChapterProps } from './types';

export function YearInCinema({ stats: s, name }: ChapterProps) {
  const posters = s.ranked.filter((f) => f.meta?.poster).slice(0, 14);
  // One film each is not a ranking, so only repeat directors count.
  const directors = s.directors.filter((d) => d.count > 1).slice(0, 3);
  const cells: [string, number | null, string, number?][] = [
    ['Diary entries', s.diaryEntries, plural(s.rewatches, 'rewatch', 'rewatches')],
    ['Hours of cinema', s.hours, s.timedShare >= 0.995 ? 'from listed runtimes' : s.timedShare > 0 ? `estimate · ${Math.round(s.timedShare * 100)}% real runtimes` : 'estimate · 110 min per film'],
    ['Average rating', s.avgRating, `out of 5 · ${s.ratedCount} rated`, 2],
    ['Directors', s.directors.length || null, 'unique filmmakers'],
    ['Countries', s.countries.length || null, 'of production'],
  ];
  return (
    <Chapter n={1} id="year" tone="opening" kicker={s.recent ? `Your last ${plural(s.diaryEntries, 'diary entry', 'diary entries')}` : s.coverage} title={s.recent ? <>{name}’s <em>recent</em> watches</> : <>{name}’s <em>{s.scope === 'all' ? 'life' : s.label}</em> in cinema</>}>
      {posters.length > 4 && (
        <div className="marquee" aria-hidden>
          <div>
            {[...posters, ...posters].map((f, i) => (
              <Poster key={i} film={f} />
            ))}
          </div>
        </div>
      )}
      <Reveal className="opening-number">
        <strong>
          <Counter value={s.totalFilms} />
        </strong>
        <span>{s.totalFilms === 1 ? 'film' : 'films'} watched{s.undatedFilms > 0 && ` · ${s.undatedFilms} without a diary date`}</span>
      </Reveal>
      <dl className="statline">
        {cells.map(
          ([label, value, note, decimals], i) =>
            value !== null && (
              <Reveal key={label} delay={i * 0.08}>
                <dt>{label}</dt>
                <dd>
                  <Counter value={value} decimals={decimals} />
                </dd>
                <small>{note}</small>
              </Reveal>
            ),
        )}
      </dl>
      {directors.length > 0 && (
        <Reveal className="top-directors">
          <h3>Top directors</h3>
          <ol>
            {directors.map((d) => (
              <li key={d.name}>
                <b>{d.name}</b>
                <small>{plural(d.count, 'film')}</small>
              </li>
            ))}
          </ol>
        </Reveal>
      )}
      {s.totalFilms < 8 && <p className="aside">A short reel so far. Every number here is real, there just aren’t many of them yet.</p>}
    </Chapter>
  );
}

export function Calendar({ stats: s, onOpen }: ChapterProps) {
  const [open, setOpen] = useState<number | null>(null);
  const month = open === null ? null : s.months[open];
  const pick = (f: ScopedFilm) => {
    setOpen(null);
    onOpen(f);
  };
  // A dozen months of blanks would be misleading for a handful of recent entries.
  if (s.recent)
    return (
      <Chapter n={2} id="calendar" tone="paper" kicker="Your latest watches" title={<>Fresh off <em>the reel.</em></>}>
        <ol className="latest">
          {[...s.entries].reverse().map((e, i) => {
            const film = s.films.find((f) => f.key === e.filmKey)!;
            return (
              <li key={i}>
                <Poster film={film} onOpen={onOpen} />
                <small>{prettyDate(e.date, false)}</small>
              </li>
            );
          })}
        </ol>
      </Chapter>
    );
  return (
    <Chapter n={2} id="calendar" tone="paper" kicker="Your cinema calendar" title={<>Twelve reels, <em>unevenly exposed.</em></>}>
      {!s.entries.length ? (
        <p className="empty">No dated diary entries here. Log films with a watch date and this fills up.</p>
      ) : (
        <>
          <Reveal className="headline-facts">
            {s.activeMonth && (
              <p>
                <span>Loudest month</span>
                <b>{s.activeMonth.name}</b>
                {plural(s.activeMonth.count, 'watch', 'watches')}
              </p>
            )}
            {s.quietMonth && (
              <p>
                <span>Quietest month</span>
                <b>{s.quietMonth.name}</b>
                {plural(s.quietMonth.count, 'watch', 'watches')}
              </p>
            )}
            {s.bestMonth && (
              <p>
                <span>Best-rated month</span>
                <b>{s.bestMonth.name}</b>
                {stars(s.bestMonth.avg)} average
              </p>
            )}
          </Reveal>
          <ol className="strips">
            {s.months.map((m) => (
              <li key={m.index} className={`${m.count ? '' : 'blank'} ${m.index === s.activeMonth?.index ? 'peak' : ''}`}>
                <button type="button" disabled={!m.count} onClick={() => setOpen(m.index)} aria-label={`${m.name}: ${plural(m.count, 'watch', 'watches')}. Show films`}>
                  <span className="month">{m.name.slice(0, 3)}</span>
                  <span className="frames">
                    {m.watches.map((w, i) => (
                      <span key={i} className="frame">
                        <Poster film={w.film} />
                      </span>
                    ))}
                    {!m.count && <span className="unexposed">{m.covered ? 'unexposed' : s.scope !== 'all' && `${s.scope}-${String(m.index + 1).padStart(2, '0')}` > s.entries.at(-1)!.date.slice(0, 7) ? 'not yet' : 'before the diary'}</span>}
                  </span>
                  <span className="meta">
                    <b>{m.count}</b>
                    <small>
                      {m.avg !== null && stars(Math.round(m.avg * 10) / 10)}
                      {m.genre && ` · ${m.genre}`}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="aside">
            {s.scope === 'all' && 'Months are combined across every year. '}
            Monthly average: {(s.diaryEntries / Math.max(1, s.coveredMonths)).toFixed(1)} watches. Tap a strip to see what was on.
          </p>
        </>
      )}
      {month && (
        <Modal label={`${MONTHS[month.index]} films`} onClose={() => setOpen(null)}>
          <h3>{month.name}</h3>
          <ul className="watchlist">
            {month.watches.map((w, i) => (
              <li key={i}>
                <Poster film={w.film} onOpen={pick} />
                <span>
                  <b>{w.film.name}</b>
                  <small>
                    {prettyDate(w.entry.date)} · {stars(w.entry.rating)}
                    {w.entry.rewatch && ' · rewatch'}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </Chapter>
  );
}
