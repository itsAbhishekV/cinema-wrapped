import Papa from 'papaparse';
import { ExportError } from './zip';

/** Turns a member's public RSS feed into the same CSV files the export has, so one parser serves both. */
export function filesFromFeed(xml: string, username: string): Record<string, string> {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const diary: Record<string, string>[] = [];
  const reviews: Record<string, string>[] = [];
  const liked: Record<string, string>[] = [];
  let name = '';

  for (const item of doc.getElementsByTagName('item')) {
    const get = (tag: string) => item.getElementsByTagName(tag)[0]?.textContent?.trim() ?? '';
    const film = get('letterboxd:filmTitle');
    // Lists share the feed but have no film title; watches without a date aren't diary entries.
    const date = get('letterboxd:watchedDate');
    if (!film || !date) continue;
    name ||= get('dc:creator');
    const uri = get('link');
    const row = { Date: date, Name: film, Year: get('letterboxd:filmYear'), 'Letterboxd URI': uri, Rating: get('letterboxd:memberRating') };
    diary.push({ ...row, Rewatch: get('letterboxd:rewatch'), 'Watched Date': date });
    if (get('letterboxd:memberLike') === 'Yes') liked.push(row);
    if (get('guid').includes('review')) {
      const text = get('description')
        .replace(/<p>\s*<img[^>]*>\s*<\/p>/i, '')
        .replace(/<p>\s*<em>This review may contain spoilers\.<\/em>\s*<\/p>/i, '')
        .replace(/<\/p>/gi, '\n');
      reviews.push({ ...row, Review: text, 'Watched Date': date });
    }
  }
  if (!diary.length) throw new ExportError('That profile has no dated diary entries in its public feed.');

  return {
    'diary.csv': Papa.unparse(diary),
    'reviews.csv': reviews.length ? Papa.unparse(reviews) : 'Date,Name,Year,Review',
    'likes/films.csv': liked.length ? Papa.unparse(liked) : 'Date,Name,Year,Letterboxd URI',
    'profile.csv': Papa.unparse([{ Username: username, 'Given Name': name || username }]),
  };
}
