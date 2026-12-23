import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import * as S from '../../shaders';

/** Additive glow blending: shaders output premultiplied colour, so ONE/ONE. */
export const ADD = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  premultipliedAlpha: true,
} as const;

export const col = (hex: string) => new THREE.Color(hex);

export function shader(vertexShader: string, fragmentShader: string, uniforms: Record<string, unknown>, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
  const u: Record<string, THREE.IUniform> = {};
  for (const k in uniforms) u[k] = { value: uniforms[k] };
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, ...extra });
}

export const glowMaterial = (color: string, intensity: number, rays = 0, seed = 0) =>
  shader(S.billboardVert, S.glowFrag, { uColor: col(color), uIntensity: intensity, uRays: rays, uTime: 0, uSeed: seed }, ADD);

export const pointsMaterial = (size: number, opacity = 1, twinkle = 0.5) =>
  shader(S.pointsVert, S.pointsFrag, { uTime: 0, uSize: size, uPixel: 1, uTwinkle: twinkle, uOpacity: opacity }, ADD);

export const lineMaterial = (color: string, opacity: number, dash = 0) =>
  shader(S.lineVert, S.lineFrag, { uColor: col(color), uDraw: 0, uTime: 0, uOpacity: opacity, uDash: dash }, ADD);

/** Shared geometries — never disposed. */
export const GEO = {
  sphere: new THREE.SphereGeometry(1, 72, 54),
  sphereLo: new THREE.SphereGeometry(1, 20, 14),
  crystal: new THREE.IcosahedronGeometry(1, 1),
  quad: new THREE.PlaneGeometry(1, 1),
  hit: new THREE.SphereGeometry(1, 12, 8),
};

/** Dispose objects created in useMemo when they're replaced or unmounted. */
export function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const obj = useMemo(factory, deps);
  useEffect(() => () => obj.dispose(), [obj]);
  return obj;
}

/** Line geometry with a 0..1 `aU` attribute along its length. */
export function lineGeometry(points: THREE.Vector3[]) {
  const g = new THREE.BufferGeometry().setFromPoints(points);
  const u = new Float32Array(points.length);
  let total = 0;
  const acc = [0];
  for (let i = 1; i < points.length; i++) acc.push((total += points[i].distanceTo(points[i - 1])));
  for (let i = 0; i < points.length; i++) u[i] = total ? acc[i] / total : 0;
  g.setAttribute('aU', new THREE.BufferAttribute(u, 1));
  return g;
}

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
