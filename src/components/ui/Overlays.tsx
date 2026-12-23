import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { buildUniverse } from '../../lib/layout';
import { getPreset } from '../../lib/presets';
import { Icon } from './icons';

export function AboutPanel() {
  const open = useStore((s) => s.aboutOpen);
  const set = useStore((s) => s.set);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center bg-[#03040a]/70 backdrop-blur-sm p-4"
          onClick={() => set({ aboutOpen: false })}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="About Type Universe"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="glass max-w-[560px] w-full p-7 sm:p-9 relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="absolute right-4 top-4 w-8 h-8 grid place-items-center text-ice/60 hover:text-white" onClick={() => set({ aboutOpen: false })} aria-label="Close">
              <span className="w-4 h-4"><Icon.close /></span>
            </button>
            <div className="label text-cyan/80">About</div>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white mt-3 leading-tight">What if words were universes?</h2>
            <p className="text-ice/70 font-light mt-5 leading-relaxed">
              Type Universe turns text into a living cosmos. Every character seeds a celestial body — lit,
              orbiting, with its own surface, atmosphere, moons and dust — while your words stay as clean type. Each keystroke sends a
              shooting star across the sky. Words become connected star systems; sentences become galaxies bound by
              orbital paths and nebulae.
            </p>
            <p className="text-ice/70 font-light mt-4 leading-relaxed">
              Nothing is random in the cheap sense: the same words and seed always grow the same universe, so a shared link reproduces
              yours exactly. Some letters have a nature — <span className="text-white">O</span> is ringed, <span className="text-white">A</span> is
              crystalline, <span className="text-white">S</span> spirals, <span className="text-white">X</span> is a binary pair, <span className="text-white">I</span> fires
              pulsar beams, <span className="text-white">B</span> holds two moons.
            </p>
            <div className="hairline my-6" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {[
                ['Move', 'Your cursor bends gravity'],
                ['Drag', 'Orbit the universe'],
                ['Scroll / pinch', 'Zoom'],
                ['Click / tap', 'Visit a world'],
                ['Esc', 'Step back'],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="label text-ice/45 leading-5">{k}</dt>
                  <dd className="text-ice/80">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="label text-ice/35 mt-7 leading-relaxed normal-case tracking-[0.08em]">
              Inspired by the idea behind Type Garden by Akshat Agarwal — letters that grow into something living. Built with React, Three.js and GLSL. Sound is
              synthesised live and off by default.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toast() {
  const toast = useStore((s) => s.toast);
  return (
    <div className="fixed z-[60] top-24 inset-x-0 flex justify-center pointer-events-none" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass label text-white px-4 py-3">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Explore mode: UI steps aside; a quiet way back. */
export function ExploreHint() {
  const exploring = useStore((s) => s.exploring);
  const set = useStore((s) => s.set);
  useEffect(() => {
    if (!exploring) return;
    const back = () => set({ exploring: false });
    const t = setTimeout(() => window.addEventListener('keydown', back, { once: true }), 300);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', back);
    };
  }, [exploring, set]);
  return (
    <AnimatePresence>
      {exploring && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.6 }}
          className="fixed z-30 bottom-6 left-1/2 -translate-x-1/2 btn-quiet glass px-4 py-3"
          onClick={() => set({ exploring: false })}
        >
          Exploring · press any key to return
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** No WebGL: a still, CSS-only universe of glowing orbs (no letters on the bodies). */
export function Fallback() {
  const s = useStore();
  const text = s.text || 'TYPE UNIVERSE';
  const model = useMemo(() => buildUniverse(text, 'arc', { seed: s.seed, preset: getPreset(s.presetId), density: 1, deepSpace: false }), [text, s.seed, s.presetId]);
  const letters = model.systems.flatMap((sy) => sy.letters);
  return (
    <div className="fixed inset-0 overflow-hidden">
      <div className="fallback-stars" />
      <div className="absolute inset-0 grid place-items-center">
        <div className="relative" style={{ width: '90vw', height: '60vh' }}>
          {letters.map((l) => {
            const x = 50 + (l.anchor[0] / model.halfW) * 45;
            const y = 50 - (l.anchor[1] / model.halfH) * 40;
            const size = `clamp(36px, ${l.config.radius * 9}vw, 120px)`;
            return (
              <div
                key={l.config.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  width: size,
                  height: size,
                  background: `radial-gradient(circle at 32% 28%, ${l.config.colorC}, ${l.config.colorB} 45%, ${l.config.colorA} 80%)`,
                  boxShadow: `0 0 40px ${l.config.glowColor}88, inset -8px -10px 24px #0008`,
                }}
              />
            );
          })}
        </div>
      </div>
      <p className="absolute bottom-6 inset-x-0 text-center label text-ice/45 px-6">WebGL is unavailable here, so this is a still image of your universe.</p>
    </div>
  );
}
