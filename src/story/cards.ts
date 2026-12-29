import { MONTHS } from '../lib/dates';
import { plural, stars, type Personality } from '../lib/narrative';
import type { ScopedFilm, Stats } from '../lib/stats';
import { DISPLAY, H, W, cover, loadFonts, loadImage, poster, rule, text, type Ctx } from './canvas';

export interface CardData { stats: Stats; persona: Personality; name: string }
export interface Card { id: string; title: string; draw: (ctx: Ctx, d: CardData) => Promise<void> }

const INK = '#100d0b';
const PAPER = '#ece4d6';
const GOLD = '#d3a35f';
const WINE = '#3b1418';
const M = 80;

export const siteLabel = () => {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined;
  if (configured) return configured.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const h = location.hostname;
  return !h || h === 'localhost' || /^[\d.]+$/.test(h) ? '' : location.host;
};

const fill = (ctx: Ctx, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
};

const big = (ctx: Ctx, value: string, y: number, size: number, color: string, maxLines = 1) =>
  text(ctx, value, M, y, { size, family: DISPLAY, weight: 350, color, width: W - M * 2, maxLines, leading: 1 });

// Content stays inside y 150–1780 so Instagram's own chrome doesn't cover it.
function frame(ctx: Ctx, d: CardData, label: string, color: string) {
  text(ctx, label, M, 160, { size: 34, weight: 600, color, width: 640 });
  text(ctx, d.stats.label, W - M, 160, { size: 34, weight: 600, color, align: 'right' });
  rule(ctx, 215, color, M, W - M * 2, 1);
  rule(ctx, 1720, color, M, W - M * 2, 1);
  text(ctx, d.stats.partial ? d.stats.coverage : `${d.name}’s year in film`, M, 1742, { size: 28, color, width: 620 });
  text(ctx, siteLabel() || 'Aftercredits', W - M, 1742, { size: 28, weight: 600, color, align: 'right', width: 280 });
}

const images = (films: ScopedFilm[]) => Promise.all(films.map((f) => loadImage(f.meta?.poster)));

/** Label and value pairs separated by rules. */
function rows(ctx: Ctx, list: [string, string][], y: number, step: number, color: string) {
  list.forEach(([k, v], i) => {
    const top = y + i * step;
    rule(ctx, top, color, M, W - M * 2, 1);
    text(ctx, k, M, top + step * 0.32, { size: 30, color, width: 360 });
    text(ctx, v, W - M, top + step * 0.18, { size: step * 0.54, family: DISPLAY, weight: 350, color, align: 'right', width: 540 });
  });
}

const year: Card = {
  id: 'year',
  title: 'My Year in Cinema',
  async draw(ctx, d) {
    const s = d.stats;
    const fav = s.ranked[0];
    const [img] = await images(fav ? [fav] : []);
    fill(ctx, INK);
    if (img) {
      cover(ctx, img, 0, 0, W, 1000);
      const g = ctx.createLinearGradient(0, 0, 0, 1000);
      g.addColorStop(0, 'rgba(10,10,10,.85)');
      g.addColorStop(0.3, 'rgba(10,10,10,0)');
      g.addColorStop(0.65, 'rgba(10,10,10,0)');
      g.addColorStop(1, INK);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, 1001);
    }
    frame(ctx, d, `${d.name}’s cinema`, PAPER);
    big(ctx, `${s.totalFilms} ${s.totalFilms === 1 ? 'film' : 'films'}`, img ? 880 : 420, 300, PAPER);
    rows(
      ctx,
      [
        ['Favourite film', fav?.name ?? '—'],
        s.directors[0] ? ['Favourite director', s.directors[0].name] : ['Busiest month', s.activeMonth?.name ?? '—'],
        ['Film type', d.persona.title],
        ['Hours (estimate)', String(s.hours)],
      ],
      1190,
      128,
      PAPER,
    );
  },
};

const personalityCard: Card = {
  id: 'personality',
  title: 'My Film Personality',
  async draw(ctx, d) {
    fill(ctx, WINE);
    frame(ctx, d, 'My film type', PAPER);
    let y = big(ctx, d.persona.title, 340, 180, GOLD, 4);
    y = text(ctx, d.persona.tagline, M, y + 60, { size: 52, color: PAPER, width: W - M * 2, maxLines: 4, leading: 1.3 });
    const top = Math.max(y + 80, 1260);
    d.persona.evidence.slice(0, 3).forEach((line, i) => {
      rule(ctx, top + i * 145, 'rgba(236,228,214,.3)', M, W - M * 2, 1);
      text(ctx, line, M, top + i * 145 + 32, { size: 36, color: PAPER, width: W - M * 2, maxLines: 2, leading: 1.25 });
    });
  },
};

const topFour: Card = {
  id: 'top4',
  title: 'My Top 4 Films',
  async draw(ctx, d) {
    const films = d.stats.ranked.slice(0, 4);
    const imgs = await images(films);
    fill(ctx, INK);
    frame(ctx, d, 'My top four', PAPER);
    films.forEach((f, i) => {
      const x = M + (i % 2) * 468;
      const y = 260 + Math.floor(i / 2) * 725;
      poster(ctx, imgs[i], f.name, f.year, x, y, 452, 630);
      text(ctx, f.name, x, y + 644, { size: 36, weight: 600, color: PAPER, width: 452 });
      text(ctx, `${f.year ?? ''}   ${stars(f.score)}`, x, y + 688, { size: 26, color: '#a3a3a3', width: 452 });
    });
  },
};

const directorsCard: Card = {
  id: 'directors',
  title: 'My Favourite Directors',
  async draw(ctx, d) {
    const top = d.stats.directors.slice(0, 5);
    const imgs = await images(top.map((t) => t.films[0]));
    fill(ctx, INK);
    frame(ctx, d, 'My directors', PAPER);
    big(ctx, 'Directors', 290, 190, PAPER);
    top.forEach((t, i) => {
      const y = 590 + i * 222;
      rule(ctx, y, 'rgba(236,228,214,.3)', M, W - M * 2, 1);
      poster(ctx, imgs[i], t.films[0].name, t.films[0].year, M, y + 18, 124, 186);
      text(ctx, t.name, 236, y + 46, { size: 68, family: DISPLAY, weight: 350, color: PAPER, width: W - M - 236 });
      text(ctx, `${plural(t.count, 'film')}, average ${stars(t.avg)}`, 236, y + 144, { size: 30, color: PAPER, width: 700 });
    });
  },
};

const monthsCard: Card = {
  id: 'calendar',
  title: 'My Cinema Calendar',
  async draw(ctx, d) {
    const s = d.stats;
    fill(ctx, INK);
    frame(ctx, d, 'Month by month', PAPER);
    big(ctx, s.activeMonth?.name ?? 'Calendar', 290, 190, PAPER);
    const max = Math.max(1, ...s.months.map((m) => m.count));
    s.months.forEach((m, i) => {
      const y = 600 + i * 90;
      text(ctx, MONTHS[i].slice(0, 3), M, y + 14, { size: 32, weight: 600, color: PAPER });
      ctx.fillStyle = m.index === s.activeMonth?.index ? GOLD : PAPER;
      ctx.fillRect(200, y, (m.count / max) * 690, 62);
      text(ctx, m.covered ? String(m.count) : '–', W - M, y + 8, { size: 48, family: DISPLAY, weight: 350, color: PAPER, align: 'right' });
    });
  },
};

const statsCard: Card = {
  id: 'stats',
  title: 'My Cinema Statistics',
  async draw(ctx, d) {
    const s = d.stats;
    fill(ctx, INK);
    frame(ctx, d, 'My numbers', PAPER);
    const list: [string, string][] = [
      ['Films', String(s.totalFilms)],
      ['Diary entries', String(s.diaryEntries)],
      ['Hours (estimate)', String(s.hours)],
      ['Average rating', stars(s.avgRating)],
      ['Rewatches', String(s.rewatches)],
      ['Longest streak', plural(s.streak.length, 'day')],
      ['Busiest day', s.busiest && s.busiest.count > 1 ? plural(s.busiest.count, 'film') : '—'],
      ['Top decade', s.decades[0]?.name ?? '—'],
      ['Top genre', s.genres[0]?.name ?? '—'],
      ['Oldest film', String(s.oldest?.year ?? '—')],
    ];
    const shown = list.filter(([, v]) => v !== '—');
    rows(ctx, shown, 270, Math.min(180, 1420 / shown.length), PAPER);
  },
};

export function cardsFor(stats: Stats): Card[] {
  return [year, personalityCard, topFour, stats.directors.length ? directorsCard : monthsCard, statsCard];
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
