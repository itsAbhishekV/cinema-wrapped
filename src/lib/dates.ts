export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function isDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

export const dayNumber = (s: string) => Math.round(Date.parse(s + 'T00:00:00Z') / 86_400_000);
export const monthOf = (s: string) => Number(s.slice(5, 7)) - 1;
export const yearOf = (s: string) => Number(s.slice(0, 4));
export const prettyDate = (s: string, year = true) =>
  `${Number(s.slice(8, 10))} ${MONTHS[monthOf(s)].slice(0, 3)}${year ? ' ' + s.slice(0, 4) : ''}`;
