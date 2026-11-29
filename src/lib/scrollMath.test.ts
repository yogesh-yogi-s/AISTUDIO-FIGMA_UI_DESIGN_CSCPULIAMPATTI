import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScrollProgress } from './scrollMath';

test('computeScrollProgress returns 0 when element is just below viewport and 1 when above', () => {
  const below = computeScrollProgress(900, 400, 900);
  assert.equal(below.p, 0);
  assert.equal(below.pin, 0);

  const above = computeScrollProgress(-400, 400, 900);
  assert.equal(above.p, 1);
  assert.equal(above.pin, 1);
});

test('computeScrollProgress pin reaches 1 when element center aligns with viewport center', () => {
  // Viewport 1000px, element height 400px -> centered when top = 300px (center = 500px)
  const centered = computeScrollProgress(300, 400, 1000);
  assert.equal(centered.pin, 1);
  assert.ok(centered.p > 0.4 && centered.p < 0.6);
});
