import { Wordmark } from './Wordmark';
import { hasFunk } from '../funk';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';

export function Landing({ onFile, onDemo, error }: { onFile: (f: File) => void; onDemo: () => void; error: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (files: FileList | null) => files?.[0] && onFile(files[0]);

  return (
    <main
      className={over ? 'landing over' : 'landing'}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
    >
      <div className="beam" aria-hidden />
      <header className="brandbar">
        <span><Wordmark /></span>
        <span>A private screening</span>
      </header>

      <motion.div className="hero" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}>
        <h1>
          Your year.
          <br />
          <em>In film.</em>
        </h1>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="ticket" onClick={() => input.current?.click()}>
            <span>Unveil my cinema wrapped</span>
            <small>Upload or drop your Letterboxd .zip</small>
          </button>
          <button type="button" className="ghost" onClick={onDemo}>
            No export yet? Watch a sample
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          hidden
          onChange={(e) => {
            take(e.target.files);
            e.target.value = '';
          }}
        />
      </motion.div>

      <div className="howto">
        <div>
          <h2>Export</h2>
          <ol>
            <li>
              On letterboxd.com, open <b>Settings → Data</b> (
              <a href="https://letterboxd.com/settings/data/" target="_blank" rel="noreferrer">
                direct link
              </a>
              ).
            </li>
            <li>
              Choose <b>Export your data</b>.
            </li>
            <li>Drop the downloaded ZIP here. Don’t unzip it.</li>
          </ol>
        </div>
        <div>
          <h2>Privacy</h2>
          <p>
            Your export is read inside this browser tab. Ratings, dates and reviews are never uploaded. No login, no API key. Posters and credits are optional, and
            only film titles and years are sent to look them up.
          </p>
        </div>
      </div>
      <p className="legal">
        Thanks to <a href="https://letterboxd.com">Letterboxd</a> for the export, <a href="https://www.themoviedb.org">TMDB</a>,{' '}
        <a href="https://www.wikipedia.org">Wikipedia</a> and <a href="https://www.wikidata.org">Wikidata</a> for film details,{' '}
        <a href="https://workers.cloudflare.com">Cloudflare</a> and <a href="https://pages.github.com">GitHub Pages</a> for hosting. Logo lettering in Sugar Peachy by <a href="https://dharmasstudio.com/sugar-peachy">Dharmas Studio</a>.
        {hasFunk && ' Dream Kudos by Variatype.'}
        <br />
        An independent fan project. Not affiliated with or endorsed by Letterboxd. This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </main>
  );
}
