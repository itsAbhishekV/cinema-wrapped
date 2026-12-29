import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { prettyDate } from '../lib/dates';
import { stars } from '../lib/narrative';
import type { ScopedFilm } from '../lib/stats';
import { ART, hue } from '../story/canvas';

export function Counter({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const still = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (still) return setN(value);
    const a = animate(0, value, { duration: 1.6, ease: [0.16, 1, 0.3, 1], onUpdate: setN });
    return () => a.stop();
  }, [seen, value, still]);
  return (
    <span ref={ref} aria-label={value.toFixed(decimals)}>
      {n.toFixed(decimals)}
    </span>
  );
}

const EASE = [0.16, 1, 0.3, 1] as const;

/** Text rises out of a slot, like a title card. Give it a parent that can be watched: clipped elements can't be. */
export function Rise({ children, delay = 0, show }: { children: ReactNode; delay?: number; show?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  const still = useReducedMotion();
  const on = still || (show ?? seen);
  return (
    <span ref={ref} className="rise">
      <motion.span
        initial={still ? false : { y: '105%', clipPath: 'inset(-30% -10% 105% -10%)' }}
        animate={on ? { y: '0%', clipPath: 'inset(-30% -10% -40% -10%)' } : undefined}
        transition={{ duration: 0.9, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

const MOVES = {
  fade: { from: { opacity: 0 }, to: { opacity: 1 }, duration: 0.45 },
  wipe: { from: { clipPath: 'inset(0% 100% 0% 0%)' }, to: { clipPath: 'inset(-5% -5% -5% 0%)' }, duration: 0.75 },
  stamp: { from: { opacity: 0, scale: 1.6 }, to: { opacity: 1, scale: 1 }, duration: 0.25 },
};

export function Reveal({ children, delay = 0, className, as = 'fade' }: { children: ReactNode; delay?: number; className?: string; as?: keyof typeof MOVES }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: '0px 0px -8% 0px' });
  const still = useReducedMotion();
  const move = MOVES[as];
  // A wipe starts fully clipped, so an unclipped wrapper has to be watched instead.
  const wrapped = as === 'wipe';
  const body = (
    <motion.div
      ref={wrapped ? undefined : ref}
      className={className}
      initial={still ? false : move.from}
      animate={still || seen ? move.to : undefined}
      transition={{ duration: move.duration, delay, ease: as === 'stamp' ? 'easeIn' : EASE }}
    >
      {children}
    </motion.div>
  );
  return wrapped ? <div ref={ref}>{body}</div> : body;
}

export function Chapter({ n, id, kicker, title, tone, children }: { n: number; id: string; kicker: string; title: ReactNode; tone: string; children: ReactNode }) {
  return (
    <section className={`chapter tone-${tone}`} id={id} data-chapter={n} aria-labelledby={`${id}-h`}>
      <div className="wrap">
        <Reveal as="wipe">
          <p className="kicker">
            <span>Chapter {String(n).padStart(2, '0')}</span>
            <span>{kicker}</span>
          </p>
        </Reveal>
        <h2 id={`${id}-h`}>
          <Rise>{title}</Rise>
        </h2>
        {children}
      </div>
    </section>
  );
}

export function Poster({ film, onOpen, rank }: { film: ScopedFilm; onOpen?: (f: ScopedFilm) => void; rank?: number }) {
  const [broken, setBroken] = useState(false);
  const url = !broken ? film.meta?.poster : null;
  const [bg, fg] = ART[hue(film.name) % ART.length];
  const body = (
    <>
      {url ? (
        <img src={url} alt="" loading="lazy" crossOrigin="anonymous" onError={() => setBroken(true)} />
      ) : (
        <span className="poster-art" style={{ background: bg, color: fg }}>
          <i style={{ left: `${(hue(film.name) % 7) * 10}%`, background: fg }} />
          <b>{film.name}</b>
          <small>{film.year}</small>
        </span>
      )}
      {rank !== undefined && <span className="rank">{rank}</span>}
    </>
  );
  const label = `${film.name}${film.year ? ` (${film.year})` : ''}${film.score !== null ? `, ${stars(film.score)}` : ''}`;
  return onOpen ? (
    <button type="button" className="poster" onClick={() => onOpen(film)} aria-label={label} title={label}>
      {body}
    </button>
  ) : (
    <span className="poster" role="img" aria-label={label} title={label}>
      {body}
    </span>
  );
}

export function Modal({ label, onClose, children, wide }: { label: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => void (document.body.style.overflow = '');
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'modal wide' : 'modal'} aria-label={label} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="modal-body">
        <button type="button" className="close" onClick={onClose}>
          Close ✕
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function FilmDetail({ film, review }: { film: ScopedFilm; review?: string }) {
  const m = film.meta;
  return (
    <div className="detail">
      <Poster film={film} />
      <div>
        <h3>{film.name}</h3>
        <p className="mono">
          {[film.year, m?.runtime && `${m.runtime} min`, m?.countries.join(', ')].filter(Boolean).join(' · ')}
        </p>
        {m?.directors.length ? <p>Directed by {m.directors.join(', ')}</p> : null}
        <p className="big">{stars(film.score)}{film.liked && ' ♥'}</p>
        {film.dates.length > 0 && <p className="mono">Watched {film.dates.map((d) => prettyDate(d)).join(' · ')}</p>}
        {m?.genres.length ? <p>{m.genres.join(' / ')}</p> : null}
        {review && <blockquote>{review}</blockquote>}
        {film.uri.startsWith('https://') && (
          <a href={film.uri} target="_blank" rel="noreferrer">
            View on Letterboxd ↗
          </a>
        )}
      </div>
    </div>
  );
}
