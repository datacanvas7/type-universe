const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Icon = {
  regen: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>
  ),
  edit: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13 7l4 4" /></svg>
  ),
  reset: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="8" /><path d="M8 12h8" /></svg>
  ),
  download: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M12 4v11" /><path d="M7 10l5 5 5-5" /><path d="M5 20h14" /></svg>
  ),
  share: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="6" cy="12" r="2.2" /><circle cx="18" cy="6" r="2.2" /><circle cx="18" cy="18" r="2.2" /><path d="M8 11l8-4M8 13l8 4" /></svg>
  ),
  explore: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="3" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-20 12 12)" /></svg>
  ),
  settings: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
  ),
  close: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>
  ),
  prev: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M15 6l-6 6 6 6" /></svg>
  ),
  next: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M9 6l6 6-6 6" /></svg>
  ),
  shuffle: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3.5M13 9.5c1-2 2-2.5 4-2.5h3" /><path d="M18 4l3 3-3 3M18 14l3 3-3 3" /></svg>
  ),
};

export function SoundBars({ on }: { on: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="w-[2px] bg-current"
          style={{
            height: on ? undefined : 2,
            animation: on ? `bars 1.${i + 1}s ${i * 0.15}s ease-in-out infinite alternate` : 'none',
            minHeight: 2,
          }}
        />
      ))}
      <style>{`@keyframes bars{from{height:2px}to{height:12px}}`}</style>
    </span>
  );
}
