export const W = 1080;
export const H = 1920;
export const DISPLAY = '"Fraunces Variable", Georgia, serif';
export const SANS = '"Instrument Sans Variable", Helvetica, Arial, sans-serif';

export type Ctx = CanvasRenderingContext2D;

export async function loadFonts() {
  await Promise.all(
    [`350 40px ${DISPLAY}`, `400 40px ${SANS}`, `600 40px ${SANS}`].map((f) => document.fonts.load(f)),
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
  ctx.font = `${s.italic ? 'italic ' : ''}${s.weight ?? 400} ${size}px ${s.family ?? SANS}`;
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

/** Poster image, or a plain type-only card when there is no artwork. */
export function poster(ctx: Ctx, img: HTMLImageElement | null, title: string, year: number | null, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (img) cover(ctx, img, x, y, w, h);
  else {
    ctx.fillStyle = '#2a211d';
    ctx.fillRect(x, y, w, h);
    if (w > 200) {
      text(ctx, title, x + w * 0.07, y + h * 0.42, { size: w * 0.15, family: DISPLAY, weight: 350, color: '#ffffff', width: w * 0.86, maxLines: 4, leading: 1.05 });
      text(ctx, String(year ?? ''), x + w * 0.07, y + h * 0.9, { size: w * 0.075, color: '#a3a3a3' });
    }
  }
  ctx.restore();
}

export function rule(ctx: Ctx, y: number, color: string, x = 90, w = W - 180, h = 2) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
