import { motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { PRESETS } from '../../lib/presets';
import { ARRANGEMENTS } from '../../lib/layout';
import { randomSeed } from '../../lib/random';
import type { Tier } from '../../lib/quality';
import { Icon } from './icons';

function Slider({ label, value, min, max, step, onChange, fmt }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt: (v: number) => string }) {
  return (
    <label className="block">
      <div className="flex justify-between label text-ice/55 mb-2.5">
        <span>{label}</span>
        <span className="text-ice/80 tabular-nums">{fmt(value)}</span>
      </div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

/** Cosmic presets plus the extra modes: gravity, time, constellation, deep space. */
export function CosmicPresets() {
  const presetId = useStore((s) => s.presetId);
  const set = useStore((s) => s.set);
  return (
    <div className="grid grid-cols-2 gap-2">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          onClick={() => set({ presetId: p.id })}
          aria-pressed={presetId === p.id}
          className="group text-left p-2.5 border transition-colors border-ice/10 hover:border-ice/30 aria-pressed:border-cyan/70 aria-pressed:bg-cyan/5"
        >
          <div className="flex gap-1 mb-2">
            {p.palettes.slice(0, 4).map((c, i) => (
              <span key={i} className="w-3.5 h-3.5 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, ${c[2]}, ${c[1]} 55%, ${c[0]})` }} />
            ))}
          </div>
          <div className="text-[12px] text-white font-medium">{p.name}</div>
          <div className="text-[10.5px] text-ice/40 leading-snug mt-0.5">{p.mood}</div>
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel() {
  const s = useStore();
  const regen = (p: Partial<typeof s>) => s.set(p);
  return (
    <motion.aside
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className="fixed z-40 right-3 sm:right-5 top-20 bottom-3 sm:bottom-5 w-[min(340px,calc(100vw-24px))] glass overflow-y-auto overscroll-contain"
      aria-label="Universe settings"
    >
      <div className="sticky top-0 flex items-center justify-between px-5 py-4 bg-[#070a16]/80 backdrop-blur border-b border-ice/10">
        <span className="label text-white">Universe settings</span>
        <button className="w-7 h-7 grid place-items-center text-ice/60 hover:text-white" onClick={() => s.set({ settingsOpen: false })} aria-label="Close settings">
          <span className="w-4 h-4"><Icon.close /></span>
        </button>
      </div>
      <div className="p-5 space-y-7">
        <section>
          <h3 className="label text-ice/40 mb-3">Cosmic preset</h3>
          <CosmicPresets />
        </section>

        <section className="space-y-5">
          <h3 className="label text-ice/40">Physics</h3>
          <Slider label="Gravity" value={s.gravity} min={0} max={2.5} step={0.05} onChange={(v) => s.set({ gravity: v })} fmt={(v) => (v === 0 ? 'Off' : `${v.toFixed(2)} g`)} />
          <Slider label="Time" value={s.timeScale} min={0} max={3} step={0.05} onChange={(v) => s.set({ timeScale: v })} fmt={(v) => (v === 0 ? 'Frozen' : `${v.toFixed(2)}×`)} />
        </section>

        <section>
          <h3 className="label text-ice/40 mb-3">View</h3>
          <div className="flex flex-wrap gap-2">
            <button className="chip" aria-pressed={s.renderMode === 'planets'} onClick={() => s.set({ renderMode: 'planets' })}>Planets</button>
            <button className="chip" aria-pressed={s.renderMode === 'constellation'} onClick={() => s.set({ renderMode: 'constellation' })}>Constellation</button>
            <button className="chip" aria-pressed={s.deepSpace} onClick={() => regen({ deepSpace: !s.deepSpace })}>Deep space</button>
          </div>
        </section>

        <section className="space-y-5">
          <h3 className="label text-ice/40">Composition</h3>
          <Slider label="Density" value={s.density} min={0.5} max={1.5} step={0.05} onChange={(v) => s.set({ density: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
          <div className="flex flex-wrap gap-2">
            {ARRANGEMENTS.map((a) => (
              <button key={a.id} className="chip" aria-pressed={s.arrangement === a.id} onClick={() => s.set({ arrangement: a.id })}>
                {a.name}
              </button>
            ))}
          </div>
          <button className="chip w-full inline-flex items-center justify-center gap-2" onClick={() => s.set({ seed: randomSeed() })}>
            <span className="w-3.5 h-3.5"><Icon.shuffle /></span> Randomize seed
          </button>
        </section>

        <section>
          <h3 className="label text-ice/40 mb-3">Quality</h3>
          <div className="flex gap-2">
            {(['low', 'medium', 'high'] as Tier[]).map((t) => (
              <button key={t} className="chip" aria-pressed={s.tier === t} onClick={() => s.set({ tier: t })}>{t}</button>
            ))}
          </div>
          {s.reducedMotion && <p className="text-[11px] text-ice/40 mt-3">Reduced motion is on: animation is calmer and the camera doesn’t fly.</p>}
        </section>
      </div>
    </motion.aside>
  );
}
