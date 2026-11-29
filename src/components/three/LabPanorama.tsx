import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { stepPanoCameraPhysics, type PanoPhysicsState } from '../../lib/physics3d';
import { isSoftwareGl } from '../../lib/webgl';
import { SoftwareFramePacer } from './SceneHelpers';

export type PanoControl = PanoPhysicsState;

const SWING_AMPLITUDE = THREE.MathUtils.degToRad(70);
const IDLE_MS = 3000;

function Sphere({ onReady }: { onReady: () => void }) {
  const texture = useTexture('/csc-lab.jpg');
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  useEffect(() => onReady(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[50, 64, 42]} />
      <meshBasicMaterial map={texture} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

function CameraRig({
  control,
  swinging,
  reduced,
}: {
  control: MutableRefObject<PanoControl>;
  swinging: boolean;
  reduced: boolean;
}) {
  const { camera } = useThree();

  useEffect(() => {
    camera.rotation.order = 'YXZ';
  }, [camera]);

  useFrame((_, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const c = stepPanoCameraPhysics(control.current, {
      swinging,
      nowMs: performance.now(),
      dt: delta,
      idleMs: IDLE_MS,
      swingAmplitudeRad: SWING_AMPLITUDE,
      reduced,
    });

    cam.rotation.y = c.yaw;
    cam.rotation.x = c.pitch;
    cam.rotation.z = c.roll;

    if (Math.abs(cam.fov - c.fov) > 0.03) {
      cam.fov = c.fov;
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

export default function LabPanorama({
  control,
  swinging,
  active,
  reduced = false,
  onReady,
}: {
  control: MutableRefObject<PanoControl>;
  swinging: boolean;
  active: boolean;
  reduced?: boolean;
  onReady: () => void;
}) {
  const ready = useRef(onReady);
  ready.current = onReady;
  const soft = useMemo(isSoftwareGl, []);

  return (
    <Canvas
      dpr={soft ? 1 : [1, 1.5]}
      camera={{ position: [0, 0, 0.01], fov: 74 }}
      frameloop={soft ? 'demand' : active ? 'always' : 'never'}
      gl={{ antialias: !soft, powerPreference: 'high-performance' }}
    >
      <SoftwareFramePacer active={active} intervalMs={115} />
      <Suspense fallback={null}>
        <Sphere onReady={() => ready.current()} />
      </Suspense>
      <CameraRig control={control} swinging={swinging} reduced={reduced} />
    </Canvas>
  );
}
