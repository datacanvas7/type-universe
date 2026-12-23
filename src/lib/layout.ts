import { makeCelestial, type CelestialConfig, type GenOptions } from './celestial';
import { hashString, mulberry32, range } from './random';

export type Arrangement = 'arc' | 'orbit' | 'spiral' | 'cascade';
export const ARRANGEMENTS: { id: Arrangement; name: string }[] = [
  { id: 'arc', name: 'Arc' },
  { id: 'orbit', name: 'Orbit' },
  { id: 'spiral', name: 'Spiral' },
  { id: 'cascade', name: 'Cascade' },
];

export type Vec3 = [number, number, number];

export interface LetterNode {
  config: CelestialConfig;
  anchor: Vec3;
}

export interface SystemModel {
  id: string;
  word: string;
  center: Vec3;
  letters: LetterNode[];
  path: Vec3[];
  closed: boolean;
  coreColor: string;
}

export interface Connector {
  from: Vec3;
  to: Vec3;
  ctrl: Vec3;
}

export interface NebulaCloud {
  pos: Vec3;
  scale: number;
  color: string;
  color2: string;
  rot: number;
  seed: number;
}

export interface UniverseModel {
  text: string;
  systems: SystemModel[];
  connectors: Connector[];
  nebulae: NebulaCloud[];
  halfW: number;
  halfH: number;
  letterCount: number;
}

export const MAX_CHARS = 64;

export function cleanText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
}

export function splitWords(text: string): string[] {
  return cleanText(text).split(' ').filter(Boolean);
}

function localLayout(n: number, mode: Arrangement, S: number): { pts: Vec3[]; path: Vec3[]; closed: boolean } {
  const pts: Vec3[] = [];
  const mid = (n - 1) / 2;
  if (mode === 'orbit' && n > 2) {
    const R = Math.max(3.2, (n * S) / (Math.PI * 2) * 1.12);
    for (let i = 0; i < n; i++) {
      const a = Math.PI - (i / n) * Math.PI * 2 - Math.PI / n;
      pts.push([Math.cos(a) * R, Math.sin(a) * R * 0.72, Math.sin(a) * 1.4]);
    }
    const path: Vec3[] = [];
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      path.push([Math.cos(a) * R, Math.sin(a) * R * 0.72, Math.sin(a) * 1.4]);
    }
    return { pts, path, closed: true };
  }
  if (mode === 'spiral' && n > 2) {
    for (let i = 0; i < n; i++) {
      const a = -i * 0.82 + Math.PI * 0.9;
      const r = 1.3 + i * S * 0.36;
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.82, -i * 0.15]);
    }
  } else if (mode === 'cascade') {
    for (let i = 0; i < n; i++) {
      const u = i - mid;
      pts.push([u * S * 0.95, -u * S * 0.32 + Math.sin(i * 1.7) * 0.25, -u * 0.5]);
    }
  } else {
    for (let i = 0; i < n; i++) {
      const x = (i - mid) * S;
      pts.push([x, -0.035 * x * x + Math.sin(i * 1.9) * 0.22, Math.sin(i * 1.3) * 0.6]);
    }
    // re-centre vertically
    const my = pts.reduce((s, p) => s + p[1], 0) / n;
    pts.forEach((p) => (p[1] -= my));
  }
  // open path: extend beyond the first/last bodies
  const path: Vec3[] = [];
  if (n === 1) {
    const p = pts[0];
    path.push([p[0] - S, p[1] + 0.3, p[2]], [p[0], p[1] - 0.1, p[2]], [p[0] + S, p[1] + 0.3, p[2]]);
  } else {
    const a = pts[0], b = pts[1], y = pts[n - 1], z = pts[n - 2];
    path.push([a[0] + (a[0] - b[0]) * 0.7, a[1] + (a[1] - b[1]) * 0.7, a[2]]);
    pts.forEach((p) => path.push([...p]));
    path.push([y[0] + (y[0] - z[0]) * 0.7, y[1] + (y[1] - z[1]) * 0.7, y[2]]);
  }
  return { pts, path, closed: false };
}

export function buildUniverse(raw: string, arrangement: Arrangement, opts: Omit<GenOptions, 'totalLetters'>): UniverseModel {
  const words = splitWords(raw);
  const total = words.reduce((s, w) => s + [...w].length, 0);
  const gen: GenOptions = { ...opts, totalLetters: total };
  const S = opts.deepSpace ? 1.85 : total > 24 ? 2.3 : 2.55;
  // per-element streams keyed by position, so growing the text while typing doesn't reshuffle what's already there
  const rng = (k: string) => mulberry32(hashString(`${opts.seed}|layout|${k}`));

  // 1. lay out each word locally
  let gi = 0;
  const locals = words.map((w, wi) => {
    const chars = [...w];
    const { pts, path, closed } = localLayout(chars.length, arrangement, S);
    const wordSeed = hashString(`${wi}|${opts.seed}`);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs) - 1.6, maxX = Math.max(...xs) + 1.6;
    const minY = Math.min(...ys) - 1.6, maxY = Math.max(...ys) + 1.6;
    const letters = chars.map((ch, ci) => ({
      config: makeCelestial(ch, `w${wi}c${ci}`, gi++, wordSeed, gen),
      anchor: pts[ci],
    }));
    return { w, wi, letters, path, closed, minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
  });

  // 2. pack words into lines (like a galaxy's arms of text)
  const maxLine = Math.max(22, Math.sqrt(total) * 7.5) * (opts.deepSpace ? 1.3 : 1);
  const lines: (typeof locals)[] = [[]];
  let lw = 0;
  for (const l of locals) {
    if (lw > 0 && lw + l.width > maxLine) {
      lines.push([]);
      lw = 0;
    }
    lines[lines.length - 1].push(l);
    lw += l.width + 3;
  }

  const systems: SystemModel[] = [];
  const lineHeights = lines.map((ln) => Math.max(...ln.map((l) => l.height)));
  const gap = opts.deepSpace ? 4.5 : 2.6;
  const totalH = lineHeights.reduce((s, h) => s + h, 0) + gap * (lines.length - 1);
  let yCursor = totalH / 2;
  lines.forEach((ln, k) => {
    const width = ln.reduce((s, l) => s + l.width, 0) + 3 * (ln.length - 1);
    let x = -width / 2;
    const lh = lineHeights[k];
    const cy = yCursor - lh / 2;
    ln.forEach((l, j) => {
      const cx = x - l.minX;
      const offY = cy - (l.minY + l.maxY) / 2;
      const z = lines.length > 1 || ln.length > 1 ? Math.sin(k * 1.7 + j * 2.3) * 2.2 : 0;
      const tilt = lines.length > 1 ? range(rng(`tilt${k}.${j}`), -0.06, 0.06) : 0;
      const tf = (p: number[]): Vec3 => {
        const px = p[0], py = p[1];
        return [cx + px * Math.cos(tilt) - py * Math.sin(tilt), offY + px * Math.sin(tilt) + py * Math.cos(tilt), p[2] + z];
      };
      systems.push({
        id: `s${l.wi}`,
        word: l.w,
        center: tf([(l.minX + l.maxX) / 2, (l.minY + l.maxY) / 2, -2.5]),
        letters: l.letters.map((n) => ({ config: n.config, anchor: tf(n.anchor) })),
        path: l.path.map(tf),
        closed: l.closed,
        coreColor: opts.preset.palettes[l.wi % opts.preset.palettes.length][2],
      });
      x += l.width + 3;
    });
    yCursor -= lh + gap;
  });

  // 3. connectors between consecutive systems
  const connectors: Connector[] = [];
  for (let i = 1; i < systems.length; i++) {
    const a = systems[i - 1].center, b = systems[i].center;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const bend = range(rng(`bend${i}`), 0.18, 0.35) * (i % 2 ? 1 : -1);
    connectors.push({ from: a, to: b, ctrl: [mx - (dy / len) * len * bend, my + (dx / len) * len * bend, Math.max(a[2], b[2]) + 1.5] });
  }

  // 4. nebulae — behind each system and between word groups
  const nebulae: NebulaCloud[] = [];
  const pals = opts.preset.palettes;
  systems.forEach((s, i) => {
    const rnd = rng(`neb${i}`);
    const w = Math.max(...s.letters.map((l) => Math.abs(l.anchor[0] - s.center[0]))) * 2 + 4;
    nebulae.push({
      pos: [s.center[0] + range(rnd, -1, 1), s.center[1] + range(rnd, -0.8, 0.8), s.center[2] - 3.5],
      scale: Math.max(9, w * 1.25),
      color: pals[i % pals.length][1],
      color2: pals[(i + 2) % pals.length][1],
      rot: rnd() * Math.PI,
      seed: rnd() * 50,
    });
  });
  connectors.forEach((c, i) => {
    const rnd = rng(`link${i}`);
    nebulae.push({
      pos: [c.ctrl[0] * 0.6 + (c.from[0] + c.to[0]) * 0.2, c.ctrl[1] * 0.6 + (c.from[1] + c.to[1]) * 0.2, -6],
      scale: range(rnd, 8, 13),
      color: pals[(i + 1) % pals.length][1],
      color2: pals[(i + 3) % pals.length][0],
      rot: rnd() * Math.PI,
      seed: rnd() * 50,
    });
  });

  let halfW = 4, halfH = 3;
  for (const s of systems)
    for (const l of s.letters) {
      halfW = Math.max(halfW, Math.abs(l.anchor[0]) + 2.2);
      halfH = Math.max(halfH, Math.abs(l.anchor[1]) + 2.4);
    }

  return { text: cleanText(raw), systems, connectors, nebulae, halfW, halfH, letterCount: total };
}
