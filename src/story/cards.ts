import { MONTHS, prettyDate } from '../lib/dates';
import { plural, stars, type Personality } from '../lib/narrative';
import type { ScopedFilm, Stats } from '../lib/stats';
import { H, SERIF, W, loadFonts, loadImage, poster, text, type Ctx } from './canvas';

export interface CardData { stats: Stats; persona: Personality; name: string }
export interface Card { id: string; title: string; draw: (ctx: Ctx, d: CardData) => Promise<void> }

const INK = '#0c0a09';
const CREAM = '#efe6d2';
const ORANGE = '#e4572e';
const RED = '#9f1d20';
const MUSTARD = '#e3a93b';
const M = 90;
const FULL = W - M * 2;

export const siteLabel = () => {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined;
  if (configured) return configured.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const h = location.hostname;
  return !h || h === 'localhost' || /^[\d.]+$/.test(h) ? '' : location.host;
};

/** Ground, a one-line signature and the site. Content stays inside Instagram's safe area. */
function page(ctx: Ctx, d: CardData, ground: string, ink: string) {
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);
  const when = d.stats.scope === 'all' ? 'all time' : d.stats.label + (d.stats.coverage.startsWith('Year in progress') ? ' so far' : '');
  text(ctx, `${d.name}, ${when}`, M, 170, { size: 34, color: ink, width: FULL });
  text(ctx, siteLabel() || 'Aftercredits', M, 1724, { size: 28, color: ink, width: FULL });
}

const head = (ctx: Ctx, value: string, y: number, size: number, color: string, maxLines = 1, x = M, width = FULL) =>
  text(ctx, value, x, y, { size, family: SERIF, color, width, maxLines, leading: 0.98 });

const images = (films: ScopedFilm[]) => Promise.all(films.map((f) => loadImage(f.meta?.poster)));

/** The viewer's own words, preferring what they wrote about their favourite. Never edited or cut. */
function ownWords(s: Stats) {
  const names = new Map(s.films.map((f) => [f.key, f]));
  const fits = s.reviews.filter((r) => names.has(r.filmKey) && r.text.length >= 8 && r.text.length <= 110);
  const rank = new Map(s.ranked.map((f, i) => [f.key, i]));
  const best = [...fits].sort((a, b) => rank.get(a.filmKey)! - rank.get(b.filmKey)!)[0];
  return best ? { quote: best.text.replace(/\s+/g, ' '), film: names.get(best.filmKey)! } : null;
}

const year: Card = {
  id: 'year',
  title: 'My Year in Cinema',
  async draw(ctx, d) {
    const s = d.stats;
    const fav = s.ranked[0];
    const [img] = await images(fav ? [fav] : []);
    page(ctx, d, INK, CREAM);
    head(ctx, String(s.totalFilms), 250, 420, ORANGE);
    head(ctx, s.totalFilms === 1 ? 'film' : 'films', 660, 120, CREAM);
    if (fav) {
      poster(ctx, img, fav.name, fav.year, M, 870, 440, 660);
      text(ctx, 'Favourite', 570, 1310, { size: 30, color: MUSTARD, width: 420 });
      head(ctx, fav.name, 1356, 58, CREAM, 3, 570, 420);
    }
    if (s.activeMonth) {
      text(ctx, `${s.activeMonth.name} was your month, with ${s.activeMonth.count}.`, M, 1590, { size: 40, color: CREAM, width: FULL });
    }
  },
};

const personalityCard: Card = {
  id: 'personality',
  title: 'My Film Personality',
  async draw(ctx, d) {
    page(ctx, d, ORANGE, INK);
    let y = head(ctx, d.persona.title, 420, 170, INK, 4);
    const why = d.persona.evidence[0];
    if (why) y = text(ctx, why, M, y + 56, { size: 46, color: INK, width: FULL, maxLines: 3, leading: 1.3 });
    const words = ownWords(d.stats);
    if (words) {
      const top = Math.max(y + 130, 1240);
      const end = head(ctx, `“${words.quote}”`, top, 72, CREAM, 4);
      text(ctx, `You, on ${words.film.name}`, M, end + 36, { size: 34, color: INK, width: FULL });
    }
  },
};

const topFour: Card = {
  id: 'top4',
  title: 'My Top 4 Films',
  async draw(ctx, d) {
    const films = d.stats.ranked.slice(0, 4);
    const imgs = await images(films);
    page(ctx, d, CREAM, INK);
    head(ctx, films.length === 4 ? 'Your top four' : 'Your top films', 260, 96, INK);
    films.forEach((f, i) => {
      const x = M + (i % 2) * 462;
      const y = 420 + Math.floor(i / 2) * 646;
      poster(ctx, imgs[i], f.name, f.year, x, y, 438, 580);
      text(ctx, f.name, x, y + 592, { size: 32, color: INK, width: 438 });
    });
  },
};

const directorsCard: Card = {
  id: 'directors',
  title: 'My Favourite Directors',
  async draw(ctx, d) {
    const [top, ...rest] = d.stats.directors;
    const films = top.films.slice(0, 3);
    const imgs = await images(films);
    page(ctx, d, RED, CREAM);
    text(ctx, top.count > 1 ? 'You kept going back to' : 'A director you met', M, 340, { size: 40, color: CREAM, width: FULL });
    const y = head(ctx, top.name, 420, 160, MUSTARD, 3);
    text(ctx, `${plural(top.count, 'film')}${top.avg === null ? '' : `, ${stars(top.avg)} average`}`, M, y + 30, { size: 40, color: CREAM });
    films.forEach((f, i) => poster(ctx, imgs[i], f.name, f.year, M + i * 306, 960, 288, 432));
    rest.slice(0, 3).forEach((t, i) => head(ctx, t.name, 1470 + i * 74, 52, CREAM));
  },
};

const monthsCard: Card = {
  id: 'calendar',
  title: 'My Cinema Calendar',
  async draw(ctx, d) {
    const s = d.stats;
    page(ctx, d, CREAM, INK);
    text(ctx, 'Your loudest month', M, 340, { size: 40, color: INK });
    head(ctx, s.activeMonth?.name ?? 'Not yet', 420, 160, RED);
    const max = Math.max(1, ...s.months.map((m) => m.count));
    s.months.forEach((m, i) => {
      const x = M + i * 76;
      const h = Math.max(6, (m.count / max) * 700);
      ctx.fillStyle = m.index === s.activeMonth?.index ? RED : INK;
      ctx.fillRect(x, 1500 - h, 60, h);
      text(ctx, MONTHS[i][0], x + 30, 1524, { size: 30, color: INK, align: 'center' });
    });
  },
};

/** Four records that are particular to this viewer, most telling first. */
export function moments(s: Stats): [string, string][] {
  const low = [...s.ranked].reverse().find((f) => f.score !== null && f.score <= 2);
  const again = s.mostRewatched[0];
  const all: ([string, string] | false | undefined | null)[] = [
    s.streak.length > 1 && [`${s.streak.length} days`, `in a row, from ${prettyDate(s.streak.from, false)}`],
    low && [stars(low.score), `is what you gave ${low.name}`],
    s.busiest && s.busiest.count > 1 && [`${s.busiest.count} films`, `on ${prettyDate(s.busiest.date, false)} alone`],
    s.oldest && [String(s.oldest.year), `${s.oldest.name}, your oldest`],
    again && [`${again.plays} times`, `you watched ${again.name}`],
    s.gap.days >= 21 && [`${s.gap.days} days`, 'your longest break'],
    s.hours > 0 && [`${s.hours} hours`, 'in the dark, roughly'],
    s.avgRating !== null && [stars(s.avgRating), 'your average rating'],
    [String(s.totalFilms), s.totalFilms === 1 ? 'film watched' : 'films watched'],
  ];
  return all.filter((x): x is [string, string] => !!x).slice(0, 4);
}

const momentsCard: Card = {
  id: 'moments',
  title: 'My Cinema Statistics',
  async draw(ctx, d) {
    page(ctx, d, MUSTARD, INK);
    moments(d.stats).forEach(([big, caption], i) => {
      const y = 320 + i * 340;
      head(ctx, big, y, 150, INK);
      text(ctx, caption, M, y + 172, { size: 42, color: INK, width: FULL, maxLines: 2, leading: 1.25 });
    });
  },
};

export function cardsFor(stats: Stats): Card[] {
  return [year, personalityCard, topFour, stats.directors.length ? directorsCard : monthsCard, momentsCard];
}

export async function renderCard(card: Card, data: CardData): Promise<Blob> {
  await loadFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  await card.draw(ctx, data);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This browser couldn’t export the image.'))), 'image/png'),
  );
}
