/**
 * Pure 3D scene physics & camera rig kinematics.
 * Zero-allocation friendly math for Hero workstation, Bookshelf, and 360° Lab.
 */

export interface SpringState {
  value: number;
  velocity: number;
}

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FloatingTileBody {
  id: string;
  anchor: Vec3;
  pos: Vec3;
  vel: Vec3;
  rot: Vec3;
  angVel: Vec3;
  radius: number;
  phase: number;
  speed: number;
}

export interface HeroCameraRigTarget {
  pos: Vec3;
  lookAt: Vec3;
  fov: number;
}

export interface BookshelfCameraRigTarget {
  pos: Vec3;
  lookAt: Vec3;
  fov: number;
}

export interface PanoPhysicsState {
  yaw: number;
  pitch: number;
  vYaw: number;
  vPitch: number;
  fov: number;
  roll: number;
  dragging: boolean;
  lastInput: number;
  swingBase: number;
  swingT: number;
  resumed: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = clamp(dt, 0, 0.05);
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

/**
 * Semi-implicit Euler second-order damped harmonic spring step.
 * Clamps dt to prevent numerical instability on tab-switch spikes.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  config: SpringConfig,
  dt: number,
): SpringState {
  const safeDt = clamp(dt, 0, 0.05);
  const mass = config.mass ?? 1;
  const displacement = state.value - target;
  const force = -config.stiffness * displacement - config.damping * state.velocity;
  const accel = force / mass;
  const nextVelocity = state.velocity + accel * safeDt;
  const nextValue = state.value + nextVelocity * safeDt;
  return { value: nextValue, velocity: nextVelocity };
}

/**
 * Applies an instantaneous velocity impulse to a floating rigid body (e.g. on click or hover push).
 */
export function applyTileImpulse(
  body: FloatingTileBody,
  impulse: Vec3,
  torque: Vec3 = { x: 0, y: 0, z: 0 },
): void {
  body.vel.x += impulse.x;
  body.vel.y += impulse.y;
  body.vel.z += impulse.z;
  body.angVel.x += torque.x;
  body.angVel.y += torque.y;
  body.angVel.z += torque.z;
}

/**
 * Steps floating tile bodies with:
 * 1. Soft harmonic tether back to each tile's bobbing equilibrium anchor
 * 2. Pointer magnetic repulsion field in local scene space
 * 3. Pairwise elastic sphere-sphere collision avoidance
 * 4. Angular spring stabilization + drag
 */
export function stepFloatingTilesPhysics(
  bodies: FloatingTileBody[],
  elapsed: number,
  dt: number,
  pointerLocal: { x: number; y: number; active: boolean },
  reduced: boolean,
): void {
  const safeDt = clamp(dt, 0, 0.04);
  const stiffness = 14.0;
  const linearDamping = 4.2;
  const angularStiffness = 10.0;
  const angularDamping = 3.8;

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const bobY = reduced ? 0 : Math.sin(elapsed * b.speed + b.phase) * 0.14;
    const bobX = reduced ? 0 : Math.cos(elapsed * b.speed * 0.65 + b.phase) * 0.05;
    const targetX = b.anchor.x + bobX;
    const targetY = b.anchor.y + bobY;
    const targetZ = b.anchor.z;

    // Harmonic spring restoring force toward bobbing anchor
    let fx = (targetX - b.pos.x) * stiffness - b.vel.x * linearDamping;
    let fy = (targetY - b.pos.y) * stiffness - b.vel.y * linearDamping;
    let fz = (targetZ - b.pos.z) * stiffness - b.vel.z * linearDamping;

    // Pointer repulsion / wake field
    if (pointerLocal.active && !reduced) {
      const dx = b.pos.x - pointerLocal.x;
      const dy = b.pos.y - pointerLocal.y;
      const distSq = dx * dx + dy * dy;
      const influenceRadius = 1.65;
      if (distSq < influenceRadius * influenceRadius && distSq > 0.0004) {
        const dist = Math.sqrt(distSq);
        const strength = (1 - dist / influenceRadius) * 4.6;
        fx += (dx / dist) * strength;
        fy += (dy / dist) * strength;
        fz += strength * 0.25;
        b.angVel.y += (dx / dist) * strength * 0.18 * safeDt;
        b.angVel.x -= (dy / dist) * strength * 0.14 * safeDt;
      }
    }

    b.vel.x += fx * safeDt;
    b.vel.y += fy * safeDt;
    b.vel.z += fz * safeDt;
  }

  // Pairwise soft-body elastic collision resolution
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      const dx = b.pos.x - a.pos.x;
      const dy = b.pos.y - a.pos.y;
      const dz = b.pos.z - a.pos.z;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        const push = overlap * 18 * safeDt;
        a.vel.x -= nx * push;
        a.vel.y -= ny * push;
        a.vel.z -= nz * push;
        b.vel.x += nx * push;
        b.vel.y += ny * push;
        b.vel.z += nz * push;
      }
    }
  }

  // Integrate positions and gentle rotational harmonics
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    b.pos.x += b.vel.x * safeDt;
    b.pos.y += b.vel.y * safeDt;
    b.pos.z += b.vel.z * safeDt;

    const targetRx = reduced ? 0.08 : 0.08 + Math.sin(elapsed * b.speed * 0.7 + b.phase) * 0.08;
    const targetRz = reduced ? 0.04 : 0.04 + Math.cos(elapsed * b.speed * 0.5 + b.phase) * 0.06;

    b.angVel.x += ((targetRx - b.rot.x) * angularStiffness - b.angVel.x * angularDamping) * safeDt;
    b.angVel.y += (-b.rot.y * angularStiffness * 0.35 - b.angVel.y * angularDamping) * safeDt;
    b.angVel.z += ((targetRz - b.rot.z) * angularStiffness - b.angVel.z * angularDamping) * safeDt;

    b.rot.x += b.angVel.x * safeDt;
    b.rot.y += b.angVel.y * safeDt;
    b.rot.z += b.angVel.z * safeDt;
  }
}

/**
 * Hero cinematic camera rig:
 * Combines subtle pointer parallax, scroll-driven orbital crane arc, and gentle breathing.
 */
export function computeHeroCameraRig(params: {
  pointerX: number;
  pointerY: number;
  scrollProgress: number;
  elapsed: number;
  wide: boolean;
  reduced: boolean;
}): HeroCameraRigTarget {
  const { pointerX, pointerY, scrollProgress, elapsed, wide, reduced } = params;
  const p = reduced ? 0 : clamp(scrollProgress, 0, 1);
  const px = reduced ? 0 : clamp(pointerX, -1, 1);
  const py = reduced ? 0 : clamp(pointerY, -1, 1);
  const breath = reduced ? 0 : Math.sin(elapsed * 0.55) * 0.06;

  // Orbital arc on scroll: camera rises and sweeps slightly around the desk
  const baseZ = wide ? 7.35 : 8.1;
  const pos: Vec3 = {
    x: px * (wide ? 0.52 : 0.25) - p * (wide ? 0.7 : 0.15),
    y: 1.08 + py * 0.26 + breath + p * 0.95,
    z: baseZ - p * 1.1,
  };

  const lookAt: Vec3 = {
    x: (wide ? 0.55 : 0) + px * 0.14,
    y: (wide ? -0.1 : -0.45) - p * 0.45,
    z: 0,
  };

  const fov = (wide ? 33.5 : 37) + p * 3.5;

  return { pos, lookAt, fov };
}

/**
 * Bookshelf camera rig:
 * Tracks pointer parallax normally, and smoothly dollies & focuses toward the pulled-out book
 * (leaving clean room on the right for the `.book-card` on desktop).
 */
export function computeBookshelfCameraRig(params: {
  aspect: number;
  fitHeight: number;
  shelfWidth: number;
  fovDeg: number;
  pointerX: number;
  pointerY: number;
  selectedBookPos: Vec3 | null;
  hoveredBookPos: Vec3 | null;
  reduced: boolean;
}): BookshelfCameraRigTarget {
  const { aspect, fitHeight, shelfWidth, fovDeg, pointerX, pointerY, selectedBookPos, hoveredBookPos, reduced } = params;
  const half = Math.tan(((fovDeg * Math.PI) / 180) / 2);
  const safeAspect = Math.max(aspect, 0.4);
  const baseDist = Math.max(fitHeight / 2 / half, (shelfWidth + 0.75) / 2 / (half * safeAspect)) + 0.6;

  const px = reduced ? 0 : clamp(pointerX, -1, 1);
  const py = reduced ? 0 : clamp(pointerY, -1, 1);

  if (selectedBookPos) {
    // Dolly in slightly and shift framing to showcase the pulled volume alongside the detail sheet
    const focusX = aspect > 1 ? 0.25 : 0;
    const focusY = aspect > 1 ? 0.12 : 0.25;
    return {
      pos: {
        x: focusX + px * 0.18,
        y: focusY + py * 0.12,
        z: Math.max(4.4, baseDist * 0.86),
      },
      lookAt: {
        x: aspect > 1 ? -0.15 : 0,
        y: focusY,
        z: 0.4,
      },
      fov: fovDeg - 2.5,
    };
  }

  // Subtle glance toward hovered book
  const hoverBiasX = hoveredBookPos && !reduced ? clamp(hoveredBookPos.x * 0.08, -0.25, 0.25) : 0;
  const hoverBiasY = hoveredBookPos && !reduced ? clamp(hoveredBookPos.y * 0.06, -0.15, 0.15) : 0;

  return {
    pos: {
      x: px * 0.42 + hoverBiasX,
      y: 0.12 + py * 0.22 + hoverBiasY,
      z: baseDist,
    },
    lookAt: {
      x: hoverBiasX * 0.5,
      y: 0.12 + hoverBiasY * 0.4,
      z: 0,
    },
    fov: fovDeg,
  };
}

/**
 * Neighbor domino-lean physics on a bookshelf row:
 * When a book at `pulledIndex` in the same row is pulled out, its immediate neighbors
 * gently lean into the vacated space under gravity.
 */
export function computeNeighborLean(
  bookRowIndex: number,
  bookIndexInRow: number,
  pulledRowIndex: number | null,
  pulledIndexInRow: number | null,
  baseTilt: number,
): number {
  if (pulledRowIndex === null || pulledIndexInRow === null || bookRowIndex !== pulledRowIndex) {
    return baseTilt;
  }
  const delta = bookIndexInRow - pulledIndexInRow;
  if (delta === -1) return baseTilt - 0.09; // left neighbor leans right into gap
  if (delta === 1) return baseTilt + 0.09; // right neighbor leans left into gap
  if (delta === -2) return baseTilt - 0.025;
  if (delta === 2) return baseTilt + 0.025;
  return baseTilt;
}

/**
 * 360° Lab Panorama inertial + pendulum camera rig step.
 * Adds velocity-coupled camera roll banking and subtle dynamic FOV response on fast pans.
 */
export function stepPanoCameraPhysics(
  state: PanoPhysicsState,
  opts: {
    swinging: boolean;
    nowMs: number;
    dt: number;
    idleMs?: number;
    swingAmplitudeRad?: number;
    reduced?: boolean;
  },
): PanoPhysicsState {
  const safeDt = clamp(opts.dt, 0, 0.05);
  const idleMs = opts.idleMs ?? 3000;
  const amplitude = opts.swingAmplitudeRad ?? (70 * Math.PI) / 180;
  const idle = opts.nowMs - state.lastInput > idleMs;

  if (!state.dragging) {
    if (opts.swinging && !opts.reduced && idle) {
      if (!state.resumed) {
        state.swingBase = state.yaw;
        state.swingT = 0;
        state.resumed = true;
      }
      state.swingT += safeDt;
      const ramp = Math.min(state.swingT / 2, 1);
      const target = state.swingBase + amplitude * ramp * Math.sin(state.swingT * 0.34);
      const prevYaw = state.yaw;
      state.yaw = expDamp(state.yaw, target, 3.0, safeDt);
      state.pitch = expDamp(state.pitch, 0, 1.6, safeDt);
      state.vYaw = safeDt > 0 ? (state.yaw - prevYaw) * 0.5 : 0;
      state.vPitch *= Math.exp(-6 * safeDt);
    } else {
      state.yaw += state.vYaw;
      state.pitch = clamp(state.pitch + state.vPitch, -0.44, 0.44);
      // Frame-rate independent viscous friction
      const frictionYaw = Math.exp(-5.0 * safeDt);
      const frictionPitch = Math.exp(-6.2 * safeDt);
      state.vYaw *= frictionYaw;
      state.vPitch *= frictionPitch;
    }
  }

  // Subtle cinematic banking roll & speed-coupled FOV widening
  const speedMag = Math.min(Math.abs(state.vYaw) * 18, 1);
  const targetRoll = opts.reduced ? 0 : clamp(-state.vYaw * 0.65, -0.045, 0.045);
  const targetFov = opts.reduced ? 74 : 74 + speedMag * 4.5;

  state.roll = expDamp(state.roll, targetRoll, 6, safeDt);
  state.fov = expDamp(state.fov, targetFov, 5, safeDt);

  return state;
}
