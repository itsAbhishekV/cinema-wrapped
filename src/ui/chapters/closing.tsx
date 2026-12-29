import { useState } from 'react';
import { MONTHS, prettyDate } from '../../lib/dates';
import { easterEgg, plural, stars } from '../../lib/narrative';
import { mean, median } from '../../lib/stats';
import { analyzeWriting } from '../../lib/writing';
import { Chapter, Poster, Reveal } from '../common';
import type { ChapterProps } from './types';

export function Obsessions({ stats: s }: ChapterProps) {
  const films = (n: number) => plural(n, 'film');
  const clip = (label: string, value: string | number | undefined | null, note?: string) =>
    value === undefined || value === null || value === '' ? null : { label, value: String(value), note };
  const items = [
    clip('Most watched actor', s.actors[0]?.name, s.actors[0] && films(s.actors[0].count)),
    clip('Most watched actress', s.actresses[0]?.name, s.actresses[0] && films(s.actresses[0].count)),
    clip('Franchise problem', s.series[0]?.name, s.series[0] && `${films(s.series[0].count)} from the series`),
    clip('Home decade', s.decades[0]?.name, s.decades[0] && films(s.decades[0].count)),
    clip('Oldest film', s.oldest?.name, String(s.oldest?.year ?? '')),
    clip('Newest film', s.newest?.name, String(s.newest?.year ?? '')),
    clip('Preferred runtime', s.runtimes[0]?.name, s.runtimes[0] && films(s.runtimes[0].count)),
    clip('Most rewatched', s.mostRewatched[0]?.name, s.mostRewatched[0] && `${s.mostRewatched[0].plays} viewings`),
    clip('Longest streak', s.streak.length > 0 ? plural(s.streak.length, 'day') : null, s.streak.length > 1 ? `${prettyDate(s.streak.from)} → ${prettyDate(s.streak.to)}` : 'never two days running'),
    clip('Busiest day', s.busiest && s.busiest.count > 1 ? prettyDate(s.busiest.date) : null, s.busiest ? films(s.busiest.count) : ''),
    clip('Longest intermission', s.gap.days > 1 ? `${s.gap.days} days` : null, s.gap.days > 1 ? `${prettyDate(s.gap.from)} → ${prettyDate(s.gap.to)}, between entries` : ''),
    clip('Highest-rated month', s.bestMonth?.name, s.bestMonth ? `${stars(s.bestMonth.avg)} average` : ''),
    s.controversial &&
      clip(
        'Hottest take',
        s.controversial.film.name,
        `You: ${stars(s.controversial.film.score)} · TMDB audience: ${stars(Math.round(s.controversial.film.meta!.community! * 10) / 10)}`,
      ),
    s.secondThoughts[0] &&
      clip('Second thoughts', s.secondThoughts[0].film.name, `${stars(s.secondThoughts[0].then)} in the diary, ${stars(s.secondThoughts[0].now)} now`),
  ].filter((x) => !!x);

  const max = Math.max(1, ...s.ratingCounts.map((r) => r.count));
  return (
    <Chapter n={8} id="obsessions" tone="newsprint" kicker="Your obsessions" title={<>Things we noticed. <em>Sorry.</em></>}>
      <ul className="clippings">
        {items.map((c, i) => (
          <li key={c.label}>
            <Reveal delay={(i % 3) * 0.08}>
              <span>{c.label}</span>
              <b>{c.value}</b>
              <small>{c.note}</small>
            </Reveal>
          </li>
        ))}
      </ul>
      {s.ratedCount > 0 && (
        <Reveal className="histogram">
          <h4>Your star economy</h4>
          <div>
            {s.ratingCounts.map((r) => (
              <p key={r.stars} aria-label={`${r.stars} stars: ${r.count}`}>
                <i>{r.count || ''}</i>
                <span style={{ height: `${(r.count / max) * 100}%` }} />
                <small>{r.stars % 1 ? '½' : r.stars}</small>
              </p>
            ))}
          </div>
        </Reveal>
      )}
      {!s.genres.length && <p className="aside">Cast, franchise and runtime stats need the credits lookup.</p>}
    </Chapter>
  );
}

export function Soundtrack({ stats: s }: ChapterProps) {
  const t = s.timeline;
  if (!t.length)
    return (
      <Chapter n={9} id="soundtrack" tone="midnight" kicker="The soundtrack of your cinema" title="Silence.">
        <p className="empty">This needs dated diary entries with release years.</p>
      </Chapter>
    );

  const start = Date.parse(t[0].date);
  const span = Math.max(1, Date.parse(t.at(-1)!.date) - start);
  const lo = Math.floor(Math.min(...t.map((p) => p.release)) / 10) * 10;
  const hi = Math.max(...t.map((p) => p.release)) + 2;
  const x = (d: string) => 60 + ((Date.parse(d) - start) / span) * 920;
  const y = (r: number) => 470 - ((r - lo) / Math.max(1, hi - lo)) * 440;
  const step = hi - lo > 60 ? 20 : 10;

  const half = Math.floor(t.length / 2);
  const halves = half >= 3 ? [t.slice(0, half), t.slice(half)] : null;
  const summary = (xs: typeof t) => ({
    release: Math.round(median(xs.map((p) => p.release))!),
    runtime: mean(xs.flatMap((p) => (p.runtime ? [p.runtime] : []))),
    rating: mean(xs.flatMap((p) => (p.rating === null ? [] : [p.rating]))),
  });
  const [a, b] = halves ? halves.map(summary) : [null, null];
  const current = s.scope === 'all' ? Number(t.at(-1)!.date.slice(0, 4)) : s.scope;
  const modern = s.films.filter((f) => f.year !== null && f.year >= current - 9).length;
  const dated = s.films.filter((f) => f.year !== null).length;
  const newShare = dated ? Math.round((modern / dated) * 100) : 0;
  const maxDecade = Math.max(...s.decades.map((d) => d.count));
  const verdicts: string[] = [];
  if (a && b) {
    if (Math.abs(b.release - a.release) >= 3) verdicts.push(b.release < a.release ? 'You drifted backwards in time.' : 'You drifted towards the new stuff.');
    if (a.runtime && b.runtime && Math.abs(b.runtime - a.runtime) >= 6) verdicts.push(b.runtime > a.runtime ? 'Your films got longer.' : 'Your films got shorter.');
    if (a.rating && b.rating && Math.abs(b.rating - a.rating) >= 0.25) verdicts.push(b.rating > a.rating ? 'You got easier to please.' : 'You got harsher.');
  }

  return (
    <Chapter n={9} id="soundtrack" tone="midnight" kicker="The soundtrack of your cinema" title={<>A mixtape of <em>{s.decades.length > 1 ? `${s.decades.length} decades.` : 'one decade.'}</em></>}>
      <Reveal>
        <svg className="timeplot" viewBox="0 0 1000 510" role="img" aria-label="Each watch plotted by date watched and film release year">
          {Array.from({ length: Math.ceil((hi - lo) / step) + 1 }, (_, i) => lo + i * step).filter((v) => v <= hi).map((v) => (
            <g key={v}>
              <line x1="60" x2="980" y1={y(v)} y2={y(v)} />
              <text x="0" y={y(v) + 5}>{v}</text>
            </g>
          ))}
          <polyline points={t.map((p) => `${x(p.date)},${y(p.release)}`).join(' ')} />
          {t.map((p, i) => (
            <circle key={i} cx={x(p.date)} cy={y(p.release)} r={4 + (p.rating ?? 1) * 1.6} className={p.rating !== null && p.rating >= 4.5 ? 'hot' : ''}>
              <title>{`${p.name} (${p.release}), watched ${prettyDate(p.date)}, ${stars(p.rating)}`}</title>
            </circle>
          ))}
          <text x="60" y="505">{MONTHS[Number(t[0].date.slice(5, 7)) - 1].slice(0, 3)} {t[0].date.slice(0, 4)}</text>
          <text x="980" y="505" textAnchor="end">{MONTHS[Number(t.at(-1)!.date.slice(5, 7)) - 1].slice(0, 3)} {t.at(-1)!.date.slice(0, 4)}</text>
        </svg>
        <p className="aside">Height is release year, left to right is when you watched. Bigger dots are higher ratings; orange is 4.5★ and up.</p>
      </Reveal>
      <div className="eq" role="img" aria-label={s.decades.map((d) => `${d.name}: ${d.count}`).join(', ')}>
        {[...s.decades].sort((p, q) => p.name.localeCompare(q.name)).map((d) => (
          <p key={d.name}>
            <span>
              {Array.from({ length: Math.max(1, Math.round((d.count / maxDecade) * 14)) }, (_, i) => <i key={i} />)}
            </span>
            <b>{d.count}</b>
            <small>{d.name}</small>
          </p>
        ))}
      </div>
      <Reveal className="headline-facts">
        <p>
          <span>Old vs new</span>
          <b>{newShare}% recent</b>
          {100 - newShare}% older than ten years
        </p>
        {a && b && (
          <>
            <p>
              <span>First half → second half</span>
              <b>{a.release} → {b.release}</b>
              median release year
            </p>
            {a.runtime && b.runtime && (
              <p>
                <span>Length</span>
                <b>{Math.round(a.runtime)} → {Math.round(b.runtime)}</b>
                average minutes
              </p>
            )}
          </>
        )}
      </Reveal>
      <p className="pull">{verdicts.join(' ') || (halves ? 'Your taste held remarkably steady. A person of conviction.' : 'Too few watches to call an evolution yet.')}</p>
    </Chapter>
  );
}

export function Reviews({ stats: s }: ChapterProps) {
  const w = analyzeWriting(s.reviews);
  const films = new Map(s.films.map((f) => [f.key, f]));
  const max = w.words[0]?.[1] ?? 1;
  const tics = [
    w.shouted > 0 && `${plural(w.shouted, 'word')} in ALL CAPS`,
    w.stretched > 0 && `${plural(w.stretched, 'word')} stretched for emphasisss`,
    w.questions > 0 && `${plural(w.questions, 'review')} asking questions`,
    w.emoji.length > 0 && `emoji of choice: ${w.emoji.join(' ')}`,
  ].filter(Boolean);
  return (
    <Chapter n={10} id="reviews" tone="rose" kicker="Your reviews & quotes" title={<>In your own <em>words.</em></>}>
      {!w.count ? (
        <p className="empty">No written reviews in this cut. Strong, silent type.</p>
      ) : (
        <>
          <p className="pull">
            {plural(w.count, 'review')}, {plural(w.totalWords, 'word')}, about {w.avgWords} per take.
          </p>
          <ul className="cards">
            {w.funniest.map((r, i) => {
              const f = films.get(r.filmKey);
              return (
                <li key={i}>
                  <Reveal delay={(i % 3) * 0.08}>
                    <blockquote>{r.text.length > 240 ? r.text.slice(0, 237) + '…' : r.text}</blockquote>
                    <footer>
                      {f && <Poster film={f} />}
                      <span>
                        <b>{f?.name ?? r.filmKey.split('|')[0]}</b>
                        <small>{stars(r.rating)}</small>
                      </span>
                    </footer>
                  </Reveal>
                </li>
              );
            })}
          </ul>
          {w.longest && (
            <details className="longest">
              <summary>Your longest dissertation: {films.get(w.longest.filmKey)?.name}</summary>
              <p>{w.longest.text}</p>
            </details>
          )}
          <h4>Your Letterboxd vocabulary</h4>
          <p className="cloud">
            {w.words.map(([word, n]) => (
              <span key={word} style={{ fontSize: `${1 + (n / max) * 2.2}rem`, opacity: 0.55 + (n / max) * 0.45 }} title={`${n}×`}>
                {word}
              </span>
            ))}
          </p>
          <div className="columns two">
            <div>
              <h4>What you keep talking about</h4>
              <ul>
                {w.themes.slice(0, 4).map((t) => (
                  <li key={t.name}>
                    <span>{t.name}</span> <b>{t.count}</b>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Signature moves</h4>
              <ul>
                {tics.map((t) => <li key={String(t)}>{t}</li>)}
                {w.phrases.map(([p, n]) => <li key={p}><span>“{p}”</span> <b>{n}×</b></li>)}
              </ul>
            </div>
          </div>
        </>
      )}
    </Chapter>
  );
}

export function Verdict({ stats: s, persona, name, onShare, onReplay }: ChapterProps & { onShare: () => void; onReplay: () => void }) {
  const [egg, setEgg] = useState(false);
  const fav = s.ranked[0];
  const rows: [string, string | undefined][] = [
    ['Total films', String(s.totalFilms)],
    ['Favourite director', s.directors[0]?.name],
    ['Favourite film', fav?.name],
    ['Favourite genre', s.genres[0]?.name],
    ['Film personality', persona.title],
    ['Most active month', s.recent ? undefined : s.activeMonth?.name],
  ];
  return (
    <Chapter n={11} id="verdict" tone="finale" kicker="The final verdict" title={s.recent ? <>That was only the trailer. <em>Upload your export for the feature.</em></> : <>Your {s.scope === 'all' ? 'life' : 'year'} wasn’t measured in hours. <em>It was measured in frames.</em></>}>
      <Reveal className="verdict">
        {fav && <Poster film={fav} />}
        <dl>
          {rows.map(
            ([k, v]) =>
              v && (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ),
          )}
        </dl>
      </Reveal>
      <p className="mono center">Directed, produced and watched by {name}. No algorithms were consulted about your feelings.</p>
      <div className="actions center">
        <button type="button" className="ticket" onClick={onShare}>
          <span>Make my story cards</span>
          <small>1080 × 1920, ready for Instagram</small>
        </button>
        <button type="button" className="ghost" onClick={onReplay}>↺ Replay from the top</button>
      </div>
      <div className="center">
        <button type="button" className="link" onClick={() => setEgg(true)}>Stay for the post-credits scene</button>
        {egg && <p className="egg" role="status">{easterEgg(s)}</p>}
      </div>
    </Chapter>
  );
}
