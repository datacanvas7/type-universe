import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { useStore } from '../../state/store';
import { COUNTS, type Tier } from '../../lib/quality';
import { getPreset } from '../../lib/presets';
import { Clock, CosmicDust, DistantGalaxies, NebulaSky, ShootingStars, StarField } from './Environment';
import { BurstParticles, Galaxy } from './Galaxy';
import { KeystrokeMeteors } from './Meteors';
import { BackgroundPlanets } from './BackgroundPlanets';
import { CameraController, ExportBridge, GravityController } from './Controllers';

const DOWN: Record<Tier, Tier> = { high: 'medium', medium: 'low', low: 'low' };

export default function UniverseCanvas() {
  const tier = useStore((s) => s.tier);
  const presetId = useStore((s) => s.presetId);
  const set = useStore((s) => s.set);
  const q = COUNTS[tier];
  const bloom = getPreset(presetId).bloom;

  return (
    <Canvas
      className="!fixed inset-0"
      dpr={q.dpr}
      camera={{ position: [0, 1.5, 32], fov: 50, near: 0.1, far: 2500 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={(e) => {
        if (e.type === 'click') useStore.getState().set({ focusedId: null });
      }}
      onCreated={({ gl }) => gl.setClearColor('#03040a')}
    >
      <PerformanceMonitor onDecline={() => set({ tier: DOWN[useStore.getState().tier] })} />
      <Clock />
      <NebulaSky />
      <StarField />
      <DistantGalaxies />
      <BackgroundPlanets />
      <ShootingStars />
      <CosmicDust />
      <Galaxy />
      <BurstParticles />
      <KeystrokeMeteors />
      <OrbitControls makeDefault enableDamping dampingFactor={0.06} minDistance={2.5} maxDistance={180} rotateSpeed={0.6} zoomSpeed={0.8} />
      <CameraController />
      <GravityController />
      <ExportBridge />
      {q.bloom && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.85 * bloom} luminanceThreshold={0.5} luminanceSmoothing={0.35} radius={0.72} />
          <Vignette offset={0.25} darkness={0.75} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
