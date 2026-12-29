import type { Stats } from './stats';

export interface Personality { id: string; title: string; tagline: string; evidence: string[]; emoji: string; runnerUp: string | null }

const pct = (n: number) => `${Math.round(n * 100)}%`;
const share = <T,>(xs: T[], f: (x: T) => boolean) => (xs.length ? xs.filter(f).length / xs.length : 0);
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const stars = (n: number | null) => (n === null ? '—' : `${Number(n.toFixed(2))}★`);
export const plural = (n: number, word: string, many = word + 's') => `${n} ${n === 1 ? word : many}`;

export function personality(s: Stats): Personality {
  const films = s.films;
  const n = s.totalFilms;
  const rated = films.filter((f) => f.score !== null);
  const hasGenres = s.genres.length > 0;
  const genreShare = (...g: string[]) => share(films.filter((f) => f.meta?.genres.length), (f) => g.some((x) => f.meta!.genres.includes(x)));
  const old = share(films, (f) => f.year !== null && f.year < 2000);
  const classic = share(films, (f) => f.year !== null && f.year < 1980);
  const fresh = share(films, (f) => f.year !== null && f.year >= Number(s.scope === 'all' ? new Date().getFullYear() : s.scope) - 1);
  const five = share(rated, (f) => f.score === 5);
  const low = share(rated, (f) => f.score! <= 2.5);
  const dark = genreShare('Crime', 'Thriller', 'Horror', 'Mystery', 'War', 'Noir');
  const romance = genreShare('Romance');
  const topDirector = s.directors[0];
  const rewatchShare = s.diaryEntries ? s.rewatches / s.diaryEntries : 0;
  const busy = s.activeMonth && s.diaryEntries >= 12 ? s.activeMonth.count / s.diaryEntries : 0;

  const spread = `Your average rating sits at ${stars(s.avgRating)} across ${plural(rated.length, 'rated film')}.`;
  const era = `The middle of your shelf is ${Math.round(s.medianRelease ?? 0)}: half of what you watched is older.`;
  const oldest = s.oldest ? `You went as far back as ${s.oldest.name} (${s.oldest.year}).` : spread;
  const top = s.ranked[0] ? `Top of the pile: ${s.ranked[0].name}.` : spread;

  type C = Omit<Personality, 'runnerUp'> & { fit: number };
  const c: C[] = [
    {
      id: 'midnight', title: 'The Neo-Noir Night Shift', emoji: '🔪', fit: hasGenres ? clamp((dark - 0.35) * 2.6) : 0,
      tagline: 'You don’t watch movies. You investigate them.',
      evidence: [`${pct(dark)} of your films involve crime, dread or a body somewhere.`, top, `Somebody in your recent history is definitely lying to a detective.`],
    },
    {
      id: 'romantic', title: 'The Letterboxd Romantic', emoji: '💌', fit: hasGenres ? clamp((romance - 0.18) * 3) : 0,
      tagline: 'You will forgive any plot hole if two people look at each other correctly.',
      evidence: [`${pct(romance)} of your films have romance in them.`, `You hit the heart on ${plural(s.likedCount, 'film')}.`, spread],
    },
    {
      id: 'loyalist', title: 'The Director’s Cut Loyalist', emoji: '🎬',
      fit: topDirector && topDirector.count >= 3 ? clamp((topDirector.count / n) * 5) : 0,
      tagline: 'You found a filmmaker and simply never left.',
      evidence: topDirector
        ? [`${plural(topDirector.count, 'film')} by ${topDirector.name} alone.`, `That’s ${pct(topDirector.count / n)} of everything you watched.`, `Your ${topDirector.name} average: ${stars(topDirector.avg)}.`]
        : [],
    },
    {
      id: 'criterion', title: 'The Criterion Core', emoji: '🎞️', fit: clamp((old - 0.25) * 1.6 + classic),
      tagline: 'Restored in 4K is your love language.',
      evidence: [`${pct(old)} of your films were released before 2000.`, oldest, era],
    },
    {
      id: 'premiere', title: 'The Opening Night Regular', emoji: '🍿', fit: clamp((fresh - 0.3) * 1.8),
      tagline: 'If it’s new, you’ve seen it. If it isn’t out, you have opinions already.',
      evidence: [`${pct(fresh)} of your films are from the last couple of release years.`, spread, top],
    },
    {
      id: 'hopper', title: 'The Genre Hopper', emoji: '🪩',
      fit: hasGenres && n >= 12 && s.genres[0].count / n < 0.55 ? clamp((s.genres.length - 7) / 9) : 0,
      tagline: 'Your watchlist has no theme, and that is the theme.',
      evidence: hasGenres
        ? [`You crossed ${plural(s.genres.length, 'genre')}.`, `Even your favourite, ${s.genres[0].name}, only covers ${pct(s.genres[0].count / n)}.`, `${plural(s.decades.length, 'different decade')} of release dates.`]
        : [],
    },
    {
      id: 'generous', title: 'The Five-Star Sweetheart', emoji: '⭐', fit: rated.length >= 5 ? clamp((five - 0.2) * 2.2) : 0,
      tagline: 'Cinema is so back. Cinema was never gone. Five stars.',
      evidence: [`${pct(five)} of your rated films got the full five.`, spread, `Only ${pct(low)} landed at 2.5★ or below.`],
    },
    {
      id: 'contrarian', title: 'The Tough Crowd', emoji: '🧊',
      fit: rated.length >= 5 ? clamp((low - 0.2) * 2 + (3.4 - (s.avgRating ?? 3.4))) : 0,
      tagline: 'You have sat through the credits just to stay mad longer.',
      evidence: [`${pct(low)} of your ratings are 2.5★ or lower.`, spread, s.ranked.at(-1) ? `Somewhere, ${rated.at(-1)?.name} is still recovering.` : spread],
    },
    {
      id: 'rewatcher', title: 'The Comfort Rewatcher', emoji: '🔁', fit: clamp((rewatchShare - 0.12) * 3),
      tagline: 'Why risk a new film when the old one still works?',
      evidence: [`${plural(s.rewatches, 'rewatch', 'rewatches')} in your diary.`, `That’s ${pct(rewatchShare)} of your logs.`, top],
    },
    {
      id: 'binger', title: 'The Festival Sprinter', emoji: '⚡', fit: clamp((busy - 0.28) * 2.2),
      tagline: 'Nothing for weeks, then an entire festival in your bedroom.',
      evidence: s.activeMonth
        ? [`${s.activeMonth.name} alone holds ${pct(busy)} of your diary.`, s.busiest && s.busiest.count > 1 ? `Your record day: ${plural(s.busiest.count, 'film')}.` : spread, `Longest streak: ${plural(s.streak.length, 'day')} in a row.`]
        : [],
    },
  ];
  const fallback: C = {
    id: 'auteur', title: n < 10 ? 'The Slow Cinema Debut' : 'The Open-Minded Projectionist', emoji: '📽️', fit: 0.12,
    tagline: n < 10 ? 'A short filmography so far. Every auteur starts somewhere.' : 'No single lane. You go where the good ones are.',
    evidence: [`${plural(n, 'film')} in this cut.`, spread, s.medianRelease ? era : top],
  };
  const sorted = [...c, fallback].filter((x) => x.fit > 0).sort((a, b) => b.fit - a.fit);
  const [win, next] = n < 8 ? [fallback] : sorted;
  const { fit: _fit, ...rest } = win;
  return { ...rest, runnerUp: next && next.id !== 'auteur' ? next.title : null };
}

const DIRECTOR_TAKES: Record<string, string> = {
  'Christopher Nolan': 'You believe a film should be loud, long and solvable with a diagram. You have explained a timeline to someone who did not ask.',
  'Quentin Tarantino': 'You like your violence with a needle drop and your dialogue about nothing in particular. You have opinions about aspect ratios, and feet come up more than you’d like.',
  'David Fincher': 'You enjoy competence, green-grey lighting and men who should really get some sleep. Your idea of cosy is a case file.',
  'Martin Scorsese': 'You know the voiceover is lying to you and you love it anyway. At some point this year you considered saying “funny how?” out loud.',
  'Anurag Kashyap': 'You like your cinema unfiltered, foul-mouthed and faintly dangerous. Somewhere a censor board just felt a chill.',
  'David Lynch': 'You are completely fine not knowing what happened. Friends have stopped asking you to explain.',
  'Denis Villeneuve': 'You want very large objects, very slowly. Silence is a genre to you.',
  'Wes Anderson': 'Your desk is probably symmetrical. Your feelings are not.',
  'Greta Gerwig': 'You call your mother after. Or you think about it very hard.',
  'Stanley Kubrick': 'You trust a long stare down a corridor more than most people.',
  'Alfred Hitchcock': 'You know the bomb is under the table and you wouldn’t have it any other way. You also check the neighbours’ windows.',
  'Paul Thomas Anderson': 'You like ambitious, unwell men and the long take that follows them.',
  'Wong Kar-wai': 'You have looked at a rainy window and felt like the main character. Correctly.',
  'Satyajit Ray': 'You’d take one honest face over a hundred set pieces.',
  'Park Chan-wook': 'You like your revenge elaborate and beautifully wallpapered.',
  'Sofia Coppola': 'Mood is plot. You will not be taking questions.',
  'Steven Spielberg': 'Under the Letterboxd snark, you just want to look up in wonder while a score swells.',
  'Hayao Miyazaki': 'You want soft wind, good food and a creature you’d die for.',
  'James Gunn': 'You’ll cry about a raccoon and you want a classic-rock cue while you do it.',
  'Guru Dutt': 'You think heartbreak should be lit like a painting, and you’re right.',
};

export function directorTake(s: Stats): { name: string; text: string; tie: string[] } | null {
  const top = s.directors[0];
  if (!top) return null;
  const tie = s.directors.filter((d) => d.count === top.count && d.name !== top.name).map((d) => d.name);
  if (top.count < 2) {
    return { name: top.name, tie: [], text: 'No filmmaker got a second date. You are a cinematic free agent: deeply curious, impossible to pin down.' };
  }
  const known = DIRECTOR_TAKES[top.name];
  const genre = top.films.flatMap((f) => f.meta?.genres ?? [])[0]?.toLowerCase();
  const mood =
    (top.avg ?? 0) >= 4.5 ? 'and you rate them like they’re paying you. This is devotion.'
    : (top.avg ?? 0) >= 3.5 ? 'and you mostly leave happy. A healthy relationship, which is rare in this medium.'
    : 'and you aren’t even that impressed. Blink twice if you need help.';
  return { name: top.name, tie, text: known ?? `You went back ${plural(top.count, 'time')}${genre ? ` for that particular flavour of ${genre}` : ''}, ${mood}` };
}

export function easterEgg(s: Stats): string {
  const low = [...s.ranked].reverse().find((f) => f.score !== null && f.score <= 1.5);
  if (low) return `Post-credits scene: you gave ${low.name} ${stars(low.score)} and still logged it. You wanted it on the record.`;
  if (s.gap.days >= 30) return `Post-credits scene: you vanished for ${s.gap.days} days. We assume you were “getting into series”.`;
  if (s.secondThoughts[0]) return `Post-credits scene: you quietly changed your mind about ${s.secondThoughts[0].film.name}. We saw.`;
  return 'Post-credits scene: your watchlist grew while you were reading this.';
}
