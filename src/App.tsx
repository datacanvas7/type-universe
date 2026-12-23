import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GEN, syncUrl, useStore } from './state/store';
import { hasWebGL } from './lib/quality';
import { audio } from './lib/audio';
import { PRESETS, type PresetId } from './lib/presets';
import { ARRANGEMENTS, type Arrangement } from './lib/layout';
import { Header } from './components/ui/Header';
import { TextInput } from './components/ui/TextInput';
import { UniverseControls } from './components/ui/UniverseControls';
import { SettingsPanel } from './components/ui/SettingsPanel';
import { PlanetInfo } from './components/ui/PlanetInfo';
import { NameGalaxyGenerator, PosterFrame } from './components/ui/NameGalaxyGenerator';
import { AboutPanel, ExploreHint, Fallback, Toast } from './components/ui/Overlays';

const UniverseCanvas = lazy(() => import('./components/canvas/UniverseCanvas'));

/** Read a shared link: ?t=text&s=seed&p=preset&a=arrangement&m=name&r=c&d=1&for=dedication */
function readUrl() {
  const q = new URLSearchParams(location.search);
  const t = q.get('t');
  if (!t) return null;
  const p = q.get('p') as PresetId | null;
  const a = q.get('a') as Arrangement | null;
  const seed = Number(q.get('s'));
  return {
    text: t,
    patch: {
      ...(seed > 0 ? { seed } : {}),
      ...(p && PRESETS.some((x) => x.id === p) ? { presetId: p } : {}),
      ...(a && ARRANGEMENTS.some((x) => x.id === a) ? { arrangement: a } : {}),
      mode: q.get('m') === 'name' ? ('name' as const) : ('universe' as const),
      renderMode: q.get('r') === 'c' ? ('constellation' as const) : ('planets' as const),
      deepSpace: q.get('d') === '1',
      dedication: q.get('for') ?? '',
    },
  };
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [webgl] = useState(hasWebGL);
  const mode = useStore((s) => s.mode);
  const text = useStore((s) => s.text);
  const exploring = useStore((s) => s.exploring);
  const focusedId = useStore((s) => s.focusedId);
  const settingsOpen = useStore((s) => s.settingsOpen);
  const genId = useStore((s) => s.genId);

  // wait for the display fonts so the first frame of type is the right one
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setReady(true);
      const shared = readUrl();
      if (shared) {
        useStore.getState().set(shared.patch);
        setTimeout(() => useStore.getState().generate(shared.text), 600);
      }
    };
    Promise.all([document.fonts.load('800 100px Syne'), document.fonts.load('400 16px Inter')]).then(finish, finish);
    const t = setTimeout(finish, 3000);
    return () => clearTimeout(t);
  }, []);

  // the generation sequence has a sound, if sound is on
  useEffect(() => {
    if (!genId) return;
    const n = [...useStore.getState().text.replace(/\s/g, '')].length;
    audio.genesis(n, GEN.firstBody, GEN.stagger(n));
  }, [genId]);

  // keep the share URL in step with every setting
  useEffect(
    () =>
      useStore.subscribe((s, p) => {
        if (s.text && (s.presetId !== p.presetId || s.arrangement !== p.arrangement || s.seed !== p.seed || s.renderMode !== p.renderMode || s.deepSpace !== p.deepSpace || s.density !== p.density))
          syncUrl();
      }),
    [],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = useStore.getState();
      if (s.aboutOpen) s.set({ aboutOpen: false });
      else if (s.focusedId) s.set({ focusedId: null });
      else if (s.settingsOpen) s.set({ settingsOpen: false });
      else if (s.exploring) s.set({ exploring: false });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const showUI = !exploring;
  return (
    <main className="fixed inset-0 bg-void">
      {webgl ? (
        <Suspense fallback={null}>{ready && <UniverseCanvas />}</Suspense>
      ) : (
        <Fallback />
      )}

      <Header />

      <AnimatePresence>
        {ready && showUI && mode === 'universe' && !text && <TextInput key="input" />}
        {ready && showUI && mode === 'universe' && text && !focusedId && <UniverseControls key="ctrl" />}
        {ready && showUI && mode === 'name' && <NameGalaxyGenerator key="name" />}
        {settingsOpen && showUI && <SettingsPanel key="settings" />}
        {focusedId && <PlanetInfo key="info" />}
      </AnimatePresence>
      {mode === 'name' && <PosterFrame />}

      <ExploreHint />
      <AboutPanel />
      <Toast />

      <motion.div
        className="fixed inset-0 z-[70] bg-void pointer-events-none grid place-items-center"
        initial={{ opacity: 1 }}
        animate={{ opacity: ready ? 0 : 1 }}
        transition={{ duration: 1.6, ease: 'easeOut' }}
      >
        <span className="label text-ice/40">Igniting the void…</span>
      </motion.div>
    </main>
  );
}
