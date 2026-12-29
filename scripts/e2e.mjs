// Usage: node scripts/e2e.mjs <outDir> <demo|tricky|real> [zipPath]   (needs `npm run preview -- --port 4317`)
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import JSZip from 'jszip';
import { chromium } from 'playwright-core';

const [out, mode, zipPath] = process.argv.slice(2);
const exe = process.env.CHROMIUM ?? `${homedir()}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];

for (const [device, viewport] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  if (mode === 'tricky' && device === 'phone') continue;
  const page = await browser.newPage({ viewport, acceptDownloads: true, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(`${device}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${device}: ${m.text()}`));
  await page.goto('http://localhost:4317/');
  await page.screenshot({ path: `${out}/${mode}-${device}-00-landing.png` });

  if (mode === 'demo') await page.getByText('Watch a sample').click();
  else {
    let buffer, name;
    if (mode === 'tricky') {
      const films = [['Se7en', 1995], ['WALL·E', 2008], ['GoodFellas', 1990], ['Gangs of Wasseypur – Part 1', 2012], ['F1', 2025], ['Amélie', 2001],
        ['The Lord of the Rings: The Return of the King', 2003], ['3 Idiots', 2009], ['Léon: The Professional', 1994], ['A Film That Does Not Exist Qzx', 2020]];
      const zip = new JSZip();
      zip.file('diary.csv', 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' +
        films.map(([n, y], i) => `2026-03-0${(i % 9) + 1},"${n}",${y},u${i},4,,,2026-03-0${(i % 9) + 1}`).join('\n'));
      buffer = await zip.generateAsync({ type: 'nodebuffer' });
      name = 'letterboxd-test-2026-12-01-00-00-utc.zip';
    }
    await page.locator('input[type=file]').setInputFiles(buffer ? { name, mimeType: 'application/zip', buffer } : zipPath);
    await page.getByText('Which cut').waitFor();
    await page.screenshot({ path: `${out}/${mode}-${device}-01-setup.png` });
    if (mode === 'real') await page.getByText('No, keep it offline').click();
    await page.getByRole('button', { name: /Roll film/ }).click();
  }
  await page.locator('#verdict').waitFor({ timeout: 240000 });
  if (mode === 'tricky') {
    console.log('notice:', await page.locator('.notice').textContent().catch(() => 'none (all matched)'));
    console.log('directors:', await page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('aftercredits.meta.v1.wikidata') || '{}')).map(([k, v]) => `${k} -> ${v.directors} ${v.runtime} ${v.countries} poster:${!!v.poster}`)));
  }

  const ids = ['year', 'calendar', 'personality', 'directors', 'films', 'genres', 'passport', 'obsessions', 'soundtrack', 'reviews', 'verdict'];
  // Load lazy posters and fire reveal animations before capturing.
  for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 500) {
    await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(2500);
  for (const [i, id] of ids.entries()) await page.locator(`#${id}`).screenshot({ path: `${out}/${mode}-${device}-${String(i + 2).padStart(2, '0')}-${id}.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) errors.push(`${device}: horizontal overflow ${overflow}px`);

  if (mode !== 'tricky') {
    await page.locator('#calendar .strips button:not(:disabled)').first().click();
    await page.screenshot({ path: `${out}/${mode}-${device}-20-month.png` });
    await page.keyboard.press('Escape');
  }
  await page.locator('nav .share').click();
  await page.getByRole('button', { name: /Download all five/ }).and(page.locator(':enabled')).waitFor({ timeout: 60000 });
  await page.screenshot({ path: `${out}/${mode}-${device}-21-studio.png` });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download all five/ }).click()]);
  const pack = `${out}/${mode}-${device}-pack.zip`;
  await dl.saveAs(pack);
  const { readFileSync } = await import('node:fs');
  const zip = await JSZip.loadAsync(readFileSync(pack));
  for (const f of Object.values(zip.files)) {
    const png = await f.async('nodebuffer');
    writeFileSync(`${out}/${mode}-${device}-card-${f.name}`, png);
    console.log(f.name, png.readUInt32BE(16), 'x', png.readUInt32BE(20));
  }
  await page.close();
}
await browser.close();
console.log('errors:', errors);
