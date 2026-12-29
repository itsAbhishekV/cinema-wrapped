import { useState } from 'react';
import { directorTake, plural, stars } from '../../lib/narrative';
import type { Tally } from '../../lib/stats';
import { Chapter, Modal, Poster, Reveal, Rise } from '../common';
import type { ChapterProps } from './types';

export function Locked({ what, onEnrich }: { what: string; onEnrich: () => void }) {
  return (
    <div className="locked">
      <p>
        Your Letterboxd export doesn’t include {what}. We won’t invent it, but we can look it up.
      </p>
      <button type="button" className="ghost" onClick={onEnrich}>
        Fetch posters and credits
      </button>
    </div>
  );
}

export function PersonalityChapter({ persona: p }: ChapterProps) {
  return (
    <Chapter n={3} id="personality" tone="orange" kicker="Your film personality" title="We ran the tests.">
      <Reveal className="diagnosis">
        <span className="emoji" aria-hidden>{p.emoji}</span>
        <h3>
          <Rise delay={0.15}>{p.title}</Rise>
        </h3>
        <p className="tagline">{p.tagline}</p>
      </Reveal>
      <ol className="evidence">
        {p.evidence.map((line, i) => (
          <li key={i}>
            <Reveal as="stamp" delay={0.2 + i * 0.3}>
              <span>Exhibit {'ABCD'[i]}</span>
              <p>{line}</p>
            </Reveal>
          </li>
        ))}
      </ol>
      {p.runnerUp && <p className="aside">Runner-up diagnosis: {p.runnerUp}.</p>}
    </Chapter>
  );
}

export function Directors({ stats: s, onOpen, onEnrich }: ChapterProps) {
  const take = directorTake(s);
  const [active, setActive] = useState<Tally | null>(null);
  return (
    <Chapter n={4} id="directors" tone="oxblood" kicker="Your directors’ club" title={<>Who really <em>ran</em> your {s.recent ? 'recent watches' : s.scope === 'all' ? 'life' : 'year'}?</>}>
      {!take ? (
        <Locked what="director credits" onEnrich={onEnrich} />
      ) : (
        <>
          <Reveal className="lead-director">
            <p className="mono">{take.tie.length ? `Tied for most watched with ${take.tie.slice(0, 2).join(' and ')}${take.tie.length > 2 ? ` +${take.tie.length - 2}` : ''}` : 'Most watched'}</p>
            <h3>{take.name}</h3>
            <div className="row">
              {s.directors[0].films.slice(0, 5).map((f) => (
                <Poster key={f.key} film={f} onOpen={onOpen} />
              ))}
            </div>
            <blockquote>
              <small>What your favourite director says about you</small>
              {take.text}
            </blockquote>
          </Reveal>
          <ol className="billing">
            {s.directors.slice(0, 5).map((d, i) => (
              <li key={d.name}>
                <button type="button" onClick={() => setActive(d)}>
                  <span>{i + 1}</span>
                  <b>{d.name}</b>
                  <small>
                    {plural(d.count, 'film')} · {stars(d.avg)}
                  </small>
                </button>
              </li>
            ))}
          </ol>
          <div className="columns">
            <Reveal>
              <h4>Highest rated <small>min. 2 rated films</small></h4>
              {s.ratedDirectors.length ? (
                <ul>
                  {s.ratedDirectors.slice(0, 4).map((d) => (
                    <li key={d.name}>
                      <span>{d.name}</span> <b>{stars(d.avg)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No one has two rated films yet.</p>
              )}
            </Reveal>
            <Reveal delay={0.1}>
              <h4>Most revisited</h4>
              <p>
                {s.rewatchedDirector
                  ? <><b>{s.rewatchedDirector.name}</b>, with {plural(s.rewatchedDirector.extra, 'return visit')}.</>
                  : 'No rewatched filmmaker. Always forward.'}
              </p>
            </Reveal>
            <Reveal delay={0.2}>
              <h4>Emerging obsession</h4>
              <p>
                {s.emerging
                  ? <><b>{s.emerging.name}</b>: {s.emerging.recent} of your {s.emerging.total} arrived in the last 120 days of your diary.</>
                  : 'Nothing brewing yet.'}
              </p>
            </Reveal>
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

export function TopFilms({ stats: s, onOpen }: ChapterProps) {
  const top = s.ranked.filter((f) => f.score !== null).slice(0, 10);
  const loved = s.ranked.filter((f) => f.liked || f.favorite).filter((f) => f.score !== null && f.score >= 4.5);
  return (
    <Chapter n={5} id="films" tone="black" kicker="Your top films" title={<>The ones you’d <em>defend at dinner.</em></>}>
      {!top.length ? (
        <p className="empty">Nothing rated in this cut, so there’s no ranking to make.</p>
      ) : (
        <>
          <h4>Highest rated <small>ties broken by hearts, rewatches, then recency</small></h4>
          <ol className="wall">
            {top.map((f, i) => (
              <li key={f.key}>
                <Reveal delay={(i % 4) * 0.08}>
                  <Poster film={f} rank={i + 1} onOpen={onOpen} />
                  <p>
                    <b>{f.name}</b>
                    <small>
                      {f.year} · {stars(f.score)}
                      {f.liked && ' ♥'}
                    </small>
                  </p>
                </Reveal>
              </li>
            ))}
          </ol>
        </>
      )}
      <div className="columns two">
        <div>
          <h4>Most watched <small>counts rewatches, not stars</small></h4>
          {s.mostRewatched.length ? (
            <ul className="replays">
              {s.mostRewatched.slice(0, 4).map((f) => (
                <li key={f.key}>
                  <Poster film={f} onOpen={onOpen} />
                  <span>
                    <b>{f.name}</b>
                    <small>{f.plays} times in the diary</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing logged twice. You’re a one-and-done person.</p>
          )}
        </div>
        <div>
          <h4>Old films, new love <small>first watches, 10+ years old, 4★ and up</small></h4>
          {s.discoveries.length ? (
            <div className="row">
              {s.discoveries.slice(0, 6).map((f) => (
                <Poster key={f.key} film={f} onOpen={onOpen} />
              ))}
            </div>
          ) : (
            <p>No older discoveries crossed 4★ this time.</p>
          )}
        </div>
      </div>
      {loved.length > 0 && (
        <p className="aside">
          Certified favourites (4.5★ and up, plus a heart): {loved.slice(0, 8).map((f) => f.name).join(', ')}
          {loved.length > 8 && ` and ${loved.length - 8} more`}.
        </p>
      )}
    </Chapter>
  );
}
