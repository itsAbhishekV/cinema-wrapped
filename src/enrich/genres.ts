const RULES: [RegExp, string][] = [
  [/superhero/, 'Superhero'], [/noir/, 'Noir'], [/science fiction|sci-fi|cyberpunk|dystopia|time.travel/, 'Sci-Fi'],
  [/romance|romantic/, 'Romance'], [/comedy|satir|parody/, 'Comedy'], [/thriller|suspense/, 'Thriller'],
  [/horror|slasher/, 'Horror'], [/crime|gangster|heist|mafia|police/, 'Crime'], [/mystery|detective|whodunit/, 'Mystery'],
  [/action|martial arts/, 'Action'], [/adventure/, 'Adventure'], [/fantasy/, 'Fantasy'], [/animat|anime/, 'Animation'],
  [/documentary/, 'Documentary'], [/western/, 'Western'], [/\bwar\b/, 'War'], [/music/, 'Musical'],
  [/biograph/, 'Biography'], [/histor|period/, 'History'], [/sport|racing|boxing/, 'Sports'], [/\bspy\b|espionage/, 'Spy'],
  [/family|children/, 'Family'], [/coming.of.age|teen/, 'Coming-of-age'], [/drama/, 'Drama'],
];

/** Collapses Wikidata's very granular genre labels into a familiar set. */
export function canonicalGenres(labels: string[]): string[] {
  const out = new Set<string>();
  for (const label of labels) {
    const l = label.toLowerCase();
    for (const [re, g] of RULES) if (re.test(l)) out.add(g);
  }
  return [...out];
}
