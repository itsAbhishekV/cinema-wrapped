import Papa from 'papaparse';

export type Row = Record<string, string>;

const norm = (h: string) => h.replace(/^\uFEFF/, '').trim().toLowerCase();

/** Header-based parse that tolerates BOMs, preambles (list exports) and ragged rows. */
export function parseCsv(text: string | undefined, required: string[] = ['name']): Row[] {
  if (!text?.trim()) return [];
  const { data } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' });
  // List exports carry a metadata block above the real header, so search for it.
  const headerAt = data.findIndex((cells) => {
    const set = cells.map(norm);
    return required.every((r) => set.includes(r));
  });
  if (headerAt < 0) return [];
  const headers = data[headerAt].map(norm);
  return data.slice(headerAt + 1).map((cells) => {
    const row: Row = {};
    headers.forEach((h, i) => (row[h] = (cells[i] ?? '').trim()));
    return row;
  });
}
