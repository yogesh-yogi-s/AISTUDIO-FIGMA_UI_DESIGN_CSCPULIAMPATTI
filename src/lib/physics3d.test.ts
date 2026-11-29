import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTileImpulse,
  computeBookshelfCameraRig,
  computeHeroCameraRig,
  computeNeighborLean,
  stepFloatingTilesPhysics,
  stepPanoCameraPhysics,
  stepSpring,
  type FloatingTileBody,
  type PanoPhysicsState,
} from './physics3d';

test('stepSpring converges smoothly toward target without NaN or blowup', () => {
  let s = { value: 0, velocity: 0 };
  for (let i = 0; i < 180; i++) {
    s = stepSpring(s, 1, { stiffness: 120, damping: 18 }, 1 / 60);
  }
  assert.ok(Math.abs(s.value - 1) < 0.01, `expected convergence near 1, got ${s.value}`);
  assert.ok(Math.abs(s.velocity) < 0.05);
});

test('stepFloatingTilesPhysics separates overlapping tiles and responds to impulses', () => {
  const bodies: FloatingTileBody[] = [
    {
      id: 'a',
      anchor: { x: 1.5, y: 1.0, z: 0 },
      pos: { x: 1.5, y: 1.0, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
      rot: { x: 0, y: 0, z: 0 },
      angVel: { x: 0, y: 0, z: 0 },
      radius: 0.5,
      phase: 0,
      speed: 1.4,
    },
    {
      id: 'b',
      anchor: { x: 1.8, y: 1.0, z: 0 },
      pos: { x: 1.7, y: 1.0, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
      rot: { x: 0, y: 0, z: 0 },
      angVel: { x: 0, y: 0, z: 0 },
      radius: 0.5,
      phase: 1,
      speed: 1.2,
    },
  ];

  stepFloatingTilesPhysics(bodies, 0, 1 / 60, { x: 10, y: 10, active: false }, false);
  // Overlapping tiles must be pushed apart along X
  assert.ok(bodies[0].vel.x < 0, 'left tile should accelerate left');
  assert.ok(bodies[1].vel.x > 0, 'right tile should accelerate right');

  const prevVelY = bodies[0].vel.y;
  applyTileImpulse(bodies[0], { x: 0, y: 2.5, z: 0 }, { x: 0, y: 1.2, z: 0 });
  assert.equal(bodies[0].vel.y, prevVelY + 2.5);
  assert.equal(bodies[0].angVel.y, 1.2);
});

test('computeHeroCameraRig reacts to scroll progress and pointer parallax, respects reduced motion', () => {
  const rest = computeHeroCameraRig({
    pointerX: 0,
    pointerY: 0,
    scrollProgress: 0,
    elapsed: 0,
    wide: true,
    reduced: false,
  });
  const scrolled = computeHeroCameraRig({
    pointerX: 0.5,
    pointerY: 0.3,
    scrollProgress: 0.8,
    elapsed: 1,
    wide: true,
    reduced: false,
  });
  const reduced = computeHeroCameraRig({
    pointerX: 0.8,
    pointerY: 0.8,
    scrollProgress: 0.8,
    elapsed: 2,
    wide: true,
    reduced: true,
  });

  assert.ok(scrolled.pos.y > rest.pos.y, 'camera should crane upward on scroll');
  assert.ok(scrolled.pos.z < rest.pos.z, 'camera should dolly in on scroll');
  assert.ok(scrolled.fov > rest.fov, 'camera FOV should subtly widen on scroll');
  assert.equal(reduced.pos.x, rest.pos.x, 'reduced motion disables pointer/scroll rig shifts');
});

test('computeBookshelfCameraRig dollies in when a book is selected', () => {
  const idle = computeBookshelfCameraRig({
    aspect: 1.6,
    fitHeight: 4.86,
    shelfWidth: 4.6,
    fovDeg: 32,
    pointerX: 0,
    pointerY: 0,
    selectedBookPos: null,
    hoveredBookPos: null,
    reduced: false,
  });
  const focused = computeBookshelfCameraRig({
    aspect: 1.6,
    fitHeight: 4.86,
    shelfWidth: 4.6,
    fovDeg: 32,
    pointerX: 0,
    pointerY: 0,
    selectedBookPos: { x: -0.9, y: 0.1, z: 1.9 },
    hoveredBookPos: null,
    reduced: false,
  });

  assert.ok(focused.pos.z < idle.pos.z, 'selecting a book should dolly camera closer');
  assert.ok(focused.fov < idle.fov, 'selecting a book should tighten lens slightly');
});

test('computeNeighborLean tilts immediate neighbors into the vacated book slot', () => {
  assert.ok(computeNeighborLean(0, 2, 0, 3, 0) < 0, 'left neighbor leans right (-z rot)');
  assert.ok(computeNeighborLean(0, 4, 0, 3, 0) > 0, 'right neighbor leans left (+z rot)');
  assert.equal(computeNeighborLean(1, 2, 0, 3, 0), 0, 'different row is unaffected');
});

test('stepPanoCameraPhysics applies inertial damping and velocity-coupled roll/FOV', () => {
  const state: PanoPhysicsState = {
    yaw: 0,
    pitch: 0,
    vYaw: 0.05,
    vPitch: 0.01,
    fov: 74,
    roll: 0,
    dragging: false,
    lastInput: 1000,
    swingBase: 0,
    swingT: 0,
    resumed: false,
  };
  stepPanoCameraPhysics(state, { swinging: true, nowMs: 1100, dt: 1 / 60 });
  assert.ok(state.yaw > 0, 'yaw advances with velocity');
  assert.ok(state.vYaw < 0.05, 'yaw velocity decays smoothly');
  assert.ok(state.roll < 0, 'banking roll opposes positive yaw velocity');
  assert.ok(state.fov > 74, 'fast pan slightly widens FOV');
});
