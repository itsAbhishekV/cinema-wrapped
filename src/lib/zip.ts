import JSZip from 'jszip';

export class ExportError extends Error {}

const MAX_ZIP = 50 * 1024 * 1024;
const MAX_CSV = 30 * 1024 * 1024;

/** Returns CSV texts keyed by their path relative to the export root, lower-cased. */
export async function extractExport(data: Blob | ArrayBuffer | Uint8Array, fileName = ''): Promise<Record<string, string>> {
  if (fileName && !/\.zip$/i.test(fileName)) {
    throw new ExportError('That isn’t a ZIP. Upload the file Letterboxd gives you, without unzipping it.');
  }
  const size = data instanceof Blob ? data.size : data.byteLength;
  if (size === 0) throw new ExportError('That file is empty. Try downloading the export again.');
  if (size > MAX_ZIP) throw new ExportError('That ZIP is far larger than a Letterboxd export should be.');

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data instanceof Blob ? await data.arrayBuffer() : data);
  } catch {
    throw new ExportError('We couldn’t open that ZIP. It may be corrupted or only partly downloaded.');
  }

  const names = Object.keys(zip.files).filter(
    (n) => !zip.files[n].dir && /\.csv$/i.test(n) && !n.startsWith('__MACOSX') && !/(^|\/)\._/.test(n),
  );
  // Some people re-zip the unpacked folder, which adds a wrapper directory.
  const anchor = names
    .filter((n) => /(^|\/)(diary|watched|ratings|profile)\.csv$/i.test(n) && !/(deleted|orphaned)\//i.test(n))
    .sort((a, b) => a.split('/').length - b.split('/').length)[0];
  if (!anchor) {
    throw new ExportError('This ZIP has no diary.csv, watched.csv or ratings.csv, so it doesn’t look like a Letterboxd export.');
  }
  const root = anchor.slice(0, anchor.lastIndexOf('/') + 1);

  const out: Record<string, string> = {};
  let total = 0;
  for (const name of names) {
    if (!name.startsWith(root)) continue;
    const rel = name.slice(root.length).toLowerCase();
    if (/^(deleted|orphaned)\//.test(rel)) continue;
    const text = await zip.files[name].async('string');
    total += text.length;
    if (total > MAX_CSV) throw new ExportError('The files inside that ZIP are unexpectedly large.');
    out[rel] = text;
  }
  return out;
}
