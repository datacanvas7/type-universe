import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as S from '../../shaders';
import { cosmos, useStore } from '../../state/store';
import { getPreset } from '../../lib/presets';
import { COUNTS } from '../../lib/quality';
import { mulberry32, range } from '../../lib/random';
import { ADD, GEO, col, shader, useDisposable } from './mats';

/** Advances universe time; mounted first so everything else reads a fresh value. */
export function Clock() {
  useFrame((_, dt) => {
    const s = useStore.getState();
    const d = Math.min(dt, 0.1);
    cosmos.time += d * s.timeScale;
    cosmos.charge = Math.max(0, cosmos.charge - d * 0.6);
  });
  return null;
}

/** Thousands of stars on a far shell, gently rotating. */
export function StarField() {
  const tier = useStore((s) => s.tier);
  const presetId = useStore((s) => s.presetId);
  const preset = getPreset(presetId);
  const count = COUNTS[tier].stars;
  const ref = useRef<THREE.Points>(null);

  const geo = useDisposable(() => {
    const r = mulberry32(42);
    const pos = new Float32Array(count * 3), colr = new Float32Array(count * 3);
    const scale = new Float32Array(count), phase = new Float32Array(count);
    const tints = ['#ffffff', '#cfe2ff', '#aac8ff', '#ffe9c8', '#ffd2a8', preset.star].map((h) => new THREE.Color(h));
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, rad = range(r, 350, 650);
      // bias towards a galactic band
      const band = r() < 0.45 ? 0.32 : 1;
      const y = u * band, s = Math.sqrt(1 - y * y);
      pos.set([Math.cos(t) * s * rad, y * rad, Math.sin(t) * s * rad], i * 3);
      const c = tints[Math.floor(r() * tints.length)];
      const b = range(r, 0.45, 1);
      colr.set([c.r * b, c.g * b, c.b * b], i * 3);
      const big = r();
      scale[i] = big > 0.985 ? range(r, 3.5, 5.5) : big > 0.9 ? range(r, 2, 3) : range(r, 0.9, 1.9);
      phase[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(colr, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return g;
  }, [count, preset.star]);

  const mat = useDisposable(() => shader(S.starsVert, S.pointsFrag, { uTime: 0, uPixel: 1, uOpacity: 1 }, ADD), []);

  useFrame((state) => {
    mat.uniforms.uTime.value = cosmos.time;
    mat.uniforms.uPixel.value = state.viewport.dpr;
    if (ref.current) ref.current.rotation.y = cosmos.time * 0.004;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={-9} />;
}

/** Procedural nebula sky sphere tinted by the preset. */
export function NebulaSky() {
  const presetId = useStore((s) => s.presetId);
  const deep = useStore((s) => s.deepSpace);
  const hasText = useStore((s) => !!s.text);
  const p = getPreset(presetId);
  const mat = useDisposable(
    () =>
      shader(S.skyVert, S.skyFrag, { uA: col(p.nebula[0]), uB: col(p.nebula[1]), uC: col(p.nebula[2]), uIntensity: p.nebulaIntensity, uTime: 0, uActive: 0 }, {
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    [],
  );
  const target = useRef({ a: new THREE.Color(), b: new THREE.Color(), c: new THREE.Color() });
  useFrame((_, dt) => {
    const u = mat.uniforms;
    const t = target.current;
    t.a.set(p.nebula[0]);
    t.b.set(p.nebula[1]);
    t.c.set(p.nebula[2]);
    const k = Math.min(1, dt * 1.5);
    (u.uA.value as THREE.Color).lerp(t.a, k);
    (u.uB.value as THREE.Color).lerp(t.b, k);
    (u.uC.value as THREE.Color).lerp(t.c, k);
    u.uIntensity.value += (p.nebulaIntensity * (deep ? 0.55 : 1) - u.uIntensity.value) * k;
    u.uActive.value += ((hasText ? 1 : 0) - u.uActive.value) * k * 0.5;
    u.uTime.value = cosmos.time;
  });
  return <mesh geometry={GEO.sphereLo} material={mat} scale={900} renderOrder={-10} frustumCulled={false} />;
}

/** Floating cosmic dust: drifts, gathers while typing, bends around the pointer. */
export function CosmicDust() {
  const tier = useStore((s) => s.tier);
  const presetId = useStore((s) => s.presetId);
  const p = getPreset(presetId);
  const count = COUNTS[tier].dust;
  const geo = useDisposable(() => {
    const r = mulberry32(7);
    const pos = new Float32Array(count * 3), scale = new Float32Array(count), phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([range(r, -45, 45), range(r, -28, 28), range(r, -30, 12)], i * 3);
      scale[i] = range(r, 0.6, 2.2);
      phase[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return g;
  }, [count]);
  const mat = useDisposable(
    () => shader(S.dustVert, S.dustFrag, { uTime: 0, uPixel: 1, uPointer: new THREE.Vector3(), uGravity: 1, uActive: 0, uCharge: 0, uColor: col(p.dust), uOpacity: 0.7 }, ADD),
    [],
  );
  const tc = useRef(new THREE.Color());
  useFrame((state, dt) => {
    const u = mat.uniforms;
    const s = useStore.getState();
    u.uTime.value = cosmos.time;
    u.uPixel.value = state.viewport.dpr;
    (u.uPointer.value as THREE.Vector3).lerp(cosmos.pointer, Math.min(1, dt * 6));
    u.uGravity.value = s.gravity;
    u.uActive.value += ((cosmos.pointerActive ? 1 : 0) - u.uActive.value) * Math.min(1, dt * 3);
    u.uCharge.value = cosmos.charge;
    (u.uColor.value as THREE.Color).lerp(tc.current.set(p.dust), Math.min(1, dt * 2));
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/** Faint distant spiral galaxies for depth. */
export function DistantGalaxies() {
  const items = useDisposable(() => {
    const r = mulberry32(99);
    const group = new THREE.Group();
    const cols = ['#9fb8ff', '#d6c2ff', '#ffd9b0', '#b8f0ff'];
    for (let i = 0; i < 7; i++) {
      const m = shader(S.quadVert, S.galaxyFrag, { uColor: col(cols[i % cols.length]), uSeed: r() * 10, uOpacity: range(r, 0.25, 0.5) }, ADD);
      const mesh = new THREE.Mesh(GEO.quad, m);
      const t = r() * Math.PI * 2, y = range(r, -0.5, 0.5);
      const d = range(r, 260, 380);
      mesh.position.set(Math.cos(t) * d, y * d, Math.sin(t) * d);
      mesh.lookAt(0, 0, 0);
      mesh.rotateZ(r() * Math.PI);
      mesh.scale.setScalar(range(r, 18, 40));
      mesh.renderOrder = -8;
      group.add(mesh);
    }
    return Object.assign(group, {
      dispose: () => group.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose()),
    });
  }, []);
  return <primitive object={items} />;
}

/** Occasional shooting stars streaking across the far field. */
export function ShootingStars() {
  const reduced = useStore((s) => s.reducedMotion);
  const ref = useRef<THREE.Mesh>(null);
  const mat = useDisposable(() => shader(S.quadVert, S.meteorFrag, { uAlpha: 0, uColor: col('#dfefff'), uHead: 40, uGlow: 0.8 }, ADD), []);
  const st = useRef({ next: 4, start: -10, dur: 1.1, len: 16, width: 0.7, travel: 70, peak: 0.9, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = st.current;
    const m = ref.current;
    if (!m) return;
    if (t > s.next) {
      s.start = t;
      s.next = t + 4 + Math.random() * 10;
      // distant and faint, each one a little different
      s.dur = 0.9 + Math.random() * 0.9;
      s.len = 10 + Math.random() * 14;
      s.width = 0.5 + Math.random() * 0.5;
      s.travel = 50 + Math.random() * 50;
      s.peak = 0.45 + Math.random() * 0.4;
      (mat.uniforms.uColor.value as THREE.Color).set(['#dfefff', '#cfe0ff', '#e8dcff', '#fff1dc'][Math.floor(Math.random() * 4)]);
      const cam = state.camera;
      const fwd = new THREE.Vector3();
      cam.getWorldDirection(fwd);
      const right = new THREE.Vector3().crossVectors(fwd, cam.up).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      s.from
        .copy(cam.position)
        .addScaledVector(fwd, 120)
        .addScaledVector(right, (Math.random() - 0.5) * 140)
        .addScaledVector(up, 25 + Math.random() * 40);
      s.dir.copy(right).multiplyScalar(Math.random() < 0.5 ? 1 : -1).addScaledVector(up, -0.45).normalize();
    }
    const k = (t - s.start) / s.dur;
    if (k < 0 || k > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const p = s.from.clone().addScaledVector(s.dir, (1 - Math.pow(1 - k, 1.6)) * s.travel);
    m.position.copy(p);
    m.quaternion.copy(state.camera.quaternion);
    // orient the streak along its screen direction
    const a = p.clone().project(state.camera), b = p.clone().addScaledVector(s.dir, 1).project(state.camera);
    m.rotateZ(Math.atan2(b.y - a.y, (b.x - a.x) * (state.size.width / state.size.height)));
    m.scale.set(s.len, s.width, 1);
    mat.uniforms.uHead.value = s.len / (s.width * 0.5);
    mat.uniforms.uAlpha.value = Math.min(1, k * 8) * Math.pow(1 - k, 1.2) * s.peak;
  });
  if (reduced) return null;
  return <mesh ref={ref} geometry={GEO.quad} material={mat} visible={false} frustumCulled={false} />;
}
