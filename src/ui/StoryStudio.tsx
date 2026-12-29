import JSZip from 'jszip';
import { useEffect, useMemo, useState } from 'react';
import { posterChoices, TMDB_PROXY } from '../enrich/tmdb';
import { artwork, cardsFor, featured, renderCard, type CardData, type Choices } from '../story/cards';
import { THEMES } from '../story/themes';
import { Modal } from './common';

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const THEME_KEY = 'aftercredits.theme';
const readTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY) ?? THEMES[0].id;
  } catch {
    return THEMES[0].id;
  }
};

export default function StoryStudio({ data, onClose }: { data: CardData; onClose: () => void }) {
  const cards = useMemo(() => cardsFor(data.stats), [data.stats]);
  const [current, setCurrent] = useState(0);
  const [blobs, setBlobs] = useState<Record<string, Blob>>({});
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<Choices>(() => ({ theme: readTheme(), films: [], art: {} }));
  const drawing = useMemo(() => ({ ...data, ...choices }), [data, choices]);
  const card = cards[current];
  const blob = blobs[card.id];
  const preview = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const [slot, setSlot] = useState(0);
  const four = featured(drawing);
  const onCard = card.id === 'year' ? four.slice(0, 1) : card.id === 'top4' ? four : card.id === 'directors' ? data.stats.directors[0].films.slice(0, 3) : [];
  const film = onCard[Math.min(slot, onCard.length - 1)];
  const canSwapFilm = card.id === 'year' || card.id === 'top4';
  const searchable = !!TMDB_PROXY && !!film && (film.meta?.source === 'tmdb' || film.meta?.source === 'demo');

  const [found, setFound] = useState<{ key: string; paths: string[] | null; note: string } | null>(null);
  const findPosters = async () => {
    const key = film.key;
    setFound({ key, paths: null, note: 'Looking…' });
    try {
      const paths = await posterChoices(film.name, film.year);
      setFound({ key, paths, note: paths.length ? '' : 'No other posters found.' });
    } catch {
      setFound({ key, paths: [], note: 'Couldn’t load posters. Try again.' });
    }
  };

  const setArt = (key: string, url: string | null) =>
    setChoices((c) => {
      const art = { ...c.art };
      if (url) art[key] = url;
      else delete art[key];
      return { ...c, art };
    });
  const swapFilm = (key: string) =>
    setChoices((c) => {
      const keys = four.map((f) => f.key);
      const at = Math.min(slot, onCard.length - 1);
      const other = keys.indexOf(key);
      if (other >= 0) keys[other] = keys[at];
      keys[at] = key;
      return { ...c, films: keys };
    });
  const setTheme = (theme: string) => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* remembering the theme is optional */
    }
    setChoices((c) => ({ ...c, theme }));
  };

  // Which drawing the finished images belong to, so a download never mixes old and new choices.
  const [drawn, setDrawn] = useState<typeof drawing | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      for (const c of cards) {
        const b = await renderCard(c, drawing);
        if (!live) return;
        setBlobs((prev) => ({ ...prev, [c.id]: b }));
      }
      setDrawn(drawing);
    })().catch((e) => live && setError(e.message));
    return () => void (live = false);
  }, [cards, drawing]);

  const fileName = (i: number) => `aftercredits-${data.stats.scope}-${i + 1}-${cards[i].id}.png`;
  const ready = drawn === drawing;
  const file = blob && new File([blob], fileName(current), { type: 'image/png' });
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });

  // Websites can't open Instagram's story editor themselves; the phone's share sheet is the way in.
  const [hint, setHint] = useState<string | null>(null);
  const shareToStory = () => {
    if (canShare) {
      setHint('Pick Instagram, then Story.');
      navigator.share({ files: [file!] }).catch(() => {});
    } else {
      save(blob, fileName(current));
      setHint('This browser can’t share to Instagram, so the image was downloaded. Add it to your story from your phone.');
    }
  };

  const downloadPack = async () => {
    const zip = new JSZip();
    cards.forEach((c, i) => zip.file(fileName(i), blobs[c.id]));
    save(await zip.generateAsync({ type: 'blob' }), `aftercredits-${data.stats.scope}-story-pack.zip`);
  };

  return (
    <Modal label="Story studio" onClose={onClose} wide>
      <div className="studio">
        <div className="preview">
          {preview ? <img src={preview} alt={`Preview: ${card.title}`} /> : <p role="status">{error ?? 'Developing…'}</p>}
        </div>
        <div className="controls">
          <h3>Story studio</h3>
          <div role="radiogroup" aria-label="Card">
            {cards.map((c, i) => (
              <button key={c.id} type="button" role="radio" aria-checked={i === current} onClick={() => setCurrent(i)}>
                <span>{i + 1}</span> {c.title}
              </button>
            ))}
          </div>
          <fieldset className="themes">
            <legend>Theme</legend>
            {THEMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={choices.theme === t.id} onClick={() => setTheme(t.id)}>
                <i style={{ background: `linear-gradient(90deg, ${t.swatch[0]} 50%, ${t.swatch[1]} 50%)` }} />
                {t.name}
              </button>
            ))}
          </fieldset>
          {film && (
            <fieldset className="posters">
              <legend>Posters on this card</legend>
              <div className="slots">
                {onCard.map((f, i) => (
                  <button key={f.key} type="button" aria-pressed={f.key === film.key} aria-label={f.name} title={f.name} onClick={() => setSlot(i)}>
                    {artwork(drawing, f) ? <img src={artwork(drawing, f)!} alt="" crossOrigin="anonymous" /> : <span>{f.name}</span>}
                  </button>
                ))}
              </div>
              {canSwapFilm && (
                <label>
                  Film
                  <select value={film.key} onChange={(e) => swapFilm(e.target.value)}>
                    {data.stats.ranked.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.name} {f.year ? `(${f.year})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="art-actions">
                {searchable && (
                  <button type="button" className="ghost" onClick={findPosters}>
                    Other posters
                  </button>
                )}
                <label className="ghost">
                  Use my image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const picked = e.target.files?.[0];
                      if (picked) setArt(film.key, URL.createObjectURL(picked));
                      e.target.value = '';
                    }}
                  />
                </label>
                {choices.art[film.key] && (
                  <button type="button" className="ghost" onClick={() => setArt(film.key, null)}>
                    Reset
                  </button>
                )}
              </div>
              {found?.key === film.key && (
                <>
                  {found.note && <p role="status">{found.note}</p>}
                  <div className="choices">
                    {found.paths?.map((path, i) => (
                      <button key={path} type="button" aria-label={`Poster ${i + 1}`} onClick={() => setArt(film.key, `https://image.tmdb.org/t/p/w500${path}`)}>
                        <img src={`https://image.tmdb.org/t/p/w154${path}`} alt="" loading="lazy" crossOrigin="anonymous" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </fieldset>
          )}
          <button type="button" className="solid" disabled={!ready} onClick={shareToStory}>
            Share to Instagram Story
          </button>
          {hint && <p role="status">{hint}</p>}
          <button type="button" className="ghost" disabled={!ready} onClick={() => save(blob, fileName(current))}>
            Download story
          </button>
          <button type="button" className="ghost" disabled={!ready} onClick={downloadPack}>Download all (.zip)</button>
          <p>Nothing is posted for you. You choose where the image goes.</p>
        </div>
      </div>
    </Modal>
  );
}
