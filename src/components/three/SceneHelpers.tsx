import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isSoftwareGl } from '../../lib/webgl';

/**
 * Generates a zero-dependency procedural RoomEnvironment PMREM map once per Canvas
 * so metallic and physical PBR surfaces catch authentic studio reflections.
 */
export function StudioEnv({ intensity = 0.7 }: { intensity?: number }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    const prevEnv = scene.environment;
    const prevIntensity = scene.environmentIntensity;

    scene.environment = envTarget.texture;
    scene.environmentIntensity = intensity;

    return () => {
      scene.environment = prevEnv;
      scene.environmentIntensity = prevIntensity;
      envTarget.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);

  return null;
}

/**
 * On GPU devices, R3F runs `frameloop="always"` when active.
 * On software WebGL (headless Chromium / SwiftShader), R3F runs `frameloop="demand"`
 * and this pacer triggers a gentle ~8fps render pulse with idle breathing room so
 * the main thread, scroll, and browser automation never starve.
 */
export function SoftwareFramePacer({ active, intervalMs = 110 }: { active: boolean; intervalMs?: number }) {
  const invalidate = useThree((s) => s.invalidate);
  const soft = useMemo(isSoftwareGl, []);

  useEffect(() => {
    if (!soft || !active) return;
    invalidate();
    const id = window.setInterval(() => invalidate(), intervalMs);
    return () => window.clearInterval(id);
  }, [soft, active, intervalMs, invalidate]);

  return null;
}

/**
 * Lightweight procedural radial contact shadow disc used under hero props when
 * multi-pass ContactShadows are bypassed on software WebGL.
 */
export function RadialContactShadow({
  position = [0, -1.82, 0] as [number, number, number],
  scale = 7.5,
  opacity = 0.45,
}: {
  position?: [number, number, number];
  scale?: number;
  opacity?: number;
}) {
  const texture = useMemo(() => {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.32)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[scale, scale * 0.65]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}
