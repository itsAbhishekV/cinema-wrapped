import JSZip from 'jszip';
import { useEffect, useMemo, useState } from 'react';
import { cardsFor, renderCard, type CardData } from '../story/cards';
import { Modal } from './common';

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export default function StoryStudio({ data, onClose }: { data: CardData; onClose: () => void }) {
  const cards = useMemo(() => cardsFor(data.stats), [data.stats]);
  const [current, setCurrent] = useState(0);
  const [blobs, setBlobs] = useState<Record<string, Blob>>({});
  const [error, setError] = useState<string | null>(null);
  const card = cards[current];
  const blob = blobs[card.id];
  const preview = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  useEffect(() => {
    let live = true;
    (async () => {
      for (const c of cards) {
        const b = await renderCard(c, data);
        if (!live) return;
        setBlobs((prev) => ({ ...prev, [c.id]: b }));
      }
    })().catch((e) => live && setError(e.message));
    return () => void (live = false);
  }, [cards, data]);

  const fileName = (i: number) => `aftercredits-${data.stats.scope}-${i + 1}-${cards[i].id}.png`;
  const ready = cards.every((c) => blobs[c.id]);
  const file = blob && new File([blob], fileName(current), { type: 'image/png' });
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });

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
          <button type="button" className="solid" disabled={!blob} onClick={() => save(blob, fileName(current))}>Download story</button>
          {canShare && (
            <button type="button" className="ghost" onClick={() => navigator.share({ files: [file!] }).catch(() => {})}>
              Share or save to Photos
            </button>
          )}
          <button type="button" className="ghost" disabled={!ready} onClick={downloadPack}>Download all five (.zip)</button>
          <p>Nothing is posted for you. Upload the image from your camera roll or downloads.</p>
        </div>
      </div>
    </Modal>
  );
}
