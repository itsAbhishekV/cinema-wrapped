import type { Review } from './types';

const STOP = new Set(
  ('a an and the of to in is it its it’s this that these those i im i’m you your he she they we me my his her their our be been being was were are am ' +
    'for on with at by from as or but if so not no do does did done have has had just very really too also than then there here what which who whom ' +
    'how why when where can could would should will shall may might must about into over under out up down off again more most some any all ' +
    'one two film films movie movies watch watched watching get got like even still much kinda because while them him us being').split(' '),
);

const THEMES: [string, RegExp][] = [
  ['The camera', /\b(camera\w*|cinematography|frames?|shots?|lighting|colou?r\w*|visuals?)\b/i],
  ['Performances', /\b(perform\w+|acting|actor|actress|cast|character\w*)\b/i],
  ['Sound and score', /\b(score|music|sound\w*|songs?|soundtrack)\b/i],
  ['Story and writing', /\b(plot|story|script|writing|dialogue|ending|twist)\b/i],
  ['The director', /\b(direct\w+|lynch|fincher|scorsese|nolan|tarantino|kashyap|villeneuve|kubrick)\b/i],
  ['Pure feelings', /\b(love\w*|cry\w*|cried|tears|heart|hot|beautiful|shit|damn|god\w*)\b/i],
];

export function analyzeWriting(reviews: Review[]) {
  const words = new Map<string, number>();
  const phrases = new Map<string, number>();
  let total = 0;
  let shouted = 0;
  let stretched = 0;
  let questions = 0;
  const emoji: string[] = [];
  for (const r of reviews) {
    const raw = r.text.match(/[\p{L}\p{N}’'-]+/gu) ?? [];
    total += raw.length;
    shouted += raw.filter((w) => w.length > 2 && w === w.toUpperCase() && /\p{L}{2}/u.test(w)).length;
    // Letters held for emphasis: "yeaaaaa", "uglyy", "muchh".
    stretched += raw.filter((w) => /(\p{L})\1\1|(yy|hh|aa|ss|rr)$/iu.test(w) && !/(ss)$/.test(w)).length;
    if (r.text.includes('?')) questions++;
    emoji.push(...(r.text.match(/\p{Extended_Pictographic}/gu) ?? []));
    const lower = raw.map((w) => w.toLowerCase().replace(/'/g, '’'));
    lower.forEach((w, i) => {
      if (w.length > 2 && !STOP.has(w)) words.set(w, (words.get(w) ?? 0) + 1);
      const next = lower[i + 1];
      if (next && !STOP.has(w) && !STOP.has(next)) phrases.set(`${w} ${next}`, (phrases.get(`${w} ${next}`) ?? 0) + 1);
    });
  }
  const top = (m: Map<string, number>, min: number) =>
    [...m].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);

  // Feature punchy one-liners first, then the longest considered takes. Quotes are verbatim.
  const punch = (r: Review) =>
    (r.text.length <= 90 ? 3 : 0) + (/[!?]{2,}/.test(r.text) ? 2 : 0) + (/(\p{L})\1\1/u.test(r.text) ? 2 : 0) +
    (/\p{Extended_Pictographic}/u.test(r.text) ? 1 : 0) + (r.rating !== null && (r.rating <= 1.5 || r.rating === 5) ? 2 : 0);
  const funniest = [...reviews].sort((a, b) => punch(b) - punch(a) || a.text.length - b.text.length).slice(0, 6);
  const longest = [...reviews].sort((a, b) => b.text.length - a.text.length)[0] ?? null;

  return {
    count: reviews.length,
    totalWords: total,
    avgWords: reviews.length ? Math.round(total / reviews.length) : 0,
    shouted,
    stretched,
    questions,
    emoji: [...new Set(emoji)].slice(0, 6),
    words: top(words, 1).slice(0, 28),
    phrases: top(phrases, 2).slice(0, 5),
    themes: THEMES.map(([name, re]) => ({ name, count: reviews.filter((r) => re.test(r.text)).length }))
      .filter((t) => t.count)
      .sort((a, b) => b.count - a.count),
    funniest,
    longest: longest && longest.text.length > 120 ? longest : null,
  };
}
