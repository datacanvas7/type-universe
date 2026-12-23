import { motion } from 'framer-motion';
import { cosmos, realTime, useStore } from '../../state/store';
import { audio } from '../../lib/audio';
import { Icon } from './icons';

const SURFACE: Record<string, string> = { gas: 'Banded gas', rock: 'Rock & dust', ice: 'Crystalline ice', lava: 'Plasma / magma', storm: 'Storm vortex' };

/** Focused body: the letter revealed, with its physical properties. */
export function PlanetInfo() {
  const focusedId = useStore((s) => s.focusedId);
  const set = useStore((s) => s.set);
  const b = focusedId ? cosmos.bodies.get(focusedId) : undefined;
  if (!b) return null;
  const c = b.config;

  const ids = [...cosmos.bodies.values()].sort((x, y) => x.config.index - y.config.index).map((v) => v.config.id);
  const step = (d: number) => {
    const i = ids.indexOf(c.id);
    const next = cosmos.bodies.get(ids[(i + d + ids.length) % ids.length]);
    if (!next) return;
    next.group.getWorldPosition(cosmos.burst.origin);
    cosmos.burst.start = realTime();
    cosmos.burst.color.set(next.config.glowColor);
    audio.burst();
    set({ focusedId: next.config.id });
  };

  const rows: [string, string][] = [
    ['Class', c.typeName],
    ['Surface', SURFACE[c.surface]],
    ['Radius', `${(c.radius * 6371 * 1.8).toFixed(0)} km`],
    ['Day length', `${(24 / Math.abs(c.rotationSpeed) / 6).toFixed(1)} h${c.rotationSpeed < 0 ? ' · retrograde' : ''}`],
    ['Moons', String(c.moons.length || 'None')],
    ['Rings', c.ring ? `${(c.ring.outer - c.ring.inner).toFixed(2)} r wide` : 'None'],
    ['Atmosphere', `${Math.round(c.atmosphere * 100)}%`],
    ['Glow', `${Math.round(c.glow * 100)}%`],
    ['Particles', String(c.particles)],
    ['Orbit', `${(c.orbitRadius * 100).toFixed(0)} Mm · ${(1 / c.orbitSpeed).toFixed(1)} cycles`],
  ];

  return (
    <motion.aside
      key={c.id}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.45 }}
      className="fixed z-30 left-3 sm:left-8 top-24 w-[min(300px,calc(100vw-24px))] glass p-5 max-sm:top-auto max-sm:bottom-3"
      aria-live="polite"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="label text-ice/40">{c.catalog}</div>
          <div className="flex items-end gap-3 mt-2">
            <span
              className="font-display font-extrabold text-[64px] leading-[0.8]"
              style={{ color: c.glyphColor, textShadow: `0 0 28px ${c.glowColor}` }}
            >
              {c.char}
            </span>
            <span className="text-sm text-ice/70 pb-1">{c.typeName}</span>
          </div>
        </div>
        <button className="w-7 h-7 grid place-items-center text-ice/60 hover:text-white -mr-1" onClick={() => set({ focusedId: null })} aria-label="Leave this world">
          <span className="w-4 h-4"><Icon.close /></span>
        </button>
      </div>
      <div className="flex gap-1.5 my-4">
        {[c.colorA, c.colorB, c.colorC, c.glyphColor].map((h, i) => (
          <span key={i} className="h-1.5 flex-1" style={{ background: h }} />
        ))}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px] max-sm:hidden">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="label text-ice/40 leading-[18px]">{k}</dt>
            <dd className="text-ice/85 text-right tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-between mt-4 -mx-2">
        <button className="action" onClick={() => step(-1)}><Icon.prev /> Prev</button>
        <button className="action" onClick={() => step(1)}>Next <Icon.next /></button>
      </div>
    </motion.aside>
  );
}
