import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { CelestialConfig } from '../../lib/celestial';
import type { Vec3 } from '../../lib/layout';
import { GEN, appearAt, cosmos, realTime, useStore, type RenderMode } from '../../state/store';
import { audio } from '../../lib/audio';
import { buildBody } from './bodies';
import { GEO, easeOutBack } from './mats';

const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const tmp = new THREE.Vector3();

interface Props {
  config: CelestialConfig;
  anchor: Vec3;
  total: number;
  genStart: number;
  renderMode: RenderMode;
  particleFactor: number;
}

export function LetterPlanet({ config: c, anchor, total, genStart, renderMode, particleFactor }: Props) {
  const outer = useRef<THREE.Group>(null);
  const hovered = useStore((s) => s.hoveredId === c.id);
  const focused = useStore((s) => s.focusedId === c.id);
  const rig = useMemo(() => buildBody(c, renderMode, particleFactor), [c, renderMode, particleFactor]);
  useEffect(() => () => rig.dispose(), [rig]);

  const st = useRef({ hover: 0, offset: new THREE.Vector3(), appear: 0, born: realTime(), at: null as THREE.Vector3 | null });

  useEffect(() => {
    const g = outer.current;
    if (!g) return;
    cosmos.bodies.set(c.id, { group: g, config: c });
    return () => {
      if (cosmos.bodies.get(c.id)?.group === g) cosmos.bodies.delete(c.id);
    };
  }, [c]);

  useFrame((state, dt) => {
    const g = outer.current;
    if (!g) return;
    const s = useStore.getState();
    const d = Math.min(dt, 0.1) * s.timeScale;
    // typed live: a world forms the instant its letter is typed; otherwise the staged reveal
    const a = s.live
      ? Math.min(1, (realTime() - st.current.born) / (s.reducedMotion ? 0.4 : GEN.bodyDur))
      : appearAt(c.index, total, genStart, s.reducedMotion);
    st.current.appear = a;
    g.visible = a > 0.001;
    if (!g.visible) return;

    // epicycle around its anchor — every body keeps its own small orbit
    const t = cosmos.time * c.orbitSpeed + c.orbitPhase;
    const ox = Math.cos(t) * c.orbitRadius, oy = Math.sin(t) * c.orbitRadius * 0.6, oz = Math.sin(t) * c.orbitRadius * 0.5;

    // gravity: bodies lean towards the pointer
    const off = st.current.offset;
    // the layout reflows as the text grows: glide to the new anchor instead of jumping
    const at = (st.current.at ??= new THREE.Vector3(...anchor));
    at.lerp(tmp.set(...anchor), 1 - Math.exp(-dt * 6));
    tmp.set(at.x + ox, at.y + oy, at.z + oz);
    if (cosmos.pointerActive && s.gravity > 0 && !s.focusedId) {
      const dx = cosmos.pointerLocal.x - tmp.x, dy = cosmos.pointerLocal.y - tmp.y;
      const dist = Math.hypot(dx, dy);
      const pull = (s.gravity * 0.9) / (1 + dist * dist * 0.15);
      const m = Math.min(pull, dist * 0.5) / (dist || 1);
      off.lerp(new THREE.Vector3(dx * m, dy * m, 0), Math.min(1, dt * 3));
    } else off.lerp(new THREE.Vector3(), Math.min(1, dt * 2));
    g.position.copy(tmp).add(off);

    const target = hovered || focused ? 1 : 0;
    st.current.hover += (target - st.current.hover) * Math.min(1, dt * 6);
    const h = st.current.hover;
    const sc = c.radius * easeOutBack(a) * (1 + h * 0.1);
    g.scale.setScalar(Math.max(0.0001, sc));
    rig.update(cosmos.time, d, a, h, state.viewport.dpr);
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (st.current.appear < 0.5) return;
    useStore.getState().set({ hoveredId: c.id });
    document.body.style.cursor = 'pointer';
    audio.blip(c.index);
  };
  const out = () => {
    if (useStore.getState().hoveredId === c.id) useStore.getState().set({ hoveredId: null });
    document.body.style.cursor = '';
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6 || st.current.appear < 0.5) return;
    const g = outer.current!;
    g.getWorldPosition(cosmos.burst.origin);
    cosmos.burst.start = realTime();
    cosmos.burst.color.set(c.glowColor);
    useStore.getState().set({ focusedId: c.id, exploring: false });
    audio.burst();
  };

  return (
    <group ref={outer} position={anchor} visible={false}>
      <primitive object={rig.root} />
      <mesh geometry={GEO.hit} material={hitMat} scale={rig.hitRadius} onPointerOver={over} onPointerOut={out} onClick={click} />
      {hovered && !focused && (
        <Html center position={[0, rig.hitRadius + 0.55, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[20, 0]}>
          <div className="planet-tag">
            <span className="label">{c.typeName}</span>
          </div>
        </Html>
      )}
    </group>
  );
}
