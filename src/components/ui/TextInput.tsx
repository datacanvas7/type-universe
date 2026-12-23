import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { MAX_CHARS } from '../../lib/layout';

const IDEAS = ['Hello, universe', 'Stardust', 'Ad astra', 'Love is gravity', 'OXBIAS'];

/** Home screen: the invitation to type a universe into existence. */
export function TextInput() {
  const draft = useStore((s) => s.draft);
  const set = useStore((s) => s.set);
  const type = useStore((s) => s.type);
  const generate = useStore((s) => s.generate);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // first visit waits for the intro; coming back (text erased) keeps typing without a pause
    const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), useStore.getState().genId ? 0 : 1200);
    return () => clearTimeout(t);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: 20, transition: { duration: 0.5 } }}
      transition={{ duration: 1.2 }}
      className="fixed inset-0 z-20 flex flex-col items-center justify-center px-6 pointer-events-none"
    >
      <motion.p
        initial={{ opacity: 0, letterSpacing: '0.6em' }}
        animate={{ opacity: 1, letterSpacing: '0.32em' }}
        transition={{ duration: 2, delay: 0.3 }}
        className="label text-cyan/80 mb-5"
      >
        What if words were universes?
      </motion.p>
      <motion.h1
        initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 1.6, delay: 0.5 }}
        className="font-display font-extrabold text-center text-white leading-[0.95] tracking-[-0.01em] text-[clamp(2.4rem,7vw,5.6rem)]"
      >
        Type. Watch it
        <br />
        <span className="bg-gradient-to-r from-[#9fd4ff] via-[#eaf4ff] to-[#d9c8ff] bg-clip-text text-transparent">become a galaxy.</span>
      </motion.h1>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 1 }}
        className="pointer-events-auto mt-[9vh] w-full max-w-[640px]"
      >
        <div className="flex items-stretch gap-0 border-b border-ice/20 focus-within:border-cyan/70 transition-colors">
          <input
            ref={ref}
            value={draft}
            maxLength={MAX_CHARS}
            onChange={(e) => type(e.target.value)}
            placeholder="Type something into the universe..."
            aria-label="Text to turn into a universe"
            className="cosmic-input flex-1 min-w-0 bg-transparent outline-none text-[clamp(1.05rem,2.4vw,1.5rem)] font-light text-white py-4"
            autoComplete="off"
            spellCheck={false}
          />
          <span className="label self-center text-ice/30 pl-3 tabular-nums">{draft.length}/{MAX_CHARS}</span>
        </div>
        <p className="text-sm text-ice/45 font-light mt-5">Your words are waiting to become a universe.</p>
        <div className="flex flex-wrap items-center gap-2 mt-8">
          <span className="label text-ice/30 mr-1">Try</span>
          {IDEAS.map((t) => (
            <button
              key={t}
              type="button"
              className="chip"
              onClick={() => generate(t, { newSeed: true })}
            >
              {t}
            </button>
          ))}
          <button type="button" className="btn-quiet ml-auto py-2" onClick={() => set({ mode: 'name', draft: '' })}>
            Or use your name →
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
