import { Rise } from './common';
import { hasFunk } from '../funk';
import { useRef, useState } from 'react';

export function Landing({ onFile, onUsername, onDemo, error }: { onFile: (f: File) => void; onUsername: (name: string) => void; onDemo: () => void; error: string | null }) {
  const [username, setUsername] = useState('');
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
        <span className="wordmark">Aftercredits</span>
      </header>

      <div className="hero">
        <h1>
          <Rise>Your year.</Rise>
          <em>
            <Rise delay={0.18}>In film.</Rise>
          </em>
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
        <form
          className="by-name"
          onSubmit={(e) => {
            e.preventDefault();
            // Accept a pasted profile link as well as a bare name.
            const name = username.trim().replace(/^.*letterboxd\.com\//i, '').replace(/^@|\/.*$/g, '');
            if (name) onUsername(name);
          }}
        >
          <label htmlFor="lb-name">Or a quick preview from your username</label>
          <div>
            <input id="lb-name" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Letterboxd username" autoCapitalize="off" autoComplete="off" spellCheck={false} />
            <button type="submit" className="ghost" disabled={!username.trim()}>
              Preview
            </button>
          </div>
          <small>Only your latest diary entries, around 10. Public profiles only, read through this site’s relay.</small>
        </form>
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
      </div>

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
            Your export is read inside this browser tab. Ratings, dates and reviews are never uploaded. No login, no API key. Only film titles and years are sent out, to fetch posters and credits from TMDB.
          </p>
        </div>
      </div>
      <p className="legal">
        Thanks to <a href="https://letterboxd.com">Letterboxd</a> for the export, <a href="https://www.themoviedb.org">TMDB</a>,{' '}
        <a href="https://www.wikipedia.org">Wikipedia</a> and <a href="https://www.wikidata.org">Wikidata</a> for the sample,{' '}
        <a href="https://workers.cloudflare.com">Cloudflare</a> and <a href="https://pages.github.com">GitHub Pages</a> for hosting.
        {hasFunk && ' Dream Kudos by Variatype.'}
        <br />
        An independent fan project. Not affiliated with or endorsed by Letterboxd. This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </main>
  );
}
