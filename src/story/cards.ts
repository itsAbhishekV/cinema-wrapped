import { MONTHS, prettyDate } from '../lib/dates';
import { plural, stars, type Personality } from '../lib/narrative';
import type { ScopedFilm, Stats } from '../lib/stats';
import { THEMES, type Slot } from './themes';
import { FUNK, H, MARK, SERIF, W, loadFonts, loadImage, poster, text, type Ctx } from './canvas';

export interface CardData { stats: Stats; persona: Personality; name: string }
/** What the viewer changed in the studio: colours, which four films, and replacement artwork. */
export interface Choices { theme: string; films: string[]; art: Record<string, string> }
export type Drawing = CardData & Choices;
export interface Card { id: string; title: string; draw: (ctx: Ctx, d: Drawing) => Promise<void> }

const M = 90;
const FULL = W - M * 2;

export const siteLabel = () => ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://itsabhishekv.github.io/cinema-wrapped/').replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Ground, the viewer's name, then the wordmark and where to get your own. */
function page(ctx: Ctx, d: Drawing, slot: Slot) {
  const look = (THEMES.find((t) => t.id === d.theme) ?? THEMES[0]).of(slot);
  ctx.fillStyle = look.ground;
  ctx.fillRect(0, 0, W, H);
  const when = d.stats.scope === 'all' ? 'all time' : d.stats.label + (d.stats.coverage.startsWith('So far') ? ' so far' : '');
  text(ctx, `${d.name}, ${when}`, M, 170, { size: 34, color: look.ink, width: FULL });
  text(ctx, 'Aftercredits', M, 1802, { size: 30, family: MARK, color: look.ink, width: 260 });
  text(ctx, `Get yours at ${siteLabel()}`, W - M, 1807, { size: 24, color: look.ink, align: 'right', width: 620 });
  return look;
}

const head = (ctx: Ctx, value: string, y: number, size: number, color: string, maxLines = 1, x = M, width = FULL) =>
  text(ctx, value, x, y, { size, family: SERIF, color, width, maxLines, leading: 0.98 });

/** The viewer's chosen four, topped up from their ranking. */
export function featured(d: Drawing) {
  const byKey = new Map(d.stats.ranked.map((f) => [f.key, f]));
  const chosen = d.films.flatMap((k) => byKey.get(k) ?? []);
  return [...chosen, ...d.stats.ranked.filter((f) => !d.films.includes(f.key))].slice(0, 4);
}

export const artwork = (d: Drawing, f: ScopedFilm) => d.art[f.key] ?? f.meta?.poster ?? null;
const images = (d: Drawing, films: ScopedFilm[]) => Promise.all(films.map((f) => loadImage(artwork(d, f))));

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The weekday with the most diary entries, once there are enough to mean something. */
export function favouriteDay(s: Stats) {
  if (s.entries.length < 10) return null;
  const counts = DAYS.map(() => 0);
  s.entries.forEach((e) => counts[new Date(`${e.date}T00:00:00Z`).getUTCDay()]++);
  const max = Math.max(...counts);
  return { day: DAYS[counts.indexOf(max)], count: max };
}

/** How the viewer's ratings sit against the TMDB audience. Needs TMDB data on a few films. */
export function versusAudience(s: Stats) {
  const deltas = s.films.flatMap((f) => (f.score !== null && f.meta?.community != null ? [f.score - f.meta.community] : []));
  return deltas.length < 5 ? null : deltas.reduce((a, b) => a + b, 0) / deltas.length;
}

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
    const fav = featured(d)[0];
    const [img] = await images(d, fav ? [fav] : []);
    const c = page(ctx, d, 'year');
    head(ctx, String(s.totalFilms), 250, 420, c.accent);
    head(ctx, s.totalFilms === 1 ? 'film' : 'films', 660, 120, c.ink);
    const fives = s.ratingCounts.at(-1)!.count;
    const figures: [string, string][] = [];
    if (s.avgRating !== null) figures.push([stars(s.avgRating), 'average rating']);
    if (s.hours) figures.push([String(s.hours), 'hours, roughly']);
    if (fives) figures.push([String(fives), fives === 1 ? 'five-star film' : 'five-star films']);
    figures.forEach(([big, small], i) => {
      head(ctx, big, 860 + i * 130, 66, c.ink, 1, 570, 420);
      text(ctx, small, 570, 932 + i * 130, { size: 28, color: c.ink, width: 420 });
    });
    if (fav) {
      poster(ctx, img, fav.name, fav.year, M, 860, 440, 660);
      text(ctx, 'Favourite', 570, 1300, { size: 30, color: c.pop, width: 420 });
      head(ctx, fav.name, 1346, 58, c.ink, 3, 570, 420);
    }
    const directors = s.directors.filter((t) => t.count > 1).slice(0, 3);
    if (s.activeMonth) {
      text(ctx, `${s.activeMonth.name} was your month, with ${s.activeMonth.count}.`, M, directors.length ? 1572 : 1590, { size: 40, color: c.ink, width: FULL });
    }
    if (directors.length) {
      text(ctx, 'Top directors', M, 1652, { size: 26, color: c.pop, width: FULL });
      text(ctx, directors.map((t) => t.name).join(', '), M, 1688, { size: 36, family: SERIF, color: c.ink, width: FULL });
    }
  },
};

const personalityCard: Card = {
  id: 'personality',
  title: 'My Film Personality',
  async draw(ctx, d) {
    const c = page(ctx, d, 'personality');
    let y = text(ctx, d.persona.title, M, 340, { size: 160, family: FUNK, color: c.ink, width: FULL, maxLines: 4, leading: 1.05 });
    for (const why of d.persona.evidence.slice(0, 2)) y = text(ctx, why, M, y + 48, { size: 42, color: c.ink, width: FULL, maxLines: 3, leading: 1.3 });
    const words = ownWords(d.stats);
    if (words) {
      const top = Math.max(y + 110, 1240);
      const end = head(ctx, `“${words.quote}”`, top, 68, c.pop, 4);
      text(ctx, `You, on ${words.film.name}`, M, end + 32, { size: 34, color: c.ink, width: FULL });
    }
  },
};

const ICON = 30;

/** Five stars filled to the rating, so half stars read at a glance. Returns the x after the row. */
function starRow(ctx: Ctx, score: number, x: number, y: number, color: string) {
  const star = (left: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? ICON * 0.22 : ICON * 0.52;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(left + ICON / 2 + r * Math.cos(a), y + ICON * 0.52 + r * Math.sin(a));
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const left = x + i * (ICON + 4);
    ctx.globalAlpha = 0.22;
    star(left);
    ctx.fill();
    const fill = Math.min(1, Math.max(0, score - i));
    if (!fill) continue;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.rect(left, y - 4, ICON * fill, ICON + 8);
    ctx.clip();
    star(left);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  return x + 5 * (ICON + 4) - 4;
}

function heart(ctx: Ctx, x: number, y: number, color: string) {
  const s = ICON;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + s / 2, y + s * 0.95);
  ctx.bezierCurveTo(x - s * 0.3, y + s * 0.45, x + s * 0.08, y - s * 0.12, x + s / 2, y + s * 0.28);
  ctx.bezierCurveTo(x + s * 0.92, y - s * 0.12, x + s * 1.3, y + s * 0.45, x + s / 2, y + s * 0.95);
  ctx.fill();
}

const topFour: Card = {
  id: 'top4',
  title: 'My Top 4 Films',
  async draw(ctx, d) {
    const films = featured(d);
    const imgs = await images(d, films);
    const c = page(ctx, d, 'top4');
    head(ctx, films.length === 4 ? 'Your top four' : 'Your top films', 250, 96, c.ink);
    films.forEach((f, i) => {
      const x = M + (i % 2) * 462;
      const y = 375 + Math.floor(i / 2) * 705;
      poster(ctx, imgs[i], f.name, f.year, x, y, 438, 540);
      text(ctx, f.name, x, y + 552, { size: 34, family: SERIF, color: c.ink, width: 438 });
      const after = f.score === null ? x : starRow(ctx, f.score, x, y + 600, c.accent);
      if (f.liked) heart(ctx, after === x ? x : after + 14, y + 600, c.accent);
      const seen = f.dates.at(-1);
      if (seen) {
        const times = f.plays > 1 ? `, ${f.plays} times` : '';
        text(ctx, `Watched ${prettyDate(seen, d.stats.scope === 'all')}${times}`, x, y + 642, { size: 26, color: c.ink, width: 438 });
      }
    });
  },
};

const directorsCard: Card = {
  id: 'directors',
  title: 'My Favourite Directors',
  async draw(ctx, d) {
    const [top, ...rest] = d.stats.directors;
    const films = top.films.slice(0, 3);
    const imgs = await images(d, films);
    const c = page(ctx, d, 'directors');
    text(ctx, top.count > 1 ? 'You kept going back to' : 'A director you met', M, 340, { size: 40, color: c.ink, width: FULL });
    const y = head(ctx, top.name, 420, 160, c.accent, 3);
    const share = Math.round((top.count / d.stats.totalFilms) * 100);
    text(ctx, `${plural(top.count, 'film')}${top.avg === null ? '' : `, ${stars(top.avg)} average`}${share >= 5 ? `, ${share}% of your list` : ''}`, M, y + 30, { size: 40, color: c.ink, width: FULL });
    films.forEach((f, i) => {
      poster(ctx, imgs[i], f.name, f.year, M + i * 306, 940, 288, 432);
      if (f.score !== null) text(ctx, stars(f.score), M + i * 306, 1384, { size: 28, color: c.ink });
    });
    rest.slice(0, 3).forEach((t, i) => {
      head(ctx, t.name, 1470 + i * 74, 52, c.ink, 1, M, 700);
      text(ctx, plural(t.count, 'film'), W - M, 1484 + i * 74, { size: 30, color: c.ink, align: 'right', width: 200 });
    });
  },
};

const monthsCard: Card = {
  id: 'calendar',
  title: 'My Cinema Calendar',
  async draw(ctx, d) {
    const s = d.stats;
    const c = page(ctx, d, 'calendar');
    text(ctx, 'Your loudest month', M, 340, { size: 40, color: c.ink });
    head(ctx, s.activeMonth?.name ?? 'Not yet', 420, 160, c.accent);
    const max = Math.max(1, ...s.months.map((m) => m.count));
    s.months.forEach((m, i) => {
      const x = M + i * 76;
      const h = Math.max(6, (m.count / max) * 700);
      ctx.fillStyle = m.index === s.activeMonth?.index ? c.accent : c.ink;
      ctx.fillRect(x, 1500 - h, 60, h);
      if (m.count) text(ctx, String(m.count), x + 30, 1460 - h, { size: 28, color: c.ink, align: 'center' });
      text(ctx, MONTHS[i][0], x + 30, 1524, { size: 30, color: c.ink, align: 'center' });
    });
  },
};

const tasteCard: Card = {
  id: 'taste',
  title: 'My Taste',
  async draw(ctx, d) {
    const s = d.stats;
    const c = page(ctx, d, 'taste');
    head(ctx, 'How you rate', 280, 96, c.ink);
    const max = Math.max(1, ...s.ratingCounts.map((r) => r.count));
    const mode = s.ratingCounts.find((r) => r.count === max)!;
    s.ratingCounts.forEach((r, i) => {
      const h = Math.max(6, (r.count / max) * 380);
      ctx.fillStyle = r.count === max ? c.accent : c.ink;
      ctx.fillRect(M + i * 91, 820 - h, 74, h);
    });
    text(ctx, '½', M, 840, { size: 30, color: c.ink });
    text(ctx, '5★', W - M, 840, { size: 30, color: c.ink, align: 'right' });
    if (s.ratedCount) text(ctx, `Your go-to is ${stars(mode.stars)}, on ${plural(mode.count, 'film')}.`, M, 910, { size: 40, color: c.ink, width: FULL });

    const genres = s.genres.slice(0, 3).map((g) => ({ name: g.name, count: g.count }));
    const rows = genres.length ? genres : s.decades.slice(0, 3).map((g) => ({ name: `The ${g.name}`, count: g.count }));
    rows.forEach((row, i) => {
      const y = 1040 + i * 130;
      const share = row.count / Math.max(1, s.totalFilms);
      head(ctx, row.name, y, 52, c.ink, 1, M, 660);
      text(ctx, `${Math.round(share * 100)}%`, W - M, y + 8, { size: 40, color: c.ink, align: 'right', width: 200 });
      ctx.fillStyle = c.accent;
      ctx.fillRect(M, y + 72, FULL * share, 14);
    });

    const delta = versusAudience(s);
    const day = favouriteDay(s);
    const line =
      delta !== null
        ? Math.abs(delta) < 0.15
          ? 'You rate almost exactly like the TMDB audience.'
          : `You rate ${Math.abs(delta).toFixed(1)}★ ${delta > 0 ? 'higher' : 'lower'} than the TMDB audience.`
        : s.medianRelease !== null
          ? `Half your films came out in ${Math.round(s.medianRelease)} or earlier.`
          : '';
    if (line) head(ctx, line, 1480, 52, c.pop, 2);
    if (day) text(ctx, `${day.day} is your film night, with ${day.count} entries.`, M, 1620, { size: 36, color: c.ink, width: FULL });
  },
};

/** Four records that are particular to this viewer, most telling first. */
export function moments(s: Stats): [string, string][] {
  const low = [...s.ranked].reverse().find((f) => f.score !== null && f.score <= 2);
  const again = s.mostRewatched[0];
  const day = favouriteDay(s);
  const all: ([string, string] | false | undefined | null)[] = [
    s.streak.length > 1 && [`${s.streak.length} days`, `in a row, from ${prettyDate(s.streak.from, false)}`],
    low && [stars(low.score), `is what you gave ${low.name}`],
    s.busiest && s.busiest.count > 1 && [`${s.busiest.count} films`, `on ${prettyDate(s.busiest.date, false)} alone`],
    day && [`${day.day}s`, `your film night, ${day.count} entries`],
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
    const c = page(ctx, d, 'stats');
    moments(d.stats).forEach(([big, caption], i) => {
      const y = 320 + i * 340;
      head(ctx, big, y, 150, c.accent);
      text(ctx, caption, M, y + 172, { size: 42, color: c.ink, width: FULL, maxLines: 2, leading: 1.25 });
    });
  },
};

export function cardsFor(stats: Stats): Card[] {
  return [year, personalityCard, topFour, stats.directors.length ? directorsCard : monthsCard, momentsCard, tasteCard];
}

export async function renderCard(card: Card, data: Drawing): Promise<Blob> {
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
