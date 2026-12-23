import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as S from '../../shaders';
import { cosmos, useStore } from '../../state/store';
import { ADD, GEO, shader, useDisposable } from './mats';

/** Accent palette: electric blue, violet, cyan, gold, pink, ice (ice and cyan weighted up). */
const ACCENTS = ['#5b8cff', '#a58bff', '#7cf0ff', '#ffd58a', '#ff9fd6', '#e4f3ff', '#e4f3ff', '#9fe8ff'].map((h) => new THREE.Color(h));
const POOL = 14;
const SPARKS = 360;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Meteor {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  start: number;
  dur: number;
  from: THREE.Vector3;
  dir: THREE.Vector3;
  travel: number;
  len: number;
  width: number;
  angle: number;
  alpha: number;
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), tmp = new THREE.Vector3(), rnd = new THREE.Vector3();

/**
 * One shooting star per typed character: a pooled set of meteor quads plus a GPU spark field.
 * Each meteor gets its own direction, speed, size, colour and glow so a burst of typing never repeats.
 */
export function KeystrokeMeteors() {
  const reduced = useStore((s) => s.reducedMotion);

  const meteors = useDisposable(() => {
    const list: Meteor[] = [];
    for (let i = 0; i < POOL; i++) {
      const mat = shader(S.quadVert, S.meteorFrag, { uAlpha: 0, uColor: new THREE.Color(), uHead: 20, uGlow: 1 }, ADD);
      const mesh = new THREE.Mesh(GEO.quad, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      list.push({ mesh, mat, start: -100, dur: 1, from: new THREE.Vector3(), dir: new THREE.Vector3(), travel: 1, len: 1, width: 0.1, angle: 0, alpha: 1 });
    }
    return Object.assign(list, { dispose: () => list.forEach((m) => m.mat.dispose()) });
  }, []);

  const sparks = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    g.setAttribute('aVel', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    g.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(SPARKS).fill(-100), 1));
    g.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(SPARKS).fill(1), 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(SPARKS), 1));
    return g;
  }, []);
  const sparkMat = useDisposable(() => shader(S.sparkVert, S.pointsFrag, { uTime: 0, uPixel: 1, uOpacity: 1 }, ADD), []);
  const cursor = useRef({ spark: 0 });

  const launch = (now: number, cam: THREE.PerspectiveCamera, aspect: number) => {
    // reuse a free meteor, else the oldest
    let m = meteors[0];
    for (const x of meteors) {
      if (now - x.start > x.dur) { m = x; break; }
      if (x.start < m.start) m = x;
    }
    cam.getWorldDirection(fwd);
    right.crossVectors(fwd, cam.up).normalize();
    up.crossVectors(right, fwd).normalize();

    const depth = rand(42, 78);                          // depth variety → size and parallax variety
    const hh = depth * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const hw = hh * aspect;
    // mostly falling diagonals either way, sometimes a flat glide
    const side = Math.random() < 0.5 ? -1 : 1;
    const angle = Math.random() < 0.2 ? rand(-0.18, 0.18) + (side < 0 ? Math.PI : 0) : side > 0 ? -rand(0.3, 0.75) : Math.PI + rand(0.3, 0.75);
    // aim through a point inside the frame, away from the very centre
    const mx = rand(-0.85, 0.85) * hw, my = rand(-0.55, 0.85) * hh;
    m.angle = angle;
    m.travel = hw * rand(0.45, 0.95);
    m.dir.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)).normalize();
    m.from.copy(cam.position).addScaledVector(fwd, depth).addScaledVector(right, mx).addScaledVector(up, my).addScaledVector(m.dir, -m.travel * 0.5);
    m.dur = rand(0.75, 1.35);
    m.len = hw * rand(0.1, 0.24);
    m.width = hh * rand(0.018, 0.034);
    m.alpha = rand(0.55, 1);
    m.start = now;
    const color = ACCENTS[Math.floor(Math.random() * ACCENTS.length)];
    (m.mat.uniforms.uColor.value as THREE.Color).copy(color);
    m.mat.uniforms.uGlow.value = rand(0.6, 1.3);

    // sparks shed along the path, born as the head passes
    const n = Math.floor(rand(7, 15));
    const pos = sparks.attributes.position as THREE.BufferAttribute;
    const vel = sparks.attributes.aVel as THREE.BufferAttribute;
    const col = sparks.attributes.aColor as THREE.BufferAttribute;
    const birth = sparks.attributes.aBirth as THREE.BufferAttribute;
    const life = sparks.attributes.aLife as THREE.BufferAttribute;
    const size = sparks.attributes.aSize as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const k = cursor.current.spark;
      cursor.current.spark = (k + 1) % SPARKS;
      const t = rand(0.04, 0.7);
      tmp.copy(m.from).addScaledVector(m.dir, m.travel * ease(t));
      pos.setXYZ(k, tmp.x, tmp.y, tmp.z);
      rnd.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(0.2, 1.1) * (hh / 30));
      rnd.addScaledVector(m.dir, -rand(0.3, 1.6) * (hh / 30)).addScaledVector(up, -rand(0, 0.4) * (hh / 30));
      vel.setXYZ(k, rnd.x, rnd.y, rnd.z);
      const c = tmp.set(color.r, color.g, color.b).lerp(rnd.set(1, 1, 1), rand(0.2, 0.7));
      col.setXYZ(k, c.x, c.y, c.z);
      birth.setX(k, now + t * m.dur * 0.85);
      life.setX(k, rand(0.45, 1.15));
      size.setX(k, rand(2.2, 6) * (depth / 60));
    }
    for (const a of [pos, vel, col, birth, life, size]) a.needsUpdate = true;
  };

  useFrame((state) => {
    const now = state.clock.elapsedTime;
    const cam = state.camera as THREE.PerspectiveCamera;
    sparkMat.uniforms.uTime.value = now;
    sparkMat.uniforms.uPixel.value = state.viewport.dpr;
    // respond on the very next frame; at most two launches a frame so bursts stagger naturally
    let n = Math.min(cosmos.typed, 2);
    cosmos.typed -= n;
    while (n-- > 0) launch(now, cam, state.size.width / state.size.height);

    for (const m of meteors) {
      const age = now - m.start;
      const t = age / m.dur;
      if (t < 0 || t > 1) {
        m.mesh.visible = false;
        continue;
      }
      m.mesh.visible = true;
      const head = tmp.copy(m.from).addScaledVector(m.dir, m.travel * ease(t));
      // the trail stretches in as it ignites and shortens as it burns out
      const len = m.len * Math.min(1, age / 0.14) * (1 - 0.45 * t);
      m.mesh.position.copy(head).addScaledVector(m.dir, -len * 0.43);
      m.mesh.quaternion.copy(cam.quaternion);
      m.mesh.rotateZ(m.angle);
      m.mesh.scale.set(Math.max(len, 0.001), m.width, 1);
      m.mat.uniforms.uHead.value = len / (m.width * 0.5);
      m.mat.uniforms.uAlpha.value = m.alpha * Math.min(1, age / 0.05) * Math.pow(1 - t, 1.3);
    }
  });

  if (reduced) return null;
  return (
    <group>
      {meteors.map((m, i) => (
        <primitive key={i} object={m.mesh} />
      ))}
      <points geometry={sparks} material={sparkMat} frustumCulled={false} renderOrder={5} />
    </group>
  );
}

/** Fast start, gentle glide out. */
function ease(t: number) {
  return 1 - Math.pow(1 - t, 1.8);
}
