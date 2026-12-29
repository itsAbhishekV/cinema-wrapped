/**
 * Optional headline face. Dream Kudos is free for personal use only, so the file is
 * kept out of git. Without it the site falls back to Bricolage Grotesque.
 */
const [url] = Object.values(import.meta.glob<string>('./fonts/local/*.ttf', { eager: true, query: '?url', import: 'default' }));

export const hasFunk = !!url;

if (url) {
  // Letters only, so digits, stars and punctuation stay in Bricolage.
  const face = new FontFace('Funk', `url(${url})`, {
    weight: '100 900',
    unicodeRange: 'U+0041-005A, U+0061-007A, U+00C0-00D6, U+00D8-00F6, U+00F8-00FF, U+2019, U+0027',
  });
  document.fonts.add(face);
  document.documentElement.classList.add('funk');
}
