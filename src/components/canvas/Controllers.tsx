import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { cosmos, realTime, useStore } from '../../state/store';

const HOME = new THREE.Vector3(0, 1.5, 32);
/** Width the Name panel takes from the left edge (left-8 + 340px + gap). */
const PANEL_PX = 380;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Anim = { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; start: number; dur: number };

/** Frames the universe after generation, follows focused bodies, drifts when idle. */
export function CameraController() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  const size = useThree((s) => s.size);
  const genId = useStore((s) => s.genId);
  const text = useStore((s) => s.text);
  const hasText = !!text;
  const focusedId = useStore((s) => s.focusedId);
  const anim = useRef<Anim | null>(null);
  const focusStart = useRef(0);

  const overview = () => {
    const { halfW, halfH } = cosmos.bounds;
    const f = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = size.width / size.height;
    const pad = size.width < 700 ? 1.25 : 1.12;
    const name = useStore.getState().mode === 'name';
    // in Name mode the artwork sits above the name typography (and right of the panel on desktop)
    const hScale = name ? (size.width < 640 ? 2.3 : 1.55) : 1;
    // beside the panel (sm and up) the artwork is fitted into the space right of it
    const panel = name && size.width >= 640 && !useStore.getState().panelHidden ? PANEL_PX : 0;
    const fitAspect = (size.width - panel) / size.height;
    const d = Math.max((halfH * hScale) / f, halfW / (f * fitAspect)) * pad + 2;
    const z = Math.min(150, Math.max(14, d));
    const off = new THREE.Vector3(
      -(panel / 2 / size.width) * 2 * z * f * aspect,
      name ? -halfH * (hScale - 1) * 0.9 : -halfH * 0.04,
      0,
    );
    return { pos: off.clone().setZ(z), target: off };
  };

  const go = (to: THREE.Vector3, tTo: THREE.Vector3, dur: number, from?: THREE.Vector3) => {
    if (!controls) return;
    const reduced = useStore.getState().reducedMotion;
    anim.current = {
      from: (from ?? camera.position).clone(),
      to,
      tFrom: controls.target.clone(),
      tTo,
      start: realTime(),
      dur: reduced ? 0.01 : dur,
    };
  };

  // new universe: dolly in from deep space
  useEffect(() => {
    if (!controls) return;
    if (!text) {
      go(HOME.clone(), new THREE.Vector3(), 2.2);
      return;
    }
    // Galaxy publishes the new bounds in an effect — wait a frame so we frame the new universe
    const id = requestAnimationFrame(() => {
      const o = overview();
      const from = o.pos.clone().multiplyScalar(1.9).add(new THREE.Vector3(0, o.pos.z * 0.25, 0));
      controls.target.copy(o.target);
      go(o.pos, o.target, 3.4, from);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId, hasText, controls]);

  // layout changes (arrangement, deep space, density, viewport) re-frame gently
  const arrangement = useStore((s) => s.arrangement);
  const deep = useStore((s) => s.deepSpace);
  const panelHidden = useStore((s) => s.panelHidden);
  const density = useStore((s) => s.density);
  const first = useRef(true);
  const lastGen = useRef(genId);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // a new universe gets the dolly-in above, not this
    if (lastGen.current !== genId) {
      lastGen.current = genId;
      return;
    }
    if (!controls || !text || useStore.getState().focusedId) return;
    const id = requestAnimationFrame(() => {
      const o = overview();
      go(o.pos, o.target, 1.6);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // text joins these: typing live grows the universe, and the camera eases out to keep it framed
  }, [arrangement, deep, density, size.width, size.height, text, genId, panelHidden]);

  // focus / unfocus
  useEffect(() => {
    if (!controls) return;
    if (focusedId) {
      anim.current = null;
      focusStart.current = realTime();
    } else if (text) {
      const o = overview();
      go(o.pos, o.target, 1.8);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedId]);

  // user takes the wheel
  useEffect(() => {
    if (!controls) return;
    const start = () => {
      anim.current = null;
      cosmos.interacting = true;
      focusStart.current = -100;
    };
    const end = () => (cosmos.interacting = false);
    controls.addEventListener('start', start);
    controls.addEventListener('end', end);
    return () => {
      controls.removeEventListener('start', start);
      controls.removeEventListener('end', end);
    };
  }, [controls]);

  const wp = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    if (!controls) return;
    const s = useStore.getState();
    const a = anim.current;
    if (a) {
      const k = Math.min(1, (realTime() - a.start) / a.dur);
      const e = ease(k);
      camera.position.lerpVectors(a.from, a.to, e);
      controls.target.lerpVectors(a.tFrom, a.tTo, e);
      if (k >= 1) anim.current = null;
    }
    if (s.focusedId) {
      const b = cosmos.bodies.get(s.focusedId);
      if (b) {
        b.group.getWorldPosition(wp.current);
        const before = controls.target.clone();
        controls.target.lerp(wp.current, Math.min(1, dt * 3));
        camera.position.add(controls.target.clone().sub(before));
        if (realTime() - focusStart.current < 2.2) {
          const dir = camera.position.clone().sub(controls.target);
          const want = b.config.radius * 6.5 + 3.2;
          dir.setLength(THREE.MathUtils.lerp(dir.length(), want, Math.min(1, dt * 2.5)));
          camera.position.copy(controls.target).add(dir);
        }
      }
    }
    const idle = !s.text || s.exploring;
    controls.autoRotate = idle && !s.focusedId && !s.reducedMotion && !cosmos.interacting;
    controls.autoRotateSpeed = s.exploring ? 0.6 : 0.18;
    controls.update();
  });
  return null;
}

/** Projects the pointer into the scene for gravity, parallax and dust. */
export function GravityController() {
  const ray = useRef(new THREE.Raycaster());
  const plane = useRef(new THREE.Plane());
  const fwd = useRef(new THREE.Vector3());
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;

  useEffect(() => {
    let touching = false;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !touching) return;
      cosmos.lastPointerMove = performance.now();
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touching = true;
      cosmos.lastPointerMove = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touching = false;
        cosmos.lastPointerMove = 0;
      }
    };
    const leave = () => (cosmos.lastPointerMove = 0);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  useFrame((state) => {
    cosmos.ndc.lerp(state.pointer, 0.08);
    cosmos.pointerActive = performance.now() - cosmos.lastPointerMove < 2500 && !cosmos.interacting;
    const target = controls ? controls.target : new THREE.Vector3();
    state.camera.getWorldDirection(fwd.current);
    plane.current.setFromNormalAndCoplanarPoint(fwd.current, target);
    ray.current.setFromCamera(state.pointer, state.camera);
    if (ray.current.ray.intersectPlane(plane.current, cosmos.pointer)) {
      cosmos.pointerLocal.copy(cosmos.pointer);
      cosmos.galaxy?.worldToLocal(cosmos.pointerLocal);
    }
  });
  return null;
}

/** Lets the DOM ask for a high-resolution frame of the canvas. */
export function ExportBridge() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    cosmos.capture = async (maxWidth: number) => {
      const st = get();
      const old = st.viewport.dpr;
      const dpr = Math.max(1, Math.min(3, maxWidth / st.size.width, 4096 / st.size.width));
      st.setDpr(dpr);
      for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(() => r(null)));
      const src = st.gl.domElement;
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      out.getContext('2d')!.drawImage(src, 0, 0);
      get().setDpr(old);
      return out;
    };
    return () => {
      cosmos.capture = null;
    };
  }, [get]);
  return null;
}
