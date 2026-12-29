/** A fictional film fan, written in the same CSV shape as a real Letterboxd export. */
// [title, year, watched date, rating, liked, rewatch, review]
type Row = [string, number, string, number | null, 0 | 1, 0 | 1, string?];

export const DEMO_ROWS: Row[] = [
  ['Aftersun', 2022, '2026-01-04', 5, 1, 0, 'nobody warned me. NOBODY.'],
  ['Paris, Texas', 1984, '2026-01-11', 4.5, 1, 0],
  ['Chungking Express', 1994, '2026-01-12', 5, 1, 0, 'i will now be eating expired pineapple and thinking about the camera work'],
  ['Heat', 1995, '2026-01-24', 4, 0, 0],
  ['In the Mood for Love', 2000, '2026-02-13', 5, 1, 0, 'the most romantic film where nothing happens. every frame aches.'],
  ['Past Lives', 2023, '2026-02-14', 4.5, 1, 0],
  ['La La Land', 2016, '2026-02-15', 3.5, 0, 0],
  ['Before Sunrise', 1995, '2026-02-22', 5, 1, 0, 'two people walking and talking. peak cinema, no notes'],
  ['Before Sunset', 2004, '2026-02-23', 5, 1, 0],
  ['Dune: Part Two', 2024, '2026-03-07', 4, 0, 0, 'big sand. big sound. my seat moved.'],
  ['Arrival', 2016, '2026-03-15', 4.5, 1, 0],
  ['Spirited Away', 2001, '2026-03-28', 5, 1, 1],
  ['Parasite', 2019, '2026-04-03', 5, 1, 0, 'the stairs!!!! THE STAIRS!!!!'],
  ['Oldboy', 2003, '2026-04-04', 4.5, 0, 0],
  ['Decision to Leave', 2022, '2026-04-05', 4, 1, 0],
  ['Mulholland Drive', 2001, '2026-04-19', 4, 0, 0, 'i understood everything (i am lying)'],
  ['Seven Samurai', 1954, '2026-05-02', 5, 1, 0],
  ['Pather Panchali', 1955, '2026-05-17', 5, 1, 0],
  ['City of God', 2002, '2026-06-06', 4.5, 0, 0],
  ['Amélie', 2001, '2026-06-20', 3.5, 0, 0],
  ['Portrait of a Lady on Fire', 2019, '2026-07-01', 4.5, 1, 0],
  ['Oppenheimer', 2023, '2026-07-12', 4, 0, 0, 'great score, too many men in rooms'],
  ['Interstellar', 2014, '2026-07-13', 4.5, 1, 1],
  ['Inception', 2010, '2026-07-14', 4, 0, 1],
  ['The Grand Budapest Hotel', 2014, '2026-08-02', 4, 0, 0],
  ['Moonlight', 2016, '2026-08-23', 5, 1, 0],
  ['Morbius', 2022, '2026-09-05', 0.5, 0, 0, 'i did this to myself'],
  ['Chungking Express', 1994, '2026-09-19', 5, 1, 1],
  ['Zodiac', 2007, '2026-10-03', 4.5, 0, 0],
  ['The Handmaiden', 2016, '2026-10-24', 4.5, 1, 0],
  ['Perfect Days', 2023, '2026-11-08', 4.5, 1, 0, 'a man cleans toilets and i have never felt more at peace'],
  ['Fallen Angels', 1995, '2026-11-21', 4, 1, 0],
  ['Aftersun', 2022, '2026-12-06', 5, 1, 1],
  ['Tokyo Story', 1953, '2026-12-13', 5, 1, 0],
  ['Little Women', 2019, '2026-12-25', 4, 1, 0],
  ['Lady Bird', 2017, '2025-11-02', 4.5, 1, 0],
  ['Whiplash', 2014, '2025-12-14', 4.5, 0, 0],
];

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;

export function demoFiles(): Record<string, string> {
  const line = (cells: (string | number)[]) => cells.map((c) => q(String(c))).join(',');
  const uri = (name: string) => `demo:film/${encodeURIComponent(name)}`;
  const diary = ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date'];
  const reviews = ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date'];
  const watched = new Map<string, string>();
  const ratings = new Map<string, string>();
  const likes = new Map<string, string>();
  DEMO_ROWS.forEach(([name, year, date, rating, liked, rewatch, review], i) => {
    diary.push(line([date, name, year, `demo:log/${i}`, rating ?? '', rewatch ? 'Yes' : '', '', date]));
    if (review) reviews.push(line([date, name, year, `demo:log/${i}`, rating ?? '', '', review, '', date]));
    watched.set(name, line([date, name, year, uri(name)]));
    if (rating) ratings.set(name, line([date, name, year, uri(name), rating]));
    if (liked) likes.set(name, line([date, name, year, uri(name)]));
  });
  return {
    'profile.csv': `Username,Given Name,Favorite Films\nsample_cinephile,Abhishek,"${uri('Chungking Express')}, ${uri('Aftersun')}"`,
    'diary.csv': diary.join('\n'),
    'reviews.csv': reviews.join('\n'),
    'watched.csv': ['Date,Name,Year,Letterboxd URI', ...watched.values()].join('\n'),
    'ratings.csv': ['Date,Name,Year,Letterboxd URI,Rating', ...ratings.values()].join('\n'),
    'likes/films.csv': ['Date,Name,Year,Letterboxd URI', ...likes.values()].join('\n'),
  };
}
