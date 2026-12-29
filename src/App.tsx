import { MotionConfig } from 'motion/react';
import { useRef, useState } from 'react';
import demoMeta from './demo/meta.json';
import { demoFiles } from './demo/sample';
import { enrich, tmdbProvider, wikidataProvider } from './enrich';
import { yearOf } from './lib/dates';
import { buildLibrary } from './lib/normalize';
import { availableYears } from './lib/stats';
import type { Library, MetaMap, Scope } from './lib/types';
import { ExportError, extractExport } from './lib/zip';
import { Landing } from './ui/Landing';
import { Leader, Setup, type Source } from './ui/Screening';
import { Wrapped } from './ui/Wrapped';

type Stage = 'landing' | 'loading' | 'setup' | 'wrapped';

/** Latest year with enough logs to be interesting. */
function defaultScope(lib: Library): Scope {
  const years = availableYears(lib);
  return years.find((y) => lib.entries.filter((e) => yearOf(e.date) === y).length >= 5) ?? years[0] ?? 'all';
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function App() {
  const [stage, setStage] = useState<Stage>('landing');
  const [lib, setLib] = useState<Library | null>(null);
  const [meta, setMeta] = useState<MetaMap>({});
  const [scope, setScope] = useState<Scope>('all');
  const [status, setStatus] = useState<{ message: string; progress: number | null }>({ message: '', progress: null });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const go = (next: Stage) => {
    setStage(next);
    window.scrollTo(0, 0);
  };

  async function open(file: File) {
    setError(null);
    setStatus({ message: 'Threading the projector…', progress: 0.15 });
    go('loading');
    try {
      const files = await extractExport(file, file.name);
      setStatus({ message: 'Reading your diary…', progress: 0.55 });
      await pause(500);
      const parsed = buildLibrary(files);
      // Letterboxd puts the export date in the file name.
      const stamp = /(\d{4}-\d{2}-\d{2})-\d{2}-\d{2}-utc/i.exec(file.name)?.[1];
      if (stamp && stamp > parsed.asOf) parsed.asOf = stamp;
      setStatus({ message: 'Counting every frame…', progress: 1 });
      await pause(600);
      setLib(parsed);
      setMeta({});
      setScope(defaultScope(parsed));
      go('setup');
    } catch (e) {
      console.error(e);
      setError(e instanceof ExportError ? e.message : 'Something went wrong reading that file. Try exporting it from Letterboxd again.');
      go('landing');
    }
  }

  async function start(next: Scope, source: Source) {
    if (!lib) return;
    setScope(next);
    setNotice(null);
    if (source.kind === 'none') return go('wrapped');
    const controller = new AbortController();
    abort.current = controller;
    setEnriching(true);
    setStatus({ message: 'Calling the archive…', progress: null });
    go('loading');
    try {
      const provider = source.kind === 'tmdb' ? tmdbProvider(source.key) : wikidataProvider;
      const films = Object.values(lib.films);
      const result = await enrich(films, provider, {
        signal: controller.signal,
        onProgress: (done, total, label) => setStatus({ message: `${label}…`, progress: total ? done / total : null }),
      });
      setMeta(result.meta);
      const missed = films.length - result.matched;
      if (missed)
        setNotice(
          `Found credits for ${result.matched} of ${films.length} films.` +
            (result.failed ? ' Some lookups failed; you can retry later.' : ' The rest had no confident match, so we didn’t guess.'),
        );
    } catch (e) {
      if (!controller.signal.aborted) {
        console.error(e);
        setNotice(source.kind === 'tmdb' && e instanceof Error ? e.message : 'Couldn’t reach the film archive, so this screening uses your export only.');
      }
    }
    setEnriching(false);
    go('wrapped');
  }

  function demo() {
    const sample = buildLibrary(demoFiles());
    sample.isDemo = true;
    sample.asOf = '2026-12-31';
    setLib(sample);
    setMeta(demoMeta as unknown as MetaMap);
    setScope(2026);
    setError(null);
    setNotice(null);
    go('wrapped');
  }

  const restart = () => {
    abort.current?.abort();
    setLib(null);
    setMeta({});
    go('landing');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain" aria-hidden />
      {stage === 'landing' && <Landing onFile={open} onDemo={demo} error={error} />}
      {stage === 'loading' && <Leader {...status} onSkip={enriching ? () => abort.current?.abort() : undefined} />}
      {stage === 'setup' && lib && <Setup lib={lib} initial={scope} onStart={start} onBack={restart} />}
      {stage === 'wrapped' && lib && (
        <Wrapped
          key={String(scope)}
          lib={lib}
          meta={meta}
          scope={scope}
          notice={notice}
          onScope={(s) => {
            setScope(s);
            window.scrollTo(0, 0);
          }}
          onEnrich={() => go('setup')}
          onRestart={restart}
        />
      )}
    </MotionConfig>
  );
}
