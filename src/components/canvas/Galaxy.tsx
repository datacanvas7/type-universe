import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as S from '../../shaders';
import { buildUniverse, type Connector, type NebulaCloud, type SystemModel, type UniverseModel } from '../../lib/layout';
import { getPreset } from '../../lib/presets';
import { COUNTS } from '../../lib/quality';
import { mulberry32, range } from '../../lib/random';
import { GEN, cosmos, realTime, useStore } from '../../state/store';
import { LetterPlanet } from './LetterPlanet';
import { ADD, GEO, clamp01, col, glowMaterial, lineGeometry, lineMaterial, shader, useDisposable } from './mats';

const PARTICLE_FACTOR = { low: 0.45, medium: 0.75, high: 1 } as const;

/** Real seconds since generation started. */
const since = (genStart: number) => realTime() - genStart;
const tmpV = new THREE.Vector3();

export function Galaxy() {
  const text = useStore((s) => s.text);
  const seed = useStore((s) => s.seed);
  const presetId = useStore((s) => s.presetId);
  const arrangement = useStore((s) => s.arrangement);
  const density = useStore((s) => s.density);
  const deepSpace = useStore((s) => s.deepSpace);
  const renderMode = useStore((s) => s.renderMode);
  const genId = useStore((s) => s.genId);
  const genStart = useStore((s) => s.genStart);
  const tier = useStore((s) => s.tier);
  const group = useRef<THREE.Group>(null);

  const model = useMemo<UniverseModel | null>(
    () => (text ? buildUniverse(text, arrangement, { seed, preset: getPreset(presetId), density, deepSpace }) : null),
    // genId forces a rebuild on regenerate even if inputs are equal
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, seed, presetId, arrangement, density, deepSpace, genId],
  );

  useEffect(() => {
    if (model) cosmos.bounds = { halfW: model.halfW, halfH: model.halfH };
  }, [model]);

  useEffect(() => {
    cosmos.galaxy = group.current;
    return () => {
      cosmos.galaxy = null;
    };
  }, []);

  // parallax: the whole galaxy leans gently towards the pointer
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = Math.min(1, dt * 1.5);
    const free = !useStore.getState().focusedId;
    g.rotation.y += ((free ? cosmos.ndc.x * 0.06 : 0) - g.rotation.y) * k;
    g.rotation.x += ((free ? -cosmos.ndc.y * 0.04 : 0) - g.rotation.x) * k;
  });

  const pf = PARTICLE_FACTOR[tier];
  return (
    <group ref={group}>
      {model && (
        <group key={`${genId}-${renderMode}`}>
          {model.nebulae.map((n, i) => (
            <Cloud key={i} cloud={n} genStart={genStart} deep={deepSpace} />
          ))}
          {model.systems.map((s) => (
            <OrbitalSystem key={s.id} system={s} total={model.letterCount} genStart={genStart} />
          ))}
          {model.connectors.map((c, i) => (
            <ConnectorLine key={i} conn={c} total={model.letterCount} genStart={genStart} color={getPreset(presetId).accent} />
          ))}
          {model.systems.flatMap((s) =>
            s.letters.map((l) => (
              <LetterPlanet
                key={l.config.id}
                config={l.config}
                anchor={l.anchor}
                total={model.letterCount}
                genStart={genStart}
                renderMode={renderMode}
                particleFactor={pf}
              />
            )),
          )}
          <GatherParticles model={model} genStart={genStart} />
          <GravityRipple genStart={genStart} color={getPreset(presetId).accent} />
        </group>
      )}
    </group>
  );
}

function OrbitalSystem({ system, total, genStart }: { system: SystemModel; total: number; genStart: number }) {
  const first = system.letters[0].config.index;
  const n = system.letters.length;
  const geo = useDisposable(() => {
    const pts = system.path.map((p) => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts, system.closed, 'centripetal');
    return lineGeometry(curve.getPoints(Math.max(60, n * 24)));
  }, [system]);
  const mat = useDisposable(() => lineMaterial(system.coreColor, 0.55), [system]);
  const line = useMemo(() => new THREE.Line(geo, mat), [geo, mat]);
  const core = useDisposable(() => glowMaterial(system.coreColor, 0.0, 0), [system]);

  useFrame(() => {
    const s = useStore.getState();
    const t = since(genStart);
    const st = GEN.stagger(total);
    const t0 = GEN.firstBody + first * st - 0.2;
    const dur = n * st + GEN.bodyDur + 0.4;
    mat.uniforms.uDraw.value = s.reducedMotion ? 1 : clamp01((t - t0) / dur);
    mat.uniforms.uTime.value = cosmos.time;
    core.uniforms.uIntensity.value = 0.16 * clamp01((t - 0.3) / 1.2);
  });

  return (
    <group>
      <primitive object={line} />
      <mesh geometry={GEO.quad} material={core} position={system.center} scale={Math.max(8, n * 2.2)} frustumCulled={false} />
    </group>
  );
}

function ConnectorLine({ conn, total, genStart, color }: { conn: Connector; total: number; genStart: number; color: string }) {
  const geo = useDisposable(() => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...conn.from), new THREE.Vector3(...conn.ctrl), new THREE.Vector3(...conn.to));
    return lineGeometry(curve.getPoints(120));
  }, [conn]);
  const mat = useDisposable(() => lineMaterial(color, 0.4, 46), [conn, color]);
  const line = useMemo(() => new THREE.Line(geo, mat), [geo, mat]);
  useFrame(() => {
    const t = since(genStart);
    const t0 = GEN.firstBody + total * GEN.stagger(total) + 0.2;
    mat.uniforms.uDraw.value = useStore.getState().reducedMotion ? 1 : clamp01((t - t0) / 1.6);
    mat.uniforms.uTime.value = cosmos.time;
  });
  return <primitive object={line} />;
}

function Cloud({ cloud, genStart, deep }: { cloud: NebulaCloud; genStart: number; deep: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useDisposable(
    () => shader(S.billboardVert, S.cloudFrag, { uColor: col(cloud.color), uColor2: col(cloud.color2), uTime: 0, uSeed: cloud.seed, uOpacity: 0 }, ADD),
    [cloud],
  );
  useFrame((_, dt) => {
    mat.uniforms.uTime.value = cosmos.time;
    mat.uniforms.uOpacity.value = (deep ? 0.22 : 0.42) * clamp01((since(genStart) - 0.2) / 2.5);
    // drift with the layout as the text grows
    const m = ref.current;
    if (m) {
      const k = 1 - Math.exp(-dt * 3);
      m.position.lerp(tmpV.set(...cloud.pos), k);
      m.scale.setScalar(m.scale.x + (cloud.scale - m.scale.x) * k);
    }
  });
  return <mesh ref={ref} geometry={GEO.quad} material={mat} position={cloud.pos} scale={cloud.scale} renderOrder={-1} frustumCulled={false} />;
}

/** Particles stream in from deep space and collapse into each body just before it appears. */
function GatherParticles({ model, genStart }: { model: UniverseModel; genStart: number }) {
  const tier = useStore((s) => s.tier);
  const reduced = useStore((s) => s.reducedMotion);
  const live = useStore((s) => s.live);
  const ref = useRef<THREE.Points>(null);
  const letters = useMemo(() => model.systems.flatMap((s) => s.letters), [model]);
  const geo = useDisposable(() => {
    const per = Math.max(20, Math.floor(COUNTS[tier].gather / Math.max(1, letters.length)));
    const n = per * letters.length;
    const r = mulberry32(letters.length * 7919 + 3);
    const pos = new Float32Array(n * 3), start = new Float32Array(n * 3), delay = new Float32Array(n), colr = new Float32Array(n * 3), sc = new Float32Array(n);
    const st = GEN.stagger(model.letterCount);
    const c = new THREE.Color();
    letters.forEach((l, li) => {
      const arrive = GEN.firstBody + l.config.index * st;
      const cA = new THREE.Color(l.config.colorC), cB = new THREE.Color(l.config.glowColor);
      for (let k = 0; k < per; k++) {
        const i = li * per + k;
        const a = r() * Math.PI * 2, u = r() * 2 - 1, s = Math.sqrt(1 - u * u);
        const d = range(r, 0, l.config.radius * 0.8);
        pos.set([l.anchor[0] + Math.cos(a) * s * d, l.anchor[1] + u * d, l.anchor[2] + Math.sin(a) * s * d], i * 3);
        const R = range(r, 14, 34);
        const b = r() * Math.PI * 2, v = r() * 2 - 1, w = Math.sqrt(1 - v * v);
        start.set([l.anchor[0] + Math.cos(b) * w * R, l.anchor[1] + v * R * 0.7, l.anchor[2] + Math.sin(b) * w * R * 0.6], i * 3);
        delay[i] = Math.max(0, arrive - 1.25 - r() * 0.5);
        c.copy(cA).lerp(cB, r());
        colr.set([c.r, c.g, c.b], i * 3);
        sc[i] = range(r, 0.5, 1.5);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
    g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(colr, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(sc, 1));
    return g;
  }, [model, tier]);
  const mat = useDisposable(() => shader(S.gatherVert, S.gatherFrag, { uT: 0, uPixel: 1 }, ADD), []);
  const end = GEN.firstBody + model.letterCount * GEN.stagger(model.letterCount) + 2.5;
  useFrame((state) => {
    const t = since(genStart);
    mat.uniforms.uT.value = t;
    mat.uniforms.uPixel.value = state.viewport.dpr;
    if (ref.current) ref.current.visible = t < end;
  });
  // typed live, worlds form on the keystroke itself — the staged gathering would arrive late
  if (reduced || live) return null;
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

/** The gravity field switching on: two soft rings expanding from the centre. */
function GravityRipple({ genStart, color }: { genStart: number; color: string }) {
  const reduced = useStore((s) => s.reducedMotion);
  const ref = useRef<THREE.Mesh>(null);
  const mat = useDisposable(() => shader(S.quadVert, S.rippleFrag, { uT: 0, uColor: col(color) }, ADD), [color]);
  useFrame(() => {
    const t = since(genStart) - 0.35;
    mat.uniforms.uT.value = t;
    if (ref.current) {
      ref.current.visible = t > 0 && t < 2;
      ref.current.scale.setScalar(Math.max(cosmos.bounds.halfW, cosmos.bounds.halfH) * 3);
    }
  });
  if (reduced) return null;
  return <mesh ref={ref} geometry={GEO.quad} material={mat} position={[0, 0, -1]} frustumCulled={false} />;
}

/** Particle burst at a clicked body. */
export function BurstParticles() {
  const ref = useRef<THREE.Points>(null);
  const geo = useDisposable(() => {
    const n = 420;
    const r = mulberry32(5);
    const pos = new Float32Array(n * 3), dir = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, u = r() * 2 - 1, s = Math.sqrt(1 - u * u);
      dir.set([Math.cos(a) * s, u, Math.sin(a) * s], i * 3);
      sp[i] = range(r, 0.3, 1.6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(sp, 1));
    return g;
  }, []);
  const mat = useDisposable(() => shader(S.burstVert, S.burstFrag, { uT: 0, uPixel: 1, uScale: 1, uColor: new THREE.Color() }, ADD), []);
  useFrame((state) => {
    const p = ref.current;
    if (!p) return;
    const t = realTime() - cosmos.burst.start;
    p.visible = t >= 0 && t < 1.4;
    if (!p.visible) return;
    p.position.copy(cosmos.burst.origin);
    mat.uniforms.uT.value = t;
    mat.uniforms.uPixel.value = state.viewport.dpr;
    (mat.uniforms.uColor.value as THREE.Color).copy(cosmos.burst.color);
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} visible={false} />;
}
