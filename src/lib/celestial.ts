import { hashString, mulberry32, pick, range, type Rng } from './random';
import type { CosmicPreset } from './presets';

export type Archetype = 'planet' | 'ringed' | 'crystal' | 'spiral' | 'twin' | 'beam' | 'star' | 'moons';
export type Surface = 'gas' | 'rock' | 'ice' | 'lava' | 'storm';
export const SURFACE_CODE: Record<Surface, number> = { gas: 0, rock: 1, ice: 2, lava: 3, storm: 4 };

export interface Moon {
  radius: number;
  distance: number;
  speed: number;
  phase: number;
  tilt: number;
  color: string;
}

export interface Ring {
  inner: number;
  outer: number;
  tiltX: number;
  tiltZ: number;
  colorA: string;
  colorB: string;
  opacity: number;
  seed: number;
}

export interface CelestialConfig {
  id: string;
  index: number; // global index in universe (for stagger)
  char: string;
  archetype: Archetype;
  typeName: string;
  catalog: string;
  seed: number;
  radius: number;
  colorA: string;
  colorB: string;
  colorC: string;
  glyphColor: string;
  glowColor: string;
  surface: Surface;
  glow: number;
  rotationSpeed: number;
  axialTilt: number;
  moons: Moon[];
  particles: number;
  atmosphere: number;
  ring: Ring | null;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  noiseScale: number;
  bands: number;
}

const ARCH_NAMES: Record<Archetype, string> = {
  planet: 'Terrestrial World',
  ringed: 'Ringed Giant',
  crystal: 'Crystalline World',
  spiral: 'Spiral Nebula',
  twin: 'Binary Pair',
  beam: 'Pulsar Beam',
  star: 'Young Star',
  moons: 'Moon-bound World',
};

/** Character → celestial archetype. Some characters are fixed, others lean. */
const RULES: [string, Archetype, number][] = [
  ['OQ0', 'ringed', 1],
  ['CDU', 'ringed', 0.55],
  ['A4', 'crystal', 1],
  ['KZN7', 'crystal', 0.55],
  ['S@&%', 'spiral', 1],
  ['G2569', 'spiral', 0.5],
  ['X', 'twin', 1],
  ['WMYH', 'twin', 0.45],
  ['I1!|', 'beam', 1],
  ['LTJ', 'beam', 0.4],
  ['B8', 'moons', 1],
  ['PR3', 'moons', 0.45],
  ['V*#', 'star', 0.7],
  ['EF', 'star', 0.35],
];

export function archetypeFor(char: string, r: Rng): Archetype {
  const c = char.toUpperCase();
  for (const [set, arch, p] of RULES) {
    if (set.includes(c) && r() < p) return arch;
  }
  const roll = r();
  if (roll < 0.12) return 'ringed';
  if (roll < 0.2) return 'moons';
  return 'planet';
}

export interface GenOptions {
  seed: number;
  preset: CosmicPreset;
  density: number; // 0.5..1.5
  deepSpace: boolean;
  totalLetters: number;
}

export function makeCelestial(char: string, id: string, index: number, wordSeed: number, opts: GenOptions): CelestialConfig {
  const seed = hashString(`${char}|${opts.seed}|${wordSeed}|${index}`);
  const r = mulberry32(seed);
  const archetype = archetypeFor(char, r);
  const pal = pick(r, opts.preset.palettes);
  const glyphColor = pick(r, opts.preset.glyphs);

  const big = opts.totalLetters > 24 ? 0.85 : 1;
  let radius = range(r, 0.62, 0.95) * big * (opts.deepSpace ? 0.62 : 1);
  let surface: Surface = pick(r, ['gas', 'gas', 'rock', 'ice', 'storm'] as const);
  let glow = range(r, 0.55, 1.1);
  let atmosphere = range(r, 0.35, 1);
  let moonCount = r() < 0.35 ? 1 : 0;
  let ring: Ring | null = null;

  switch (archetype) {
    case 'ringed':
      surface = 'gas';
      radius *= 0.9;
      ring = {
        inner: range(r, 1.35, 1.55),
        outer: range(r, 2.0, 2.6),
        tiltX: range(r, 1.05, 1.35),
        tiltZ: range(r, -0.45, 0.45),
        colorA: pal[2],
        colorB: pal[1],
        opacity: range(r, 0.55, 0.85),
        seed: r() * 100,
      };
      break;
    case 'crystal':
      surface = 'ice';
      glow = range(r, 0.8, 1.2);
      break;
    case 'spiral':
      surface = 'storm';
      radius *= 0.72;
      glow = 1.2;
      break;
    case 'twin':
      surface = pick(r, ['rock', 'gas', 'ice'] as const);
      break;
    case 'beam':
      surface = 'lava';
      radius *= 0.62;
      glow = 1.4;
      break;
    case 'star':
      surface = 'lava';
      glow = 1.5;
      atmosphere = 1;
      break;
    case 'moons':
      surface = pick(r, ['rock', 'gas'] as const);
      moonCount = r() < 0.5 ? 2 : 3;
      break;
    default:
      if (r() < 0.25) surface = 'lava';
  }

  moonCount = Math.round(moonCount * Math.min(1.4, opts.density));
  const moons: Moon[] = [];
  for (let i = 0; i < moonCount; i++) {
    moons.push({
      radius: range(r, 0.09, 0.18),
      distance: range(r, 1.6, 2.4) + i * 0.45,
      speed: range(r, 0.35, 0.8) * (r() < 0.5 ? 1 : -1),
      phase: r() * Math.PI * 2,
      tilt: range(r, -0.6, 0.6),
      color: pick(r, ['#9aa6b8', '#c8b49a', '#b6c4d8', pal[2]]),
    });
  }

  const letterSeed = (seed % 9000) + 1000;
  return {
    id,
    index,
    char,
    archetype,
    typeName: ARCH_NAMES[archetype],
    catalog: `TU-${char.toUpperCase()}${letterSeed}`,
    seed,
    radius,
    colorA: pal[0],
    colorB: pal[1],
    colorC: pal[2],
    glyphColor,
    glowColor: pal[1],
    surface,
    glow,
    rotationSpeed: range(r, 0.08, 0.3) * (r() < 0.2 ? -1 : 1),
    axialTilt: range(r, -0.45, 0.45),
    moons,
    particles: Math.round(range(r, 120, 260) * opts.density),
    atmosphere,
    ring,
    orbitRadius: range(r, 0.12, 0.32),
    orbitSpeed: range(r, 0.2, 0.45),
    orbitPhase: r() * Math.PI * 2,
    noiseScale: range(r, 1.2, 2.6),
    bands: range(r, 5, 14),
  };
}
