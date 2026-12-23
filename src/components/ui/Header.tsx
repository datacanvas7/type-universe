import { motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { audio } from '../../lib/audio';
import { Icon, SoundBars } from './icons';

export function Header() {
  const s = useStore();
  const toggleSound = async () => {
    const on = !s.soundOn;
    s.set({ soundOn: on });
    await audio.setEnabled(on);
  };
  const switchMode = (mode: 'universe' | 'name') => {
    if (mode === s.mode) return;
    s.reset();
    s.set({ mode, arrangement: mode === 'name' ? 'arc' : s.arrangement, settingsOpen: false });
  };

  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: s.exploring ? 0 : 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.2 }}
      className="fixed top-0 inset-x-0 z-30 flex items-start justify-between px-5 sm:px-8 pt-5 sm:pt-7 pointer-events-none"
    >
      <button className="text-left pointer-events-auto min-w-0 shrink" onClick={() => switchMode('universe')} aria-label="Type Universe home">
        <div className="font-display font-extrabold text-[15px] tracking-[0.32em] max-sm:text-[10px] max-sm:tracking-[0.06em] max-sm:leading-snug text-white">TYPE UNIVERSE</div>
        <div className="label text-ice/45 mt-1.5 max-sm:hidden">Words become galaxies.</div>
      </button>

      <nav className="hidden md:flex items-center gap-1 pointer-events-auto absolute left-1/2 -translate-x-1/2 top-6" aria-label="Mode">
        {(['universe', 'name'] as const).map((m) => (
          <button key={m} className="chip" aria-pressed={s.mode === m} onClick={() => switchMode(m)}>
            {m === 'universe' ? 'Universe' : 'Your name'}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-0.5 sm:gap-2 pointer-events-auto shrink-0">
        <button className="btn-quiet px-1.5 sm:px-2 py-2 md:hidden" onClick={() => switchMode(s.mode === 'name' ? 'universe' : 'name')}>
          {s.mode === 'name' ? 'Universe' : 'Name'}
        </button>
        <button
          className="btn-quiet px-1.5 sm:px-2 py-2 disabled:opacity-30"
          disabled={!s.text}
          onClick={() => s.set({ exploring: true, focusedId: null, settingsOpen: false })}
        >
          Explore
        </button>
        <button className="btn-quiet px-1.5 sm:px-2 py-2" onClick={() => s.set({ aboutOpen: true })}>
          About
        </button>
        <button className="btn-quiet px-1.5 sm:px-2 py-2 inline-flex items-center gap-2" onClick={toggleSound} aria-pressed={s.soundOn} aria-label={s.soundOn ? 'Mute sound' : 'Enable sound'}>
          <SoundBars on={s.soundOn} />
          <span className="hidden sm:inline">{s.soundOn ? 'Sound on' : 'Sound off'}</span>
        </button>
        <button
          className="btn-quiet p-2 w-8 h-8 sm:w-9 sm:h-9 grid place-items-center"
          onClick={() => s.set({ settingsOpen: !s.settingsOpen })}
          aria-label="Settings"
          aria-expanded={s.settingsOpen}
        >
          <span className="w-4 h-4 block"><Icon.settings /></span>
        </button>
      </div>
    </motion.header>
  );
}
