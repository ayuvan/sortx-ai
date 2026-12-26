import test from 'node:test';
import assert from 'node:assert/strict';
import { WASTE_CATALOG } from '../data/wasteCatalog';
import {
  calculateImpactSummary,
  calculateQuizScore,
  formatWeight,
} from './impactMetrics';
import {
  computeCannonKickOffset,
  computeCannonRecoilFovOffset,
  computeLidAngle,
  computeSortingSpeedMultiplier,
  computeThrowPosition,
  getIdleTourState,
  stepGradualWind,
} from './trajectoryMath';
import { inferMeshKindFromItem } from '../three/wasteMeshes';

test('calculateImpactSummary handles empty list cleanly', () => {
  const summary = calculateImpactSummary([]);
  assert.equal(summary.totalItems, 0);
  assert.equal(summary.drySharePercent, 0);
  assert.equal(summary.wetSharePercent, 0);
  assert.equal(summary.totalCo2SavedKg, 0);
  assert.deepEqual(summary.streams, []);
});

test('calculateImpactSummary aggregates all 20 items accurately', () => {
  const summary = calculateImpactSummary(WASTE_CATALOG);
  assert.equal(summary.totalItems, 20);
  assert.equal(summary.dryCount, 10);
  assert.equal(summary.wetCount, 10);
  assert.equal(summary.drySharePercent, 50);
  assert.equal(summary.wetSharePercent, 50);
  assert.ok(summary.totalWeightGrams > 1500);
  assert.ok(summary.totalCo2SavedKg > 2.0);
  assert.ok(summary.totalCompostYieldGrams > 400);
  assert.ok(summary.totalMethanePreventedGrams > 80);
  assert.equal(summary.streams.length, 6);
});

test('calculateQuizScore computes accuracy correctly', () => {
  assert.equal(calculateQuizScore([]).accuracyPercent, 0);
  const score = calculateQuizScore([
    { guessed: 'dry', actual: 'dry' },
    { guessed: 'wet', actual: 'wet' },
    { guessed: 'dry', actual: 'wet' },
    { guessed: 'dry', actual: 'dry' },
  ]);
  assert.equal(score.attempted, 4);
  assert.equal(score.correct, 3);
  assert.equal(score.accuracyPercent, 75);
});

test('formatWeight switches cleanly between grams and kilograms', () => {
  assert.equal(formatWeight(450), '450 g');
  assert.equal(formatWeight(1250), '1.25 kg');
});

test('computeThrowPosition starts, peaks, and lands accurately', () => {
  const start = { x: 0, y: 0.7, z: 2.2 };
  const peak = { x: -1.1, y: 4.1, z: 1.0 };
  const end = { x: -2.2, y: 1.35, z: -0.2 };

  const p0 = computeThrowPosition(0, start, peak, end);
  assert.deepEqual(p0, start);

  const pMid = computeThrowPosition(0.5, start, peak, end);
  assert.ok(pMid.y > start.y && pMid.y > end.y, 'Midpoint should arc above start and bin mouth');

  const p1 = computeThrowPosition(1, start, peak, end);
  assert.deepEqual(p1, end);
});

test('computeLidAngle returns 0 when closed and opens smoothly', () => {
  assert.equal(computeLidAngle('closed', 0), 0);
  assert.ok(computeLidAngle('open', 1) > 1.0);
  assert.ok(computeLidAngle('opening', 0.5) > 0.5);
  assert.equal(computeLidAngle('closing', 1), 0);
});

test('computeSortingSpeedMultiplier supports Normal (constant) and Auto (ramp) pace modes with warning slowdown', () => {
  const autoStart = computeSortingSpeedMultiplier(0, false, 'auto');
  const autoMid = computeSortingSpeedMultiplier(3, false, 'auto');
  const autoFast = computeSortingSpeedMultiplier(10, false, 'auto');
  assert.ok(autoStart < autoMid && autoMid < autoFast, 'Auto mode should ramp upward with consecutive items');
  assert.ok(autoFast <= 2.15, 'Auto speed should stay capped at a watchable maximum');

  const normalStart = computeSortingSpeedMultiplier(0, false, 'normal');
  const normalLater = computeSortingSpeedMultiplier(8, false, 'normal');
  assert.equal(normalStart, 1.0, 'Normal mode should use constant speed at start');
  assert.equal(normalLater, 1.0, 'Normal mode should stay constant across consecutive items');

  const warnedAuto = computeSortingSpeedMultiplier(10, true, 'auto');
  const warnedNormal = computeSortingSpeedMultiplier(5, true, 'normal');
  assert.ok(warnedAuto < autoStart, 'Warning items should slow down below the initial ramp speed');
  assert.equal(warnedAuto, warnedNormal, 'Warning slowdown should apply consistently in both modes');
});

test('stepGradualWind ramps smoothly upward and downward without jumping past target', () => {
  const up1 = stepGradualWind(0.5, 2.0, 0.5, 0.2);
  assert.equal(up1, 0.6);
  const upClamp = stepGradualWind(1.95, 2.0, 1.0, 0.2);
  assert.equal(upClamp, 2.0);

  const down1 = stepGradualWind(1.5, 0.4, 0.5, 0.2);
  assert.equal(down1, 1.4);
  const downClamp = stepGradualWind(0.45, 0.4, 1.0, 0.2);
  assert.equal(downClamp, 0.4);
});

test('inferMeshKindFromItem matches shape keywords and falls back neutrally without bin bias', () => {
  assert.equal(
    inferMeshKindFromItem({ name: 'Broken lightbulb', meshKind: 'custom-parcel' }),
    'light-bulb'
  );
  assert.equal(
    inferMeshKindFromItem({ name: 'Old sneaker', meshKind: 'custom-parcel' }),
    'shoe'
  );
  assert.equal(
    inferMeshKindFromItem({ name: 'Thermocol plate', meshKind: 'custom-parcel' }),
    'plate-dish'
  );
  assert.equal(
    inferMeshKindFromItem({ name: 'Cracked smartphone', meshKind: 'custom-parcel' }),
    'phone-device'
  );
  assert.equal(
    inferMeshKindFromItem({ name: 'Mystery gizmo xyz', meshKind: 'custom-parcel' }),
    'custom-parcel'
  );
});

test('cannon recoil curves zoom in, rebound out, and settle to zero', () => {
  assert.equal(computeCannonRecoilFovOffset(0), 0);
  assert.equal(computeCannonRecoilFovOffset(1), 0);
  assert.ok(computeCannonRecoilFovOffset(0.1) < -4, 'Should zoom in sharply right after launch');
  assert.ok(computeCannonRecoilFovOffset(0.52) > 1, 'Should rebound outward before settling');
  assert.equal(computeCannonKickOffset(0), 0);
  assert.equal(computeCannonKickOffset(1), 0);
  assert.ok(Math.abs(computeCannonKickOffset(0.18)) > 0.05);
});

test('getIdleTourState cycles Sakura Day/Night every 2.5s and Voxel Walk/Orbit every 6s', () => {
  assert.equal(getIdleTourState('sakura', 0).label, 'Day · Pathway');
  assert.equal(getIdleTourState('sakura', 2.6).label, 'Day · Hilltop');
  assert.equal(getIdleTourState('sakura', 5.1).label, 'Day · Lantern');
  assert.equal(getIdleTourState('sakura', 7.6).label, 'Night · Pathway');
  assert.equal(getIdleTourState('sakura', 7.6).isNight, true);
  assert.equal(getIdleTourState('sakura', 10.1).label, 'Night · Hilltop');
  assert.equal(getIdleTourState('sakura', 12.6).label, 'Night · Lantern');
  assert.equal(getIdleTourState('sakura', 15.1).label, 'Day · Pathway');
  assert.equal(getIdleTourState('sakura', 15.1).isNight, false);

  assert.equal(getIdleTourState('voxel', 0).label, 'Walk View');
  assert.equal(getIdleTourState('voxel', 6.1).label, 'Orbit View');
  assert.equal(getIdleTourState('voxel', 12.1).label, 'Walk View');
  assert.equal(getIdleTourState('voxel', 6.1).isNight, false);
});
