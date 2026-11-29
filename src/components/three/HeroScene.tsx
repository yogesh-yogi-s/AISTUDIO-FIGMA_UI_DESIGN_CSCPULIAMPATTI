import { Suspense, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import type { Theme } from '../../theme/ThemeProvider';
import {
  applyTileImpulse,
  computeHeroCameraRig,
  expDamp,
  stepFloatingTilesPhysics,
  stepSpring,
  type FloatingTileBody,
  type SpringState,
} from '../../lib/physics3d';
import { isSoftwareGl } from '../../lib/webgl';
import { RadialContactShadow, SoftwareFramePacer, StudioEnv } from './SceneHelpers';

const FONT = '/fonts/manrope-800.woff';
const MONO = '/fonts/dmmono-500.woff';

const _lookTarget = new THREE.Vector3();

function CodeLines({ isDark }: { isDark: boolean }) {
  const caret = useRef<THREE.Mesh>(null);
  const lines = useMemo(
    () => [
      [0.18, 0.5, isDark ? '#7aa0ff' : '#6e92ff'], [0.62, 0.28, '#e8eaf0'],
      [0.3, 0.42, '#f2b441'], [0.84, 0.22, '#e8eaf0'],
      [0.3, 0.7, '#e8eaf0'],
      [0.42, 0.36, isDark ? '#7aa0ff' : '#6e92ff'], [0.86, 0.3, '#f2b441'],
      [0.42, 0.55, '#e8eaf0'],
      [0.18, 0.24, isDark ? '#7aa0ff' : '#6e92ff'],
    ] as const,
    [isDark],
  );
  const rows = [0, 0, 1, 1, 2, 3, 3, 4, 5];

  useFrame(({ clock }) => {
    if (caret.current) caret.current.visible = Math.sin(clock.elapsedTime * 6) > 0;
  });

  return (
    <group position={[-0.78, 0.36, 0.052]}>
      {lines.map(([x, w, color], i) => (
        <mesh key={i} position={[x + w / 2, -rows[i] * 0.13, 0]}>
          <planeGeometry args={[w, 0.045]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={color === '#e8eaf0' ? (isDark ? 0.72 : 0.58) : 0.98}
            toneMapped={false}
          />
        </mesh>
      ))}
      <mesh ref={caret} position={[0.45, -5 * 0.13, 0]}>
        <planeGeometry args={[0.035, 0.08]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <Suspense fallback={null}>
        <Text font={MONO} fontSize={0.055} color={isDark ? '#a5b2cc' : '#8b92a3'} anchorX="left" position={[0.02, 0.17, 0]}>
          csc / puliampatti / learn.py
        </Text>
      </Suspense>
    </group>
  );
}

interface TileSpec {
  id: string;
  anchor: [number, number, number];
  glyph: string;
  bgDark: string;
  inkDark: string;
  bgLight: string;
  inkLight: string;
  baseRotY: number;
  speed: number;
  phase: number;
}

// All floating tiles positioned cleanly around the right & top of the monitor with clear screen-space separation
const TILE_SPECS: TileSpec[] = [
  {
    id: 'code',
    anchor: [1.74, 1.02, 0.24],
    glyph: '</>',
    bgDark: '#2254f4',
    inkDark: '#ffffff',
    bgLight: '#2254f4',
    inkLight: '#ffffff',
    baseRotY: -0.32,
    speed: 1.55,
    phase: 0,
  },
  {
    id: 'fx',
    anchor: [0.84, 1.62, -0.18],
    glyph: 'fx',
    bgDark: '#f2b441',
    inkDark: '#14161b',
    bgLight: '#f2b441',
    inkLight: '#15171c',
    baseRotY: 0.22,
    speed: 1.32,
    phase: 1.4,
  },
  {
    id: 'ai',
    anchor: [-0.42, 1.56, -0.52],
    glyph: 'AI',
    bgDark: '#ece8df',
    inkDark: '#14161b',
    bgLight: '#15171c',
    inkLight: '#ffffff',
    baseRotY: 0.14,
    speed: 1.85,
    phase: 2.7,
  },
  {
    id: 'braces',
    anchor: [2.04, 0.08, 0.72],
    glyph: '{ }',
    bgDark: '#1b1f2a',
    inkDark: '#5b84ff',
    bgLight: '#ffffff',
    inkLight: '#2254f4',
    baseRotY: -0.46,
    speed: 1.12,
    phase: 4.1,
  },
];

function PhysicsTiles({ isDark, reduced }: { isDark: boolean; reduced: boolean }) {
  const meshRefs = useRef<(THREE.Group | null)[]>([]);
  const bodiesRef = useRef<FloatingTileBody[]>(
    TILE_SPECS.map((t) => ({
      id: t.id,
      anchor: { x: t.anchor[0], y: t.anchor[1], z: t.anchor[2] },
      pos: { x: t.anchor[0], y: t.anchor[1], z: t.anchor[2] },
      vel: { x: 0, y: 0, z: 0 },
      rot: { x: 0.08, y: 0, z: 0.04 },
      angVel: { x: 0, y: 0, z: 0 },
      radius: 0.48,
      phase: t.phase,
      speed: t.speed,
    })),
  );

  useFrame((state, delta) => {
    const pointerLocal = {
      x: state.pointer.x * 2.2,
      y: state.pointer.y * 1.6 + 0.5,
      active: Math.abs(state.pointer.x) + Math.abs(state.pointer.y) > 0.01,
    };

    stepFloatingTilesPhysics(
      bodiesRef.current,
      state.clock.elapsedTime,
      delta,
      pointerLocal,
      reduced,
    );

    for (let i = 0; i < bodiesRef.current.length; i++) {
      const g = meshRefs.current[i];
      const b = bodiesRef.current[i];
      const spec = TILE_SPECS[i];
      if (!g) continue;
      g.position.set(b.pos.x, b.pos.y, b.pos.z);
      g.rotation.set(b.rot.x, spec.baseRotY + b.rot.y, b.rot.z);
    }
  });

  const kickTile = (idx: number, strong: boolean) => {
    const body = bodiesRef.current[idx];
    if (!body || reduced) return;
    applyTileImpulse(
      body,
      {
        x: (idx % 2 === 0 ? 1 : -1) * (strong ? 1.15 : 0.45),
        y: strong ? 2.1 : 0.75,
        z: strong ? 0.65 : 0.25,
      },
      {
        x: strong ? 2.4 : 0.6,
        y: (idx % 2 === 0 ? 1 : -1) * (strong ? 4.2 : 1.1),
        z: strong ? 0.8 : 0.2,
      },
    );
  };

  return (
    <group>
      {TILE_SPECS.map((spec, idx) => {
        const bg = isDark ? spec.bgDark : spec.bgLight;
        const ink = isDark ? spec.inkDark : spec.inkLight;
        return (
          <group
            key={spec.id}
            ref={(el) => { meshRefs.current[idx] = el; }}
            position={spec.anchor}
            rotation={[0.08, spec.baseRotY, 0.04]}
            onPointerOver={(e) => {
              e.stopPropagation();
              kickTile(idx, false);
            }}
            onClick={(e) => {
              e.stopPropagation();
              kickTile(idx, true);
            }}
          >
            <RoundedBox args={[0.62, 0.62, 0.14]} radius={0.08} smoothness={4}>
              <meshStandardMaterial
                color={bg}
                roughness={spec.id === 'braces' && isDark ? 0.3 : 0.42}
                metalness={spec.id === 'braces' && isDark ? 0.35 : 0.12}
              />
            </RoundedBox>
            <Suspense fallback={null}>
              <Text font={FONT} fontSize={spec.glyph.length > 2 ? 0.2 : 0.26} color={ink} position={[0, 0, 0.075]}>
                {spec.glyph}
              </Text>
            </Suspense>
          </group>
        );
      })}
    </group>
  );
}

function HeroCameraRig({ progress, reduced }: { progress: MutableRefObject<number>; reduced: boolean }) {
  const { camera, viewport } = useThree();
  const wide = viewport.aspect > 1.15;

  useFrame((state, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const rig = computeHeroCameraRig({
      pointerX: state.pointer.x,
      pointerY: state.pointer.y,
      scrollProgress: progress.current,
      elapsed: state.clock.elapsedTime,
      wide,
      reduced,
    });

    cam.position.x = expDamp(cam.position.x, rig.pos.x, 3.6, delta);
    cam.position.y = expDamp(cam.position.y, rig.pos.y, 3.6, delta);
    cam.position.z = expDamp(cam.position.z, rig.pos.z, 3.6, delta);

    _lookTarget.x = expDamp(_lookTarget.x, rig.lookAt.x, 4.2, delta);
    _lookTarget.y = expDamp(_lookTarget.y, rig.lookAt.y, 4.2, delta);
    _lookTarget.z = expDamp(_lookTarget.z, rig.lookAt.z, 4.2, delta);
    cam.lookAt(_lookTarget);

    if (Math.abs(cam.fov - rig.fov) > 0.02) {
      cam.fov = expDamp(cam.fov, rig.fov, 3.2, delta);
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

function Desk({ progress, reduced, theme }: { progress: MutableRefObject<number>; reduced: boolean; theme: Theme }) {
  const group = useRef<THREE.Group>(null);
  const keyRefs = useRef<(THREE.Mesh | null)[]>([]);
  const { viewport } = useThree();
  const wide = viewport.aspect > 1.15;
  const isDark = theme === 'dark';
  const soft = useMemo(isSoftwareGl, []);

  // Second-order springs for weighty desk tilt & bounce recoil
  const rotYSpring = useRef<SpringState>({ value: -0.52, velocity: 0 });
  const rotXSpring = useRef<SpringState>({ value: 0.2, velocity: 0 });
  const bounceSpring = useRef<SpringState>({ value: 0, velocity: 0 });

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const p = reduced ? 0 : progress.current;

    const scale = wide
      ? Math.min(0.95, viewport.width / 10.5)
      : Math.min(0.76, Math.max(0.46, viewport.width / 5.7));
    const targetX = wide ? viewport.width * 0.27 : 0;
    const targetY = (wide ? -0.34 : -viewport.height * 0.31) - p * 1.35;

    rotYSpring.current = stepSpring(
      rotYSpring.current,
      -0.52 + (reduced ? 0 : state.pointer.x * 0.24 + p * 0.85),
      { stiffness: 52, damping: 12 },
      delta,
    );
    rotXSpring.current = stepSpring(
      rotXSpring.current,
      0.2 - (reduced ? 0 : state.pointer.y * 0.1 - p * 0.18),
      { stiffness: 52, damping: 12 },
      delta,
    );
    bounceSpring.current = stepSpring(
      bounceSpring.current,
      0,
      { stiffness: 160, damping: 14 },
      delta,
    );

    g.position.x = expDamp(g.position.x, targetX, 4.5, delta);
    g.position.y = expDamp(g.position.y, targetY + bounceSpring.current.value, 4.5, delta);
    g.scale.setScalar(expDamp(g.scale.x, scale * (1 - p * 0.14), 4.5, delta));
    g.rotation.y = rotYSpring.current.value;
    g.rotation.x = rotXSpring.current.value;

    // Subtle mechanical keyboard typing wave physics
    if (!reduced) {
      const t = state.clock.elapsedTime * 3.8;
      for (let i = 0; i < keyRefs.current.length; i++) {
        const mesh = keyRefs.current[i];
        if (!mesh) continue;
        const press = Math.max(0, Math.sin(t + i * 0.72) - 0.86) * 0.11;
        mesh.position.y = 0.035 - press;
      }
    }
  });

  const keys = useMemo(() => Array.from({ length: 33 }, (_, i) => [(i % 11) - 5, Math.floor(i / 11) - 1]), []);

  const deskColor = isDark ? '#1d2029' : '#e6dfd2';
  const legColor = isDark ? '#12151d' : '#2a2d35';
  const bezelColor = isDark ? '#0c0e13' : '#1b1e26';
  const screenBg = isDark ? '#080d1a' : '#0e121c';
  const keyboardBody = isDark ? '#161923' : '#d3d6dc';
  const keyColor = isDark ? '#e6e1d6' : '#3b414c';
  const keyAccent = isDark ? '#5b84ff' : '#2254f4';
  const mugColor = isDark ? '#ece8df' : '#15171c';

  return (
    <group
      ref={group}
      position={[wide ? viewport.width * 0.27 : 0, wide ? -0.34 : -viewport.height * 0.31, 0]}
      rotation={[0.2, -0.52, 0]}
      onClick={() => {
        if (!reduced) bounceSpring.current.velocity -= 1.2;
      }}
    >
      {/* desk top */}
      <RoundedBox args={[3.6, 0.14, 1.8]} radius={0.05} position={[0, -0.62, 0]}>
        <meshStandardMaterial color={deskColor} roughness={isDark ? 0.55 : 0.7} metalness={isDark ? 0.18 : 0.04} />
      </RoundedBox>

      {/* subtle cobalt rim accent strip along rear desk edge in dark mode */}
      {isDark && (
        <mesh position={[0, -0.62, -0.905]}>
          <boxGeometry args={[3.45, 0.032, 0.015]} />
          <meshBasicMaterial color="#5b84ff" toneMapped={false} />
        </mesh>
      )}

      {/* legs */}
      {[[-1.65, -0.75], [1.65, -0.75], [-1.65, 0.75], [1.65, 0.75]].map(([x, z], i) => (
        <mesh key={i} position={[x, -1.25, z]}>
          <boxGeometry args={[0.08, 1.1, 0.08]} />
          <meshStandardMaterial color={legColor} roughness={0.45} metalness={0.35} />
        </mesh>
      ))}

      {/* monitor */}
      <group position={[0.15, 0.32, -0.35]}>
        <RoundedBox args={[1.95, 1.22, 0.09]} radius={0.05}>
          <meshStandardMaterial color={bezelColor} roughness={0.28} metalness={0.32} />
        </RoundedBox>
        <mesh position={[0, 0.02, 0.047]}>
          <planeGeometry args={[1.8, 1.04]} />
          <meshStandardMaterial
            color={screenBg}
            emissive={isDark ? '#0e224e' : '#0b1020'}
            emissiveIntensity={isDark ? 0.44 : 0.25}
            roughness={0.22}
          />
        </mesh>
        <CodeLines isDark={isDark} />
        <mesh position={[0, -0.78, -0.02]}>
          <cylinderGeometry args={[0.05, 0.07, 0.42, 24]} />
          <meshStandardMaterial color={isDark ? '#2a303e' : '#3a404b'} metalness={0.65} roughness={0.25} />
        </mesh>
        <mesh position={[0, -0.98, 0]}>
          <cylinderGeometry args={[0.36, 0.4, 0.04, 40]} />
          <meshStandardMaterial color={isDark ? '#202531' : '#2c313b'} metalness={0.55} roughness={0.3} />
        </mesh>
      </group>

      {/* keyboard with wave-physics keys */}
      <group position={[0.15, -0.53, 0.42]} rotation={[0.04, 0, 0]}>
        <RoundedBox args={[1.25, 0.05, 0.42]} radius={0.02}>
          <meshStandardMaterial color={keyboardBody} roughness={0.45} metalness={isDark ? 0.25 : 0.08} />
        </RoundedBox>
        {keys.map(([x, z], i) => (
          <mesh
            key={i}
            ref={(el) => { keyRefs.current[i] = el; }}
            position={[x * 0.105, 0.035, z * 0.115]}
          >
            <boxGeometry args={[0.085, 0.025, 0.09]} />
            <meshStandardMaterial color={i === 16 ? keyAccent : keyColor} roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* book stack */}
      <group position={[-1.3, -0.55, 0.15]} rotation={[0, 0.3, 0]}>
        {[['#2254f4', 0.16, 0], ['#f2b441', 0.13, 0.12], ['#efe9dc', 0.18, -0.08]].map(([color, h, r], i, arr) => {
          const y = arr.slice(0, i).reduce((s, b) => s + (b[1] as number), 0) + (h as number) / 2;
          return (
            <RoundedBox key={i} args={[0.9, h as number, 0.62]} radius={0.02} position={[0, y, 0]} rotation={[0, r as number, 0]}>
              <meshStandardMaterial color={color as string} roughness={0.62} />
            </RoundedBox>
          );
        })}
      </group>

      {/* mug */}
      <group position={[1.35, -0.4, 0.35]}>
        <mesh>
          <cylinderGeometry args={[0.13, 0.11, 0.3, 28]} />
          <meshStandardMaterial color={mugColor} roughness={0.35} />
        </mesh>
        <mesh position={[0.14, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.07, 0.02, 12, 22]} />
          <meshStandardMaterial color={mugColor} roughness={0.35} />
        </mesh>
      </group>

      {/* physics-driven floating tiles */}
      <PhysicsTiles isDark={isDark} reduced={reduced} />

      {/* under-desk cobalt accent light in dark mode */}
      {isDark && <pointLight position={[0.2, -1.2, 0.4]} intensity={5.5} distance={6} color="#5b84ff" />}

      {/* contact shadow grounding */}
      {soft ? (
        <RadialContactShadow position={[0, -1.82, 0]} scale={7.5} opacity={isDark ? 0.55 : 0.32} />
      ) : (
        <ContactShadows position={[0, -1.82, 0]} opacity={isDark ? 0.55 : 0.35} scale={9} blur={2.6} far={3} />
      )}
    </group>
  );
}

export default function HeroScene({ progress, reduced, active, theme }: {
  progress: MutableRefObject<number>;
  reduced: boolean;
  active: boolean;
  theme: Theme;
}) {
  const isDark = theme === 'dark';
  const soft = useMemo(isSoftwareGl, []);

  return (
    <Canvas
      dpr={soft ? 1 : [1, 1.5]}
      camera={{ position: [0, 1.08, 7.35], fov: 33.5 }}
      frameloop={soft ? 'demand' : active ? 'always' : 'never'}
      gl={{
        antialias: !soft,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: isDark ? 1.08 : 1.05,
      }}
    >
      <StudioEnv intensity={isDark ? 0.55 : 0.72} />
      <SoftwareFramePacer active={active} intervalMs={115} />
      <ambientLight intensity={isDark ? 0.36 : 0.82} />
      <hemisphereLight
        args={isDark ? ['#93b2ff', '#0b0d14', 0.55] : ['#ffffff', '#c9c2b4', 0.65]}
      />
      <directionalLight
        position={[4, 6, 4]}
        intensity={isDark ? 1.45 : 1.6}
        color={isDark ? '#eef3ff' : '#fff7eb'}
      />
      <directionalLight
        position={[-5, 2.5, -2.5]}
        intensity={isDark ? 1.35 : 0.55}
        color={isDark ? '#5b84ff' : '#9fb4ff'}
      />
      <HeroCameraRig progress={progress} reduced={reduced} />
      <Desk progress={progress} reduced={reduced} theme={theme} />
    </Canvas>
  );
}
