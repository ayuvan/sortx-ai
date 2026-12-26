import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURSOR_LERP_FACTOR,
  computeHoldProgress,
  isEditableTag,
  lerpAxis,
  pickDoubleClickPopLabel,
  shouldCancelHoldOnDrag,
} from './pixelCursorMath';

test('lerpAxis interpolates using exact reference factor 0.16', () => {
  assert.equal(CURSOR_LERP_FACTOR, 0.16);
  assert.equal(lerpAxis(0, 100), 16);
  assert.equal(lerpAxis(50, 150, 1.0), 150);
  assert.equal(lerpAxis(100, 100), 100);
});

test('computeHoldProgress steps cleanly through 5 segments and completes at 1000ms', () => {
  assert.deepEqual(computeHoldProgress(0), {
    pct: 0,
    filledCount: 0,
    isComplete: false,
  });
  assert.deepEqual(computeHoldProgress(100), {
    pct: 0.1,
    filledCount: 1,
    isComplete: false,
  });
  assert.deepEqual(computeHoldProgress(450), {
    pct: 0.45,
    filledCount: 3,
    isComplete: false,
  });
  assert.deepEqual(computeHoldProgress(999), {
    pct: 0.999,
    filledCount: 5,
    isComplete: false,
  });
  assert.deepEqual(computeHoldProgress(1000), {
    pct: 1,
    filledCount: 5,
    isComplete: true,
  });
  assert.deepEqual(computeHoldProgress(1500), {
    pct: 1,
    filledCount: 5,
    isComplete: true,
  });
});

test('shouldCancelHoldOnDrag preserves stationary holds and cancels drags', () => {
  assert.equal(shouldCancelHoldOnDrag(100, 100, 105, 106), false);
  assert.equal(shouldCancelHoldOnDrag(100, 100, 118, 100), false);
  assert.equal(shouldCancelHoldOnDrag(100, 100, 125, 100), true);
  assert.equal(shouldCancelHoldOnDrag(100, 100, 115, 115), true);
});

test('isEditableTag guards text inputs while allowing interactive buttons', () => {
  assert.equal(isEditableTag('input'), true);
  assert.equal(isEditableTag('TEXTAREA'), true);
  assert.equal(isEditableTag('SELECT'), true);
  assert.equal(isEditableTag('div', true), true);
  assert.equal(isEditableTag('BUTTON', false), false);
  assert.equal(isEditableTag('a', false), false);
});

test('pickDoubleClickPopLabel returns exact reference +2x or CRIT! labels', () => {
  assert.equal(pickDoubleClickPopLabel(0.75), '+2x');
  assert.equal(pickDoubleClickPopLabel(0.5), 'CRIT!');
  assert.equal(pickDoubleClickPopLabel(0.1), 'CRIT!');
});
