import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { MAX_CHARS, splitWords } from '../../lib/layout';
import { getPreset } from '../../lib/presets';
import { Icon } from './icons';
import { downloadArtwork, regenerate, shareUniverse } from './actions';

/** After generation: the phrase, and what you can do with your universe. */
export function UniverseControls() {
  const s = useStore();
  const input = useRef<HTMLInputElement>(null);
  const focusEnd = () => {
    const el = input.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  };
  // arriving from the home field mid-word: keep the caret, so typing just carries on
  useEffect(() => {
    if (useStore.getState().live) focusEnd();
  }, []);
  const words = splitWords(s.text).length;
  const letters = [...s.text.replace(/\s/g, '')].length;

  const actions: { label: string; icon: () => React.JSX.Element; on: () => void }[] = [
    { label: 'Regenerate', icon: Icon.regen, on: regenerate },
    { label: 'Edit', icon: Icon.edit, on: focusEnd },
    { label: 'Download', icon: Icon.download, on: downloadArtwork },
    { label: 'Share', icon: Icon.share, on: shareUniverse },
    { label: 'Explore', icon: Icon.explore, on: () => s.set({ exploring: true, focusedId: null, settingsOpen: false }) },
    { label: 'Reset', icon: Icon.reset, on: s.reset },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.9, delay: 0.4 }}
      className="fixed bottom-0 inset-x-0 z-20 scrim-bottom pt-16 pb-5 sm:pb-7 px-5 sm:px-8 pointer-events-none"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="pointer-events-auto min-w-0">
          <div className="label text-ice/40 mb-2 flex gap-3">
            <span>{getPreset(s.presetId).name}</span>
            <span className="text-ice/20">/</span>
            <span>{words} {words === 1 ? 'system' : 'systems'} · {letters} worlds</span>
            <span className="text-ice/20 hidden sm:inline">/</span>
            <span className="hidden sm:inline">Seed {s.seed}</span>
          </div>
          <input
            ref={input}
            value={s.draft}
            maxLength={MAX_CHARS}
            onChange={(e) => s.type(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
            className="cosmic-input block bg-transparent border-b border-transparent hover:border-ice/15 focus:border-cyan/60 outline-none font-display font-extrabold text-white text-2xl sm:text-4xl leading-tight py-1 w-[min(90vw,760px)] lg:w-[52vw] transition-colors"
            aria-label="Your phrase — keep typing to grow the universe"
            title="Type to change your universe"
            autoComplete="off"
            spellCheck={false}
          />
          <p className="label text-ice/35 mt-3 hidden sm:block">Drag to orbit · Scroll to zoom · Click a world to visit it</p>
        </div>
        <div className="pointer-events-auto glass flex flex-wrap items-center -mx-1 lg:mx-0 self-start lg:self-auto">
          {actions.map((a) => (
            <button key={a.label} className="action" onClick={a.on}>
              <a.icon />
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
