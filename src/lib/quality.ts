export type Tier = 'low' | 'medium' | 'high';

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function detectTier(): Tier {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const small = Math.min(innerWidth, innerHeight) < 600;
  if (coarse && (cores <= 4 || small)) return 'low';
  if (coarse || cores <= 4) return 'medium';
  return 'high';
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const COUNTS: Record<Tier, { stars: number; dust: number; gather: number; dpr: [number, number]; bloom: boolean }> = {
  low: { stars: 2200, dust: 600, gather: 900, dpr: [1, 1.5], bloom: false },
  medium: { stars: 4200, dust: 1400, gather: 1800, dpr: [1, 1.5], bloom: true },
  high: { stars: 7000, dust: 2400, gather: 3200, dpr: [1, 2], bloom: true },
};
