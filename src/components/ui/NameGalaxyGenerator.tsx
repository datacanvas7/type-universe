import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cosmos, launchStars, realTime, useStore } from '../../state/store';
import { ARRANGEMENTS } from '../../lib/layout';
import { PRESETS, getPreset } from '../../lib/presets';
import { syncUrl } from '../../state/store';
import { Icon } from './icons';
import { downloadArtwork, regenerate, shareUniverse } from './actions';

const MAX_NAME = 24;
/** pause after the last keystroke before the panel tucks away */
const IDLE_MS = 1600;

/** "YOUR NAME, YOUR UNIVERSE." — name + dedication, tuned and exported as a poster. */
export function NameGalaxyGenerator() {
  const s = useStore();
  const created = !!s.text;
  const hidden = s.panelHidden && created;
  const hovering = useRef(false);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  // every keystroke shows the panel; a pause in typing hides it again
  const typed = () => {
    clearTimeout(idle.current);
    if (useStore.getState().panelHidden) s.set({ panelHidden: false });
    idle.current = setTimeout(() => {
      if (!hovering.current && useStore.getState().text) s.set({ panelHidden: true });
    }, IDLE_MS);
  };
  useEffect(() => () => (clearTimeout(idle.current), useStore.getState().set({ panelHidden: false })), []);

  const explorePlanets = () => {
    const first = [...cosmos.bodies.values()].sort((a, b) => a.config.index - b.config.index)[0];
    if (!first) return;
    first.group.getWorldPosition(cosmos.burst.origin);
    cosmos.burst.start = realTime();
    cosmos.burst.color.set(first.config.glowColor);
    s.set({ focusedId: first.config.id });
  };

  const away = !!s.focusedId || hidden;
  return (
    <>
    <AnimatePresence>
      {hidden && !s.focusedId && (
        <motion.button
          key="reopen"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          onClick={() => s.set({ panelHidden: false })}
          className="chip fixed z-20 left-3 sm:left-8 top-24 sm:top-28 inline-flex items-center gap-2"
          aria-label="Show name settings"
        >
          <span className="w-3.5 h-3.5"><Icon.edit /></span> Customize
        </motion.button>
      )}
    </AnimatePresence>
    <motion.aside
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: away ? 0 : 1, x: away ? -24 : 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.6 }}
      style={{ pointerEvents: away ? 'none' : 'auto' }}
      onPointerEnter={() => (hovering.current = true)}
      onPointerLeave={() => (hovering.current = false)}
      className="fixed z-20 left-3 sm:left-8 top-24 sm:top-28 w-[min(340px,calc(100vw-24px))] glass p-5 sm:p-6 max-h-[calc(100vh-7rem)] overflow-y-auto max-sm:top-auto max-sm:bottom-3 max-sm:max-h-[48vh]"
      aria-label="Name universe"
    >
      <div className="label text-gold/90">Your name, your universe.</div>
      <h2 className="font-display font-extrabold text-2xl text-white mt-2 leading-tight">Every letter of you, a world.</h2>

      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="label text-ice/45">Name</span>
          <input
            value={s.draft}
            maxLength={MAX_NAME}
            onChange={(e) => (s.type(e.target.value), typed())}
            placeholder="Your name"
            className="cosmic-input block w-full bg-transparent border-b border-ice/20 focus:border-gold/70 outline-none font-display font-bold text-xl text-white py-2 mt-1"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="block">
          <span className="label text-ice/45">Dedication · optional</span>
          <input
            value={s.dedication}
            maxLength={40}
            onChange={(e) => {
              launchStars(s.dedication, e.target.value);
              s.set({ dedication: e.target.value });
              if (s.text) syncUrl();
              typed();
            }}
            placeholder="Made for someone special."
            className="cosmic-input block w-full bg-transparent border-b border-ice/20 focus:border-gold/70 outline-none text-[15px] font-light italic text-white py-2 mt-1"
          />
        </label>
      </div>

      {created && (
        <div className="mt-6 space-y-5">
          <div className="hairline" />
          <div>
            <div className="label text-ice/45 mb-2.5">Palette · {getPreset(s.presetId).name}</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => s.set({ presetId: p.id })}
                  aria-label={p.name}
                  title={p.name}
                  aria-pressed={s.presetId === p.id}
                  className="w-7 h-7 rounded-full border border-ice/15 aria-pressed:ring-1 aria-pressed:ring-white aria-pressed:ring-offset-2 aria-pressed:ring-offset-[#070a16] transition"
                  style={{ background: `radial-gradient(circle at 35% 30%, ${p.palettes[0][2]}, ${p.palettes[0][1]} 50%, ${p.palettes[1][0]})` }}
                />
              ))}
            </div>
          </div>
          <label className="block">
            <div className="flex justify-between label text-ice/45 mb-2.5">
              <span>Density</span>
              <span className="text-ice/80">{Math.round(s.density * 100)}%</span>
            </div>
            <input type="range" className="w-full" min={0.5} max={1.5} step={0.05} value={s.density} onChange={(e) => s.set({ density: +e.target.value })} />
          </label>
          <div>
            <div className="label text-ice/45 mb-2.5">Arrangement</div>
            <div className="flex flex-wrap gap-2">
              {ARRANGEMENTS.map((a) => (
                <button key={a.id} className="chip" aria-pressed={s.arrangement === a.id} onClick={() => s.set({ arrangement: a.id })}>
                  {a.name}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 -mx-2">
            <button className="action" onClick={regenerate}><Icon.regen /> Regenerate</button>
            <button className="action" onClick={explorePlanets}><Icon.explore /> Explore planets</button>
            <button className="action" onClick={shareUniverse}><Icon.share /> Share</button>
            <button className="action" onClick={s.reset}><Icon.reset /> Reset</button>
          </div>
          <button className="generate-btn w-full inline-flex items-center justify-center gap-2" onClick={downloadArtwork}>
            <span className="w-3.5 h-3.5"><Icon.download /></span> Download poster
          </button>
        </div>
      )}
    </motion.aside>
    </>
  );
}

/** On-screen preview of the poster typography, so the name reads as part of the artwork. */
export function PosterFrame() {
  const text = useStore((s) => s.text);
  const dedication = useStore((s) => s.dedication);
  const focused = useStore((s) => !!s.focusedId);
  const exploring = useStore((s) => s.exploring);
  const accent = useStore((s) => getPreset(s.presetId).accent);
  const panelHidden = useStore((s) => s.panelHidden);
  if (!text) return null;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: focused || exploring ? 0 : 1 }}
      transition={{ duration: 1.2, delay: focused ? 0 : 1.6 }}
      className={`fixed inset-0 z-10 pointer-events-none flex flex-col items-center justify-end pb-[7vh] transition-[padding] duration-700 ${panelHidden ? '' : 'max-sm:pb-[52vh] sm:pl-[380px]'}`}
    >
      <div
        className={`font-display font-extrabold text-white text-center leading-none tracking-[0.06em] text-[clamp(2.4rem,7vw,7rem)] max-w-[92vw] break-words ${panelHidden ? '' : 'sm:max-w-[calc(100vw-420px)]'}`}
        style={{ textShadow: `0 0 40px ${accent}66` }}
      >
        {text.toUpperCase()}
      </div>
      {dedication.trim() && <div className="mt-4 text-lg sm:text-xl font-light italic text-ice/85">Made for {dedication.trim()}</div>}
    </motion.div>
  );
}
