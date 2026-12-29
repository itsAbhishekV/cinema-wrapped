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

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function Chapter({ n, id, kicker, title, tone, children }: { n: number; id: string; kicker: string; title: ReactNode; tone: string; children: ReactNode }) {
  return (
    <section className={`chapter tone-${tone}`} id={id} data-chapter={n} aria-labelledby={`${id}-h`}>
      <div className="wrap">
        <Reveal>
          <p className="kicker">
            <span>Chapter {String(n).padStart(2, '0')}</span>
            <span>{kicker}</span>
          </p>
          <h2 id={`${id}-h`}>{title}</h2>
        </Reveal>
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
