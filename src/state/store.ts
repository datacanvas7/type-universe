import { create } from 'zustand';
import * as THREE from 'three';
import type { PresetId } from '../lib/presets';
import type { Arrangement } from '../lib/layout';
import type { CelestialConfig } from '../lib/celestial';
import { randomSeed } from '../lib/random';
import { audio } from '../lib/audio';
import { detectTier, prefersReducedMotion, type Tier } from '../lib/quality';

export type Mode = 'universe' | 'name';
export type RenderMode = 'planets' | 'constellation';

interface State {
  mode: Mode;
  draft: string;
  text: string;
  seed: number;
  presetId: PresetId;
  arrangement: Arrangement;
  renderMode: RenderMode;
  deepSpace: boolean;
  density: number;
  gravity: number;
  timeScale: number;
  genId: number;
  genStart: number;
  /** true while the universe is being built keystroke by keystroke (no staged reveal) */
  live: boolean;
  /** name mode: the side panel tucks away once typing pauses, leaving the poster clear */
  panelHidden: boolean;
  hoveredId: string | null;
  focusedId: string | null;
  settingsOpen: boolean;
  aboutOpen: boolean;
  exploring: boolean;
  soundOn: boolean;
  dedication: string;
  tier: Tier;
  reducedMotion: boolean;
  toast: string | null;
  set: (p: Partial<State>) => void;
  generate: (text: string, opts?: { newSeed?: boolean }) => void;
  /** Live typing: every change rebuilds the universe at once — no button, no staged sequence. */
  type: (raw: string) => void;
  reset: () => void;
  showToast: (msg: string) => void;
}

const reduced = typeof window !== 'undefined' && prefersReducedMotion();

export const useStore = create<State>((set, get) => ({
  mode: 'universe',
  draft: '',
  text: '',
  seed: randomSeed(),
  presetId: 'deep',
  arrangement: 'arc',
  renderMode: 'planets',
  deepSpace: false,
  density: 1,
  gravity: 1,
  timeScale: reduced ? 0.35 : 1,
  genId: 0,
  genStart: 0,
  live: false,
  panelHidden: false,
  hoveredId: null,
  focusedId: null,
  settingsOpen: false,
  aboutOpen: false,
  exploring: false,
  soundOn: false,
  dedication: '',
  tier: typeof window !== 'undefined' ? detectTier() : 'high',
  reducedMotion: reduced,
  toast: null,
  set: (p) => set(p),
  generate: (text, opts) => {
    const t = text.replace(/\s+/g, ' ').trim();
    if (!t) return;
    set((s) => ({
      text: t,
      draft: t,
      seed: opts?.newSeed ? randomSeed() : s.seed,
      genId: s.genId + 1,
      genStart: performance.now() / 1000,
      live: false,
      focusedId: null,
      hoveredId: null,
    }));
    syncUrl();
  },
  type: (raw) => {
    const s = get();
    launchStars(s.draft, raw);
    audio.startMusic();
    cosmos.charge = Math.min(1, cosmos.charge + 0.14);
    const t = raw.replace(/\s+/g, ' ').trim();
    // the first character opens a fresh universe; later ones grow it in place
    const fresh = !s.text && !!t;
    set({
      draft: raw,
      text: t,
      live: true,
      ...(fresh ? { seed: randomSeed(), genId: s.genId + 1, genStart: performance.now() / 1000, focusedId: null, hoveredId: null } : {}),
    });
    if (t) syncUrl();
    else history.replaceState(null, '', location.pathname);
  },
  reset: () => {
    set({ text: '', draft: '', focusedId: null, hoveredId: null, exploring: false });
    history.replaceState(null, '', location.pathname);
  },
  showToast: (msg) => {
    set({ toast: msg });
    window.setTimeout(() => get().toast === msg && set({ toast: null }), 2600);
  },
}));

export function shareUrl(): string {
  const s = useStore.getState();
  const q = new URLSearchParams({ t: s.text, s: String(s.seed), p: s.presetId, a: s.arrangement });
  if (s.mode === 'name') q.set('m', 'name');
  if (s.renderMode === 'constellation') q.set('r', 'c');
  if (s.deepSpace) q.set('d', '1');
  if (s.dedication && s.mode === 'name') q.set('for', s.dedication);
  return `${location.origin}${location.pathname}?${q}`;
}

export function syncUrl() {
  const s = useStore.getState();
  if (!s.text) return;
  history.replaceState(null, '', shareUrl().replace(location.origin, ''));
}

/* ---------- mutable per-frame state (kept out of React) ---------- */

export const cosmos = {
  /** universe time, scaled by the time slider */
  time: 0,
  /** pointer in world space on the focal plane */
  pointer: new THREE.Vector3(),
  pointerLocal: new THREE.Vector3(),
  pointerActive: false,
  /** normalised screen pointer (-1..1) for parallax */
  ndc: new THREE.Vector2(),
  /** bodies registry for focus / bursts */
  bodies: new Map<string, { group: THREE.Object3D; config: CelestialConfig }>(),
  galaxy: null as THREE.Object3D | null,
  burst: { origin: new THREE.Vector3(), start: -100, color: new THREE.Color('#ffffff') },
  /** live typing energy 0..1 — stirs dust while typing */
  charge: 0,
  /** current universe half-extent, for camera framing */
  bounds: { halfW: 6, halfH: 4 },
  /** true while the user drags / zooms the camera */
  interacting: false,
  lastPointerMove: 0,
  /** characters typed since the last frame — each one launches a shooting star */
  typed: 0,
  /** set by ExportBridge inside the canvas */
  capture: null as null | ((maxWidth: number) => Promise<HTMLCanvasElement>),
};

/** Call from a text field's change handler: one shooting star per inserted character (bursts are capped). */
export function launchStars(prev: string, next: string) {
  const n = next.length - prev.length;
  if (n > 0) cosmos.typed = Math.min(cosmos.typed + n, 4);
}

export const realTime = () => performance.now() / 1000;

/** Generation timeline helpers (real seconds since generate) */
export const GEN = {
  firstBody: 0.9,
  stagger: (n: number) => Math.min(0.16, 2.0 / Math.max(1, n)),
  bodyDur: 0.8,
};

export function appearAt(index: number, total: number, genStart: number, reducedMotion: boolean): number {
  if (reducedMotion) return Math.min(1, (realTime() - genStart) / 0.4);
  const t = realTime() - genStart - GEN.firstBody - index * GEN.stagger(total);
  return Math.max(0, Math.min(1, t / GEN.bodyDur));
}
