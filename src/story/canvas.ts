export const W = 1080;
export const H = 1920;
export const SERIF = '"Bricolage Grotesque Variable", Georgia, serif';
export const SANS = '"Instrument Sans Variable", Helvetica, Arial, sans-serif';
export const MONO = '"Instrument Sans Variable", ui-monospace, monospace';

export type Ctx = CanvasRenderingContext2D;

export async function loadFonts() {
  await Promise.all(
    [`400 40px ${SERIF}`, `italic 400 40px ${SERIF}`, `700 40px ${SERIF}`, `400 40px ${SANS}`, `700 40px ${SANS}`, `400 40px ${MONO}`].map((f) =>
      document.fonts.load(f),
    ),
  );
}

export interface TextStyle {
  size: number;
  family?: string;
  weight?: number;
  italic?: boolean;
  color?: string;
  align?: CanvasTextAlign;
  tracking?: number;
}

export function setFont(ctx: Ctx, s: TextStyle, size = s.size) {
  const weight = s.family === SERIF ? 700 : (s.weight ?? 400);
  ctx.font = `${weight} ${size}px ${s.family ?? SANS}`;
  ctx.letterSpacing = `${s.tracking ?? 0}px`;
}

function wrap(ctx: Ctx, text: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws wrapped text, shrinking until it fits `maxLines`, so nothing is clipped. Returns the y below it. */
export function text(ctx: Ctx, value: string, x: number, y: number, style: TextStyle & { width?: number; maxLines?: number; leading?: number }) {
  const width = style.width ?? W - 180;
  const maxLines = style.maxLines ?? 1;
  let size = style.size;
  let lines: string[];
  for (;;) {
    setFont(ctx, style, size);
    lines = wrap(ctx, value, width);
    if ((lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= width)) || size <= 16) break;
    size -= 2;
  }
  ctx.fillStyle = style.color ?? '#efe6d2';
  ctx.textAlign = style.align ?? 'left';
  ctx.textBaseline = 'top';
  const lh = size * (style.leading ?? 1.08);
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  ctx.letterSpacing = '0px';
  return y + Math.min(lines.length, maxLines) * lh;
}

export function loadImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 8000);
    img.crossOrigin = 'anonymous';
    img.onload = () => (clearTimeout(timer), resolve(img));
    img.onerror = () => (clearTimeout(timer), resolve(null));
    img.src = url;
  });
}

export function cover(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

export const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7);
export const ART = [
  ['#7c2d12', '#f4a261'], ['#14342b', '#d8c99b'], ['#3b0d11', '#e4572e'], ['#1d2d44', '#f0c987'],
  ['#4a4e2a', '#efe6d2'], ['#5b1a3a', '#f2b5a7'], ['#20160f', '#d9a441'], ['#0f3d46', '#f26b3a'],
];

/** Poster image, or a typographic one-sheet when there is no artwork. */
export function poster(ctx: Ctx, img: HTMLImageElement | null, title: string, year: number | null, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (img) cover(ctx, img, x, y, w, h);
  else {
    const [bg, fg] = ART[hue(title) % ART.length];
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x + w * ((hue(title) % 7) / 8 + 0.1), y + h * 0.3, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, title, x + w * 0.08, y + h * 0.52, { size: w * 0.13, family: SERIF, italic: true, color: '#fff6e6', width: w * 0.84, maxLines: 3 });
    text(ctx, String(year ?? ''), x + w * 0.08, y + h * 0.91, { size: w * 0.07, family: MONO, color: fg });
  }
  ctx.restore();
}

export function grain(ctx: Ctx, amount = 0.09) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const t = tile.getContext('2d')!;
  const data = t.createImageData(256, 256);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() * 255;
    data.data.set([v, v, v, 255], i);
  }
  t.putImageData(data, 0, 0);
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function sprockets(ctx: Ctx, x: number, color: string) {
  ctx.fillStyle = color;
  for (let y = 24; y < H; y += 64) {
    ctx.beginPath();
    ctx.roundRect(x, y, 24, 34, 5);
    ctx.fill();
  }
}

export function rule(ctx: Ctx, y: number, color: string, x = 90, w = W - 180, h = 2) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
