import * as THREE from 'three';
import * as S from '../../shaders';
import { SURFACE_CODE, type CelestialConfig } from '../../lib/celestial';
import { constellationFor } from '../../lib/constellation';
import { mulberry32, range } from '../../lib/random';
import { ADD, GEO, col, glowMaterial, lineMaterial, pointsMaterial, shader } from './mats';

/**
 * Imperative builder for one body (no glyphs — typography stays in the DOM). Returns a root object plus an update()
 * that drives appearance, hover, spin and moons each frame.
 */
export interface BodyRig {
  root: THREE.Group;
  hitRadius: number;
  update: (time: number, dt: number, appear: number, hover: number, dpr: number) => void;
  dispose: () => void;
}

function planetMat(c: CelestialConfig, o: Partial<{ surface: number; colA: string; colB: string; colC: string }> = {}) {
  return shader(S.planetVert, S.planetFrag, {
    uTime: 0,
    uSeed: (c.seed % 997) / 31,
    uSurface: o.surface ?? SURFACE_CODE[c.surface],
    uNoise: c.noiseScale,
    uBands: c.bands,
    uColA: col(o.colA ?? c.colorA),
    uColB: col(o.colB ?? c.colorB),
    uColC: col(o.colC ?? c.colorC),
    uGlow: col(c.glowColor),
    uEdge: col(c.glyphColor),
    uHover: 0,
    uAppear: 0,
    uAtmo: c.atmosphere,
    uGlowAmt: c.glow,
  });
}

function discPoints(r: () => number, n: number, inner: number, outer: number, thick: number, cA: THREE.Color, cB: THREE.Color) {
  const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3), sc = new Float32Array(n), ph = new Float32Array(n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = inner + (outer - inner) * Math.pow(r(), 0.7);
    pos.set([Math.cos(a) * d, (r() - 0.5) * thick, Math.sin(a) * d], i * 3);
    c.copy(cA).lerp(cB, r());
    colr.set([c.r, c.g, c.b], i * 3);
    sc[i] = range(r, 0.4, 1.6);
    ph[i] = r();
  }
  return pointsGeo(pos, colr, sc, ph);
}

function pointsGeo(pos: Float32Array, colr: Float32Array, sc: Float32Array, ph: Float32Array) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(colr, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(sc, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  return g;
}

export function buildBody(c: CelestialConfig, mode: 'planets' | 'constellation', particleFactor: number): BodyRig {
  const r = mulberry32(c.seed ^ 0x9e3779b9);
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.z = c.axialTilt;
  root.add(tilt);
  const mats: THREE.ShaderMaterial[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const glows: { m: THREE.ShaderMaterial; base: number }[] = [];
  const spinners: { o: THREE.Object3D; speed: number; axis: 'y' | 'z' }[] = [];
  const pointMats: THREE.ShaderMaterial[] = [];
  const add = <T extends THREE.ShaderMaterial>(m: T) => (mats.push(m), m);
  const cA = col(c.colorB), cB = col(c.colorC);
  let hitRadius = 1.35;

  const halo = (color: string, intensity: number, size: number, rays = 0) => {
    const m = add(glowMaterial(color, intensity, rays, c.seed % 13));
    glows.push({ m, base: intensity });
    const h = new THREE.Mesh(GEO.quad, m);
    h.scale.setScalar(size);
    h.frustumCulled = false;
    h.renderOrder = 2;
    return h;
  };

  if (mode === 'constellation') {
    const { points, edges } = constellationFor(c.seed, 12);
    const SC = 1.9;
    const n = points.length;
    const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3), sc = new Float32Array(n), ph = new Float32Array(n);
    const gc = col(c.glyphColor);
    points.forEach(([x, y], i) => {
      pos.set([x * SC, y * SC, (r() - 0.5) * 0.4], i * 3);
      colr.set([gc.r, gc.g, gc.b], i * 3);
      sc[i] = range(r, 1.6, 2.8);
      ph[i] = r();
    });
    const g = pointsGeo(pos, colr, sc, ph);
    geos.push(g);
    const pm = add(pointsMaterial(1.1, 1, 0.35));
    pointMats.push(pm);
    root.add(new THREE.Points(g, pm));
    const lp: number[] = [], lu: number[] = [];
    edges.forEach(([a, b]) => {
      lp.push(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2], pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]);
      lu.push(0, 1);
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lg.setAttribute('aU', new THREE.Float32BufferAttribute(lu, 1));
    geos.push(lg);
    const lm = add(lineMaterial(c.colorC, 0.9));
    root.add(new THREE.LineSegments(lg, lm));
    // faint field stars around the figure
    const fg = discPoints(r, Math.round(40 * particleFactor), 0.6, 2.6, 0.6, cA, cB);
    fg.rotateX(Math.PI / 2);
    geos.push(fg);
    const fm = add(pointsMaterial(0.45, 0.8, 0.8));
    pointMats.push(fm);
    root.add(new THREE.Points(fg, fm));
    root.add(halo(c.glowColor, 0.22, 5.2));
    hitRadius = 2.0;
    return finish();
  }

  /* ---------- planets ---------- */
  const isStar = c.archetype === 'star';
  const coreMat = add(planetMat(c, isStar ? { surface: 3, colA: c.colorB, colB: c.colorC, colC: '#ffffff' } : {}));
  const core = new THREE.Mesh(c.archetype === 'crystal' ? GEO.crystal : GEO.sphere, coreMat);
  tilt.add(core);
  spinners.push({ o: core, speed: c.rotationSpeed, axis: 'y' });

  // atmosphere shell
  const atmo = add(shader(S.atmoVert, S.atmoFrag, { uColor: col(c.glowColor), uIntensity: 0.55 * c.atmosphere * c.glow, uAppear: 0 }, { ...ADD, side: THREE.BackSide }));
  const atmoMesh = new THREE.Mesh(GEO.sphere, atmo);
  atmoMesh.scale.setScalar(c.archetype === 'crystal' ? 1.22 : 1.14);
  tilt.add(atmoMesh);

  // halo / corona
  root.add(halo(isStar ? c.colorC : c.glowColor, isStar ? 1.3 : 0.32 * c.glow, isStar ? 7.5 : 4.6, isStar ? 0.9 : 0));

  if (c.ring) {
    const R = c.ring;
    const rg = new THREE.RingGeometry(R.inner, R.outer, 160, 1);
    geos.push(rg);
    const rm = add(shader(S.ringVert, S.ringFrag, {
      uInner: R.inner, uOuter: R.outer, uColA: col(R.colorA), uColB: col(R.colorB), uOpacity: R.opacity, uSeed: R.seed, uAppear: 0, uTime: 0, uHover: 0,
    }, { ...ADD, side: THREE.DoubleSide }));
    const ring = new THREE.Mesh(rg, rm);
    ring.rotation.set(R.tiltX, 0, R.tiltZ);
    tilt.add(ring);
    hitRadius = 1.7;
  }

  if (c.archetype === 'spiral') {
    const n = Math.round(900 * particleFactor);
    const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3), sc = new Float32Array(n), ph = new Float32Array(n);
    const cc = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const arm = i % 2;
      const t = Math.pow(r(), 0.8);
      const d = 1.15 + t * 3.4;
      const a = arm * Math.PI + Math.log(d) * 2.6 + (r() - 0.5) * 0.5 * (1 - t * 0.5);
      const spread = (r() - 0.5) * 0.35 * d * 0.4;
      pos.set([Math.cos(a) * d + spread, (r() - 0.5) * 0.18, Math.sin(a) * d + spread], i * 3);
      cc.copy(cB).lerp(cA, t);
      colr.set([cc.r, cc.g, cc.b], i * 3);
      sc[i] = range(r, 0.5, 1.8) * (1.2 - t * 0.5);
      ph[i] = r();
    }
    const g = pointsGeo(pos, colr, sc, ph);
    geos.push(g);
    const m = add(pointsMaterial(0.9, 1, 0.4));
    pointMats.push(m);
    const arms = new THREE.Points(g, m);
    arms.rotation.x = 1.0;
    const armPivot = new THREE.Group();
    armPivot.add(arms);
    tilt.add(armPivot);
    spinners.push({ o: arms, speed: 0.35, axis: 'y' });
    hitRadius = 2.4;
  }

  if (c.archetype === 'twin') {
    const pivot = new THREE.Group();
    pivot.rotation.x = 0.35;
    const m = add(planetMat(c, { colA: c.colorC, colB: c.colorB, colC: '#ffffff', surface: 2 }));
    const comp = new THREE.Mesh(GEO.sphere, m);
    comp.scale.setScalar(0.42);
    comp.position.set(1.95, 0, 0);
    pivot.add(comp);
    const ch = halo(c.colorC, 0.3, 2.2);
    ch.position.copy(comp.position);
    pivot.add(ch);
    tilt.add(pivot);
    spinners.push({ o: pivot, speed: 0.55, axis: 'y' });
    hitRadius = 1.6;
  }

  if (c.archetype === 'beam') {
    const jg = new THREE.CylinderGeometry(0.05, 0.42, 5.2, 32, 1, true);
    jg.translate(0, 2.6, 0);
    geos.push(jg);
    const jm = add(shader(S.beamVert, S.beamFrag, { uColor: col(c.colorC), uTime: 0, uAppear: 0, uSeed: c.seed % 17 }, { ...ADD, side: THREE.DoubleSide }));
    const up = new THREE.Mesh(jg, jm);
    const down = new THREE.Mesh(jg, jm);
    down.rotation.z = Math.PI;
    const jets = new THREE.Group();
    jets.add(up, down);
    jets.rotation.z = 0.12;
    tilt.add(jets);
    spinners.push({ o: jets, speed: 0.9, axis: 'y' });
    hitRadius = 1.6;
  }

  // moons
  c.moons.forEach((mo, i) => {
    const pivot = new THREE.Group();
    pivot.rotation.x = mo.tilt;
    pivot.rotation.y = mo.phase;
    const mm = add(planetMat(c, { surface: 1, colA: '#1a1d26', colB: mo.color, colC: '#ffffff' }));
    mm.uniforms.uAtmo.value = 0.2;
    const moon = new THREE.Mesh(GEO.sphereLo, mm);
    moon.scale.setScalar(mo.radius);
    moon.position.set(mo.distance, 0, 0);
    pivot.add(moon);
    tilt.add(pivot);
    spinners.push({ o: pivot, speed: mo.speed * (1 + i * 0.15), axis: 'y' });
  });

  // debris / particle trail
  const nDeb = Math.round(c.particles * particleFactor * (c.archetype === 'spiral' ? 0.3 : 1));
  if (nDeb > 0) {
    const dg = discPoints(r, nDeb, 1.45, c.ring ? 3.1 : 2.6, 0.25, cA, cB);
    geos.push(dg);
    const dm = add(pointsMaterial(0.42, 0.85, 0.6));
    pointMats.push(dm);
    const deb = new THREE.Points(dg, dm);
    deb.rotation.x = c.ring ? c.ring.tiltX - Math.PI / 2 : range(r, -0.5, 0.5);
    const dp = new THREE.Group();
    dp.add(deb);
    tilt.add(dp);
    spinners.push({ o: deb, speed: c.orbitSpeed * 0.8, axis: 'y' });
  }

  return finish();

  function finish(): BodyRig {
    return {
      root,
      hitRadius,
      update(time, dt, appear, hover, dpr) {
        for (const m of mats) {
          const u = m.uniforms;
          if (u.uTime) u.uTime.value = time;
          if (u.uAppear) u.uAppear.value = appear;
          if (u.uHover) u.uHover.value = hover;
          if (u.uDraw) u.uDraw.value = Math.max(0, appear * 1.2 - 0.2);
          if (u.uPixel) u.uPixel.value = dpr;
        }
        for (const g of glows) g.m.uniforms.uIntensity.value = g.base * appear * (1 + hover * 0.8);
        for (const p of pointMats) p.uniforms.uOpacity.value = Math.min(1, appear * 1.4) * (0.85 + hover * 0.3);
        for (const s of spinners) s.o.rotation[s.axis] += dt * s.speed;
      },
      dispose() {
        mats.forEach((m) => m.dispose());
        geos.forEach((g) => g.dispose());
      },
    };
  }
}
