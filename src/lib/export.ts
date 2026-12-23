import { cosmos } from '../state/store';
import { getPreset, type PresetId } from './presets';
import { hashString } from './random';

interface PosterOpts {
  mode: 'universe' | 'name';
  text: string;
  dedication: string;
  presetId: PresetId;
  seed: number;
}

const MONO = '"JetBrains Mono", ui-monospace, monospace';
const SANS = '"Inter", system-ui, sans-serif';
const DISPLAY = '"Syne", "Inter", sans-serif';

function coords(text: string, seed: number) {
  const h = hashString(`${text}|${seed}`);
  const ra = [(h % 24), (h >> 5) % 60, (h >> 11) % 60];
  const dec = [((h >> 17) % 90) * ((h & 1) ? 1 : -1), (h >> 3) % 60];
  const p = (n: number) => String(Math.abs(n)).padStart(2, '0');
  return `RA ${p(ra[0])}h ${p(ra[1])}m ${p(ra[2])}s   DEC ${dec[0] < 0 ? '−' : '+'}${p(dec[0])}° ${p(dec[1])}′`;
}

function spaced(g: CanvasRenderingContext2D, s: string, x: number, y: number, spacing: number, align: 'left' | 'right' | 'center' = 'left') {
  const chars = [...s];
  const w = chars.reduce((a, c) => a + g.measureText(c).width, 0) + spacing * (chars.length - 1);
  let cx = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  const prev = g.textAlign;
  g.textAlign = 'left';
  for (const c of chars) {
    g.fillText(c, cx, y);
    cx += g.measureText(c).width + spacing;
  }
  g.textAlign = prev;
  return w;
}

/** Render the live universe at high resolution and compose it into a poster PNG. */
export async function createPoster(o: PosterOpts): Promise<Blob> {
  if (!cosmos.capture) throw new Error('Canvas not ready');
  const portrait = o.mode === 'name';
  const W = portrait ? 2400 : 3840;
  const H = portrait ? 3200 : 2160;
  const src = await cosmos.capture(portrait ? 2400 : 3840);
  await document.fonts.ready;
  const preset = getPreset(o.presetId);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#03040a';
  g.fillRect(0, 0, W, H);

  const sr = src.width / src.height;
  if (portrait) {
    // atmospheric backdrop: the same frame, cover-fit, blurred and dimmed
    const bh = H, bw = bh * sr;
    g.save();
    g.filter = 'blur(40px) brightness(0.55)';
    g.drawImage(src, (W - bw) / 2, 0, bw, bh);
    g.restore();
    // the universe itself, full width, feathered at the edges
    const iw = W * 1.18, ih = iw / sr;
    const art = document.createElement('canvas');
    art.width = W;
    art.height = Math.round(ih);
    const ag = art.getContext('2d')!;
    ag.drawImage(src, (W - iw) / 2, 0, iw, ih);
    ag.globalCompositeOperation = 'destination-in';
    const fade = ag.createLinearGradient(0, 0, 0, ih);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.16, 'rgba(0,0,0,1)');
    fade.addColorStop(0.84, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ag.fillStyle = fade;
    ag.fillRect(0, 0, W, ih);
    g.drawImage(art, 0, H * 0.4 - ih / 2);
  } else {
    const s = Math.max(W / src.width, H / src.height);
    g.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s);
  }

  // bottom shade for the typography
  const shade = g.createLinearGradient(0, H * 0.55, 0, H);
  shade.addColorStop(0, 'rgba(3,4,10,0)');
  shade.addColorStop(1, 'rgba(3,4,10,0.92)');
  g.fillStyle = shade;
  g.fillRect(0, H * 0.55, W, H * 0.45);

  const M = portrait ? 120 : 130;
  // frame + corner marks
  g.strokeStyle = 'rgba(230,240,255,0.16)';
  g.lineWidth = 2;
  g.strokeRect(M * 0.5, M * 0.5, W - M, H - M);
  g.strokeStyle = preset.accent;
  g.lineWidth = 3;
  const L = 46;
  for (const [x, y, dx, dy] of [[M * 0.5, M * 0.5, 1, 1], [W - M * 0.5, M * 0.5, -1, 1], [M * 0.5, H - M * 0.5, 1, -1], [W - M * 0.5, H - M * 0.5, -1, -1]]) {
    g.beginPath();
    g.moveTo(x + L * dx, y);
    g.lineTo(x, y);
    g.lineTo(x, y + L * dy);
    g.stroke();
  }

  g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(230,240,255,0.85)';
  g.font = `500 30px ${MONO}`;
  spaced(g, 'TYPE UNIVERSE', M, M + 50, 9);
  g.fillStyle = 'rgba(230,240,255,0.5)';
  spaced(g, `${preset.name.toUpperCase()} · SEED ${o.seed}`, W - M, M + 50, 7, 'right');

  const meta = coords(o.text, o.seed);
  const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();

  if (portrait) {
    const name = o.text.toUpperCase();
    let size = 300;
    g.font = `800 ${size}px ${DISPLAY}`;
    const sp = () => size * 0.06;
    const measure = () => [...name].reduce((a, ch) => a + g.measureText(ch).width, 0) + sp() * (name.length - 1);
    while (measure() > W - M * 2.4 && size > 80) {
      size -= 6;
      g.font = `800 ${size}px ${DISPLAY}`;
    }
    const y = H - M * 2.6 - (o.dedication ? 150 : 40);
    g.fillStyle = '#f4f8ff';
    g.shadowColor = preset.accent;
    g.shadowBlur = 60;
    spaced(g, name, W / 2, y, sp(), 'center');
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(230,240,255,0.62)';
    g.font = `500 32px ${MONO}`;
    spaced(g, 'YOUR NAME, YOUR UNIVERSE.', W / 2, y - size - 40, 10, 'center');
    if (o.dedication) {
      g.font = `italic 300 58px ${SANS}`;
      g.fillStyle = 'rgba(244,248,255,0.9)';
      g.textAlign = 'center';
      g.fillText(`Made for ${o.dedication}`, W / 2, y + 120);
      g.textAlign = 'left';
    }
    g.font = `400 26px ${MONO}`;
    g.fillStyle = 'rgba(230,240,255,0.45)';
    spaced(g, meta, M, H - M - 10, 4);
    spaced(g, date, W - M, H - M - 10, 4, 'right');
  } else {
    g.font = `800 120px ${DISPLAY}`;
    let size = 120;
    while (g.measureText(o.text).width > W * 0.62 && size > 48) {
      size -= 4;
      g.font = `800 ${size}px ${DISPLAY}`;
    }
    g.fillStyle = '#f4f8ff';
    g.fillText(o.text, M, H - M - 70);
    g.font = `500 28px ${MONO}`;
    g.fillStyle = 'rgba(230,240,255,0.55)';
    spaced(g, 'WORDS BECOME GALAXIES.', M, H - M - 70 - size - 26, 9);
    g.fillStyle = 'rgba(230,240,255,0.45)';
    g.font = `400 26px ${MONO}`;
    spaced(g, meta, W - M, H - M - 70, 4, 'right');
    spaced(g, date, W - M, H - M - 70 - 46, 4, 'right');
  }

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Export failed'))), 'image/png'));
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const fileSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'universe';
