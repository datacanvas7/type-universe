import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as S from '../../shaders';
import { cosmos, useStore } from '../../state/store';
import { ADD, GEO, col, shader, useDisposable } from './mats';

interface Spec {
  pos: [number, number, number];
  radius: number;
  surface: number; // 0 gas, 1 rock, 2 ice, 4 storm
  bands: number;
  noise: number;
  seed: number;
  cols: [string, string, string];
  glow: string;
  atmo: number;
  /** radians per universe-second; the sign sets the direction */
  spin: number;
  tilt: number;
  ring?: { inner: number; outer: number; a: string; b: string; tiltX: number };
}

/**
 * Far-off worlds framing the scene. They sit well behind the generated galaxy and near the
 * edges of the frame, are muted so the type stays the focus, and carry no glyphs.
 */
const WORLDS: Spec[] = [
  { pos: [-168, 50, -232], radius: 25, surface: 0, bands: 9, noise: 1.3, seed: 3.1, cols: ['#21182f', '#5c4c7c', '#b89bcc'], glow: '#8f7bff', atmo: 0.9, spin: 0.045, tilt: 0.42 },
  { pos: [178, -64, -252], radius: 17, surface: 2, bands: 4, noise: 1.7, seed: 7.4, cols: ['#0c1d2e', '#33607f', '#a9d8f2'], glow: '#6fd8ff', atmo: 1, spin: -0.07, tilt: -0.3 },
  { pos: [104, 70, -176], radius: 5.2, surface: 1, bands: 3, noise: 2.2, seed: 11.9, cols: ['#17110d', '#6a4e38', '#dcb98c'], glow: '#ffb86b', atmo: 0.55, spin: 0.16, tilt: 0.2 },
  {
    pos: [-126, -84, -304], radius: 11, surface: 0, bands: 15, noise: 1.1, seed: 5.6, cols: ['#161d27', '#4e5d6e', '#cfdbe6'], glow: '#a8c4ff', atmo: 0.7, spin: 0.06, tilt: -0.18,
    ring: { inner: 1.4, outer: 2.35, a: '#6d7d92', b: '#d8e2ee', tiltX: -1.25 },
  },
];

export function BackgroundPlanets() {
  const tier = useStore((s) => s.tier);
  const count = tier === 'low' ? 2 : WORLDS.length;

  const rig = useDisposable(() => {
    const root = new THREE.Group();
    const mats: THREE.ShaderMaterial[] = [];
    const geos: THREE.BufferGeometry[] = [];
    const spinners: { o: THREE.Object3D; spin: number; base: number }[] = [];
    WORLDS.slice(0, count).forEach((w) => {
      const holder = new THREE.Group();
      holder.position.set(...w.pos);
      holder.scale.setScalar(w.radius);
      holder.rotation.z = w.tilt;
      const m = shader(S.planetVert, S.planetFrag, {
        uTime: 0, uSeed: w.seed, uSurface: w.surface, uNoise: w.noise, uBands: w.bands,
        uColA: col(w.cols[0]), uColB: col(w.cols[1]), uColC: col(w.cols[2]), uGlow: col(w.glow), uEdge: col(w.glow),
        uHover: 0, uAppear: 1, uAtmo: w.atmo, uGlowAmt: 0.7,
      });
      mats.push(m);
      const body = new THREE.Mesh(GEO.sphere, m);
      holder.add(body);
      spinners.push({ o: body, spin: w.spin, base: w.seed });

      const a = shader(S.atmoVert, S.atmoFrag, { uColor: col(w.glow), uIntensity: 0.38 * w.atmo, uAppear: 1 }, { ...ADD, side: THREE.BackSide });
      mats.push(a);
      const shell = new THREE.Mesh(GEO.sphere, a);
      shell.scale.setScalar(1.12);
      holder.add(shell);

      if (w.ring) {
        const R = w.ring;
        const rg = new THREE.RingGeometry(R.inner, R.outer, 160, 1);
        geos.push(rg);
        const rm = shader(S.ringVert, S.ringFrag, {
          uInner: R.inner, uOuter: R.outer, uColA: col(R.a), uColB: col(R.b), uOpacity: 0.55, uSeed: w.seed, uAppear: 1, uTime: 0, uHover: 0,
        }, { ...ADD, side: THREE.DoubleSide });
        mats.push(rm);
        const ring = new THREE.Mesh(rg, rm);
        ring.rotation.x = R.tiltX;
        holder.add(ring);
      }
      root.add(holder);
    });
    return Object.assign(root, {
      mats,
      spinners,
      dispose: () => {
        mats.forEach((m) => m.dispose());
        geos.forEach((g) => g.dispose());
      },
    });
  }, [count]);

  useFrame(() => {
    for (const m of rig.mats) if (m.uniforms.uTime) m.uniforms.uTime.value = cosmos.time;
    // each world turns on its own axis at its own pace (follows the time slider)
    for (const s of rig.spinners) s.o.rotation.y = s.base + cosmos.time * s.spin;
  });

  return <primitive object={rig} />;
}
