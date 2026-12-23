import { shareUrl, useStore } from '../../state/store';
import { createPoster, downloadBlob, fileSlug } from '../../lib/export';
import { PRESETS } from '../../lib/presets';

let exporting = false;

export async function downloadArtwork() {
  const s = useStore.getState();
  if (!s.text || exporting) return;
  exporting = true;
  s.showToast('Rendering high-resolution artwork…');
  try {
    // let the universe finish forming before capturing it
    const settle = s.genStart + 4.5 - performance.now() / 1000;
    if (settle > 0) await new Promise((r) => setTimeout(r, settle * 1000));
    const prevFocus = s.focusedId;
    if (prevFocus) s.set({ focusedId: null, hoveredId: null });
    if (prevFocus) await new Promise((r) => setTimeout(r, 1900));
    const blob = await createPoster({ mode: s.mode, text: s.text, dedication: s.dedication.trim(), presetId: s.presetId, seed: s.seed });
    downloadBlob(blob, `type-universe-${fileSlug(s.text)}.png`);
    useStore.getState().showToast('Poster saved');
  } catch (e) {
    console.error(e);
    useStore.getState().showToast('Export failed — try again');
  } finally {
    exporting = false;
  }
}

export async function shareUniverse() {
  const s = useStore.getState();
  const url = shareUrl();
  const title = s.mode === 'name' ? `${s.text} — a universe` : `“${s.text}” as a universe`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title, text: 'Words become galaxies.', url });
      return;
    }
    await navigator.clipboard.writeText(url);
    s.showToast('Link copied — same words, same universe');
  } catch {
    s.showToast('Copy this link from the address bar');
  }
}

export function regenerate() {
  const s = useStore.getState();
  if (s.text) s.generate(s.text, { newSeed: true });
}

export function cyclePreset() {
  const s = useStore.getState();
  const i = PRESETS.findIndex((p) => p.id === s.presetId);
  s.set({ presetId: PRESETS[(i + 1) % PRESETS.length].id });
}
