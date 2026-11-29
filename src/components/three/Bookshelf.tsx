import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import type { Course, CourseCategory } from '../../data/courses';
import { categories, hoursOf } from '../../data/site';
import type { Theme } from '../../theme/ThemeProvider';
import {
  computeBookshelfCameraRig,
  computeNeighborLean,
  expDamp,
  stepSpring,
  type SpringState,
  type Vec3,
} from '../../lib/physics3d';
import { isSoftwareGl } from '../../lib/webgl';
import { SoftwareFramePacer, StudioEnv } from './SceneHelpers';

const FONT = '/fonts/manrope-800.woff';
const FONT_REG = '/fonts/manrope-600.woff';
const _shelfLook = new THREE.Vector3(0, 0.12, 0);

const SHELF_W = 4.6;
const SHELF_GAP = 1.42;
const DEPTH = 0.78;

export type ShelfRow = { label: string; courses: Course[] };

type Slot = {
  course: Course;
  x: number;
  y: number;
  w: number;
  h: number;
  tilt: number;
  index: number;
  rowIndex: number;
  indexInRow: number;
};

function layout(rows: ShelfRow[]) {
  const slots: Slot[] = [];
  let index = 0;
  rows.forEach((row, r) => {
    const baseY = ((rows.length - 1) / 2 - r) * SHELF_GAP - 0.55;
    const widths = row.courses.map((c) => 0.26 + ((hoursOf(c) - 75) / 375) * 0.2);
    const gap = 0.025;
    const total = widths.reduce((s, w) => s + w + gap, 0);
    let x = -total / 2;
    row.courses.forEach((course, i) => {
      const w = widths[i];
      const h = 0.92 + ((hoursOf(course) % 7) / 7) * 0.2 + (hoursOf(course) >= 225 ? 0.06 : 0);
      // lean the last book on each shelf against its neighbour for a lived-in look
      const tilt = i === row.courses.length - 1 && row.courses.length > 2 ? -0.16 : 0;
      slots.push({
        course,
        x: x + w / 2 + (tilt ? 0.08 : 0),
        y: baseY + h / 2,
        w,
        h,
        tilt,
        index: index++,
        rowIndex: r,
        indexInRow: i,
      });
      x += w + gap;
    });
  });
  return slots;
}

function Book({
  slot,
  hovered,
  selected,
  dimmed,
  anySelected,
  isDark,
  neighborTilt,
  onHover,
  onSelect,
}: {
  slot: Slot;
  hovered: boolean;
  selected: boolean;
  dimmed: boolean;
  anySelected: boolean;
  isDark: boolean;
  neighborTilt: number;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const cat = categories[slot.course.category as CourseCategory];
  const color = useMemo(
    () => new THREE.Color(cat.color).offsetHSL(0, 0, ((slot.index % 3) - 1) * 0.035),
    [cat.color, slot.index],
  );
  const dimTarget = useMemo(
    () => color.clone().lerp(new THREE.Color(isDark ? '#141722' : '#2a1d16'), isDark ? 0.72 : 0.6),
    [color, isDark],
  );
  const { viewport } = useThree();

  // Spring physics states for tactile book pull-out & neighbor lean
  const posX = useRef<SpringState>({ value: slot.x, velocity: 0 });
  const posY = useRef<SpringState>({ value: slot.y, velocity: 0 });
  const posZ = useRef<SpringState>({ value: 0, velocity: 0 });
  const rotY = useRef<SpringState>({ value: 0, velocity: 0 });
  const rotZ = useRef<SpringState>({ value: slot.tilt, velocity: 0 });

  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const pulled = selected;
    const tx = pulled ? (viewport.aspect > 1 ? -0.92 : 0) : slot.x;
    const ty = pulled
      ? (viewport.aspect > 1 ? 0.1 : 0.55)
      : slot.y + (hovered && !anySelected ? 0.15 : 0);
    const tz = pulled ? 1.92 : hovered && !anySelected ? 0.18 : 0;
    const ry = pulled ? -Math.PI / 2 + 0.34 : hovered && !anySelected ? -0.14 : 0;
    const rz = pulled ? 0.04 : neighborTilt;

    const pullCfg = pulled
      ? { stiffness: 115, damping: 16 }
      : { stiffness: 155, damping: 19 };
    const tiltCfg = { stiffness: 130, damping: 15 };

    posX.current = stepSpring(posX.current, tx, pullCfg, delta);
    posY.current = stepSpring(posY.current, ty, pullCfg, delta);
    posZ.current = stepSpring(posZ.current, tz, pullCfg, delta);
    rotY.current = stepSpring(rotY.current, ry, pullCfg, delta);
    rotZ.current = stepSpring(rotZ.current, rz, tiltCfg, delta);

    g.position.set(posX.current.value, posY.current.value, posZ.current.value);
    g.rotation.y = rotY.current.value;
    g.rotation.z = rotZ.current.value;

    if (mat.current) {
      mat.current.color.lerp(dimmed ? dimTarget : color, 1 - Math.exp(-8 * delta));
    }
  });

  const shortTitle = slot.course.title
    .replace(/^(Honours |Advanced |Certificate Course in |Diploma in )+/g, '')
    .replace(/Diploma in /, '')
    .replace(/ - Certified Computer Accountant \(CCA\)/, '');

  return (
    <group
      ref={ref}
      position={[slot.x, slot.y, 0]}
      rotation={[0, 0, slot.tilt]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onHover(slot.course.id);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(slot.course.id);
      }}
    >
      <RoundedBox args={[slot.w, slot.h, DEPTH]} radius={0.018} smoothness={3}>
        <meshStandardMaterial ref={mat} color={color} roughness={0.5} metalness={0.06} />
      </RoundedBox>
      {/* spine bands */}
      {[slot.h / 2 - 0.09, -slot.h / 2 + 0.09].map((y) => (
        <mesh key={y} position={[0, y, DEPTH / 2 + 0.002]}>
          <planeGeometry args={[slot.w * 0.92, 0.018]} />
          <meshBasicMaterial color={cat.ink} transparent opacity={0.55} />
        </mesh>
      ))}
      <Text
        font={FONT}
        fontSize={Math.min(0.1, slot.w * 0.36)}
        color={cat.ink}
        rotation={[0, 0, Math.PI / 2]}
        position={[slot.w * 0.16, slot.h * 0.18, DEPTH / 2 + 0.003]}
        anchorX="center"
        anchorY="middle"
      >
        {slot.course.code}
      </Text>
      <Text
        font={FONT_REG}
        fontSize={0.052}
        maxWidth={slot.h * 0.5}
        color={cat.ink}
        rotation={[0, 0, Math.PI / 2]}
        position={[-slot.w * 0.17, -slot.h * 0.12, DEPTH / 2 + 0.003]}
        anchorX="center"
        anchorY="middle"
        lineHeight={1.05}
        textAlign="center"
        fillOpacity={0.8}
      >
        {shortTitle}
      </Text>
      {/* front cover, visible once the book is pulled out */}
      <group position={[slot.w / 2 + 0.003, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Text
          font={FONT}
          fontSize={0.075}
          maxWidth={DEPTH * 0.8}
          color={cat.ink}
          anchorX="left"
          anchorY="top"
          position={[-DEPTH * 0.4, slot.h * 0.4, 0]}
          lineHeight={1.1}
        >
          {slot.course.title}
        </Text>
        <Text
          font={FONT}
          fontSize={0.16}
          color={cat.ink}
          anchorX="left"
          anchorY="bottom"
          position={[-DEPTH * 0.4, -slot.h * 0.4, 0]}
        >
          {slot.course.code}
        </Text>
      </group>
    </group>
  );
}

function Case({ rows, isDark }: { rows: number; isDark: boolean }) {
  const wood = isDark ? '#3a2c26' : '#7a4f33';
  const back = isDark ? '#11141d' : '#2b1d15';
  const boardY = (i: number) => ((rows - 1) / 2 - i) * SHELF_GAP - 0.55 - 0.04;
  const top = boardY(-1);
  const bottom = boardY(rows - 1);
  const height = top - bottom + 0.08;
  const centerY = (top + bottom) / 2;

  return (
    <group position={[0, 0, -0.02]}>
      <mesh position={[0, centerY, -DEPTH / 2 - 0.06]}>
        <boxGeometry args={[SHELF_W + 0.3, height, 0.06]} />
        <meshStandardMaterial color={back} roughness={0.88} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (SHELF_W / 2 + 0.1), centerY, 0]}>
          <boxGeometry args={[0.12, height, DEPTH + 0.12]} />
          <meshStandardMaterial color={wood} roughness={0.72} metalness={isDark ? 0.12 : 0.04} />
        </mesh>
      ))}
      {Array.from({ length: rows + 1 }, (_, i) => (
        <mesh key={i} position={[0, boardY(i - 1), 0]}>
          <boxGeometry args={[SHELF_W + 0.32, 0.08, DEPTH + 0.14]} />
          <meshStandardMaterial color={wood} roughness={0.72} metalness={isDark ? 0.12 : 0.04} />
        </mesh>
      ))}
    </group>
  );
}

function ShelfCameraRig({
  fitHeight,
  selectedPos,
  hoveredPos,
  reduced,
}: {
  fitHeight: number;
  selectedPos: Vec3 | null;
  hoveredPos: Vec3 | null;
  reduced: boolean;
}) {
  const { camera, size } = useThree();

  useFrame((state, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const rig = computeBookshelfCameraRig({
      aspect,
      fitHeight,
      shelfWidth: SHELF_W,
      fovDeg: 32,
      pointerX: state.pointer.x,
      pointerY: state.pointer.y,
      selectedBookPos: selectedPos,
      hoveredBookPos: hoveredPos,
      reduced,
    });

    cam.position.x = expDamp(cam.position.x, rig.pos.x, 3.8, delta);
    cam.position.y = expDamp(cam.position.y, rig.pos.y, 3.8, delta);
    cam.position.z = expDamp(cam.position.z, rig.pos.z, 3.8, delta);

    _shelfLook.x = expDamp(_shelfLook.x, rig.lookAt.x, 4.2, delta);
    _shelfLook.y = expDamp(_shelfLook.y, rig.lookAt.y, 4.2, delta);
    _shelfLook.z = expDamp(_shelfLook.z, rig.lookAt.z, 4.2, delta);
    cam.lookAt(_shelfLook);

    if (Math.abs(cam.fov - rig.fov) > 0.02) {
      cam.fov = expDamp(cam.fov, rig.fov, 3.6, delta);
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

export default function Bookshelf({
  rows,
  hoveredId,
  selectedId,
  highlight,
  active,
  theme,
  reduced = false,
  onHover,
  onSelect,
}: {
  rows: ShelfRow[];
  hoveredId: string | null;
  selectedId: string | null;
  highlight: CourseCategory | 'all';
  active: boolean;
  theme: Theme;
  reduced?: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
}) {
  const slots = useMemo(() => layout(rows), [rows]);
  const fitHeight = rows.length * SHELF_GAP + 0.6;
  const isDark = theme === 'dark';
  const soft = useMemo(isSoftwareGl, []);

  const selectedSlot = useMemo(() => slots.find((s) => s.course.id === selectedId) ?? null, [slots, selectedId]);
  const hoveredSlot = useMemo(() => slots.find((s) => s.course.id === hoveredId) ?? null, [slots, hoveredId]);

  const selectedPos = useMemo<Vec3 | null>(
    () => (selectedSlot ? { x: selectedSlot.x, y: selectedSlot.y, z: 1.92 } : null),
    [selectedSlot],
  );
  const hoveredPos = useMemo<Vec3 | null>(
    () => (hoveredSlot ? { x: hoveredSlot.x, y: hoveredSlot.y, z: 0 } : null),
    [hoveredSlot],
  );

  return (
    <Canvas
      dpr={soft ? 1 : [1, 1.5]}
      camera={{ position: [0, 0.15, 7], fov: 32 }}
      frameloop={soft ? 'demand' : active ? 'always' : 'never'}
      onPointerMissed={() => onSelect(null)}
      gl={{
        antialias: !soft,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: isDark ? 1.06 : 1.04,
      }}
      style={{ cursor: hoveredId ? 'pointer' : 'grab' }}
    >
      <StudioEnv intensity={isDark ? 0.45 : 0.65} />
      <SoftwareFramePacer active={active} intervalMs={115} />
      <ambientLight intensity={isDark ? 0.35 : 0.72} />
      <hemisphereLight args={isDark ? ['#86a4ff', '#10121b', 0.48] : ['#fff8ee', '#b7a690', 0.5]} />
      <spotLight
        position={[0, 5.2, 5.2]}
        angle={0.62}
        penumbra={0.85}
        intensity={isDark ? 55 : 62}
        color={isDark ? '#ffe7c4' : '#fff3df'}
      />
      <pointLight position={[-3.2, 1.2, 3.2]} intensity={isDark ? 12 : 8} color={isDark ? '#5b84ff' : '#9fb4ff'} />
      {isDark && <pointLight position={[3.2, -1.5, 2.5]} intensity={6} color="#f2b441" />}
      <ShelfCameraRig
        fitHeight={fitHeight}
        selectedPos={selectedPos}
        hoveredPos={hoveredPos}
        reduced={reduced}
      />
      <Suspense fallback={null}>
        <Case rows={rows.length} isDark={isDark} />
        {slots.map((slot) => (
          <Book
            key={slot.course.id}
            slot={slot}
            hovered={hoveredId === slot.course.id}
            selected={selectedId === slot.course.id}
            anySelected={!!selectedId}
            isDark={isDark}
            neighborTilt={computeNeighborLean(
              slot.rowIndex,
              slot.indexInRow,
              selectedSlot ? selectedSlot.rowIndex : null,
              selectedSlot ? selectedSlot.indexInRow : null,
              slot.tilt,
            )}
            dimmed={
              (highlight !== 'all' && slot.course.category !== highlight) ||
              (!!selectedId && selectedId !== slot.course.id)
            }
            onHover={onHover}
            onSelect={(id) => onSelect(selectedId === id ? null : id)}
          />
        ))}
      </Suspense>
    </Canvas>
  );
}
