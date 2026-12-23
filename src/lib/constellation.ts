import { mulberry32 } from './random';

/**
 * A small seeded star figure: points scattered in a loose cluster, joined by a
 * minimum spanning tree. Shape-free on purpose — bodies never spell letters.
 */
export function constellationFor(seed: number, count = 11) {
  const r = mulberry32(seed);
  const pts: [number, number][] = [];
  let tries = 0;
  while (pts.length < count && tries++ < 400) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.6);
    const p: [number, number] = [Math.cos(a) * d, Math.sin(a) * d * 0.8];
    // keep stars apart so the figure reads as separate points
    if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.28)) pts.push(p);
  }
  // Prim MST
  const edges: [number, number][] = [];
  const inTree = new Set([0]);
  while (inTree.size < pts.length) {
    let best: [number, number] = [0, 0];
    let bd = Infinity;
    for (const a of inTree)
      for (let b = 0; b < pts.length; b++) {
        if (inTree.has(b)) continue;
        const d = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
        if (d < bd) { bd = d; best = [a, b]; }
      }
    edges.push(best);
    inTree.add(best[1]);
  }
  return { points: pts, edges };
}
