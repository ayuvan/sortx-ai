import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CATALOG_ITEMS, SANITARY_AND_SPECIAL_CATALOG, WASTE_CATALOG, findWasteItemById } from '../data/wasteCatalog';
import {
  calculateItemImpact,
  MATERIAL_IMPACT_FACTORS,
  resolveMaterialProfile,
} from '../data/impactFactors';
import {
  calculateImpactSummary,
  calculateQuizScore,
  formatWeight,
  getItemCo2UnavailableReason,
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

test('calculateImpactSummary handles empty list cleanly with unavailable metrics', () => {
  const summary = calculateImpactSummary([]);
  assert.equal(summary.totalItems, 0);
  assert.equal(summary.drySharePercent, 0);
  assert.equal(summary.wetSharePercent, 0);
  assert.equal(summary.co2AvoidedKg.value, null);
  assert.equal(summary.energySavedKwh.value, null);
  assert.equal(summary.waterSavedLiters.value, null);
  assert.equal(summary.compostYieldGrams.value, null);
  assert.equal(summary.methanePreventedGrams.value, null);
  assert.equal(summary.kmDrivingAvoided, null);
  assert.equal(summary.smartphoneChargesEquivalent, null);
  assert.deepEqual(summary.streams, []);
});

test('calculateItemImpact applies material-specific documented factors and scales linearly by mass', () => {
  const aluminum = findWasteItemById('aluminum-can')!;
  const alImpact = calculateItemImpact(aluminum);
  assert.equal(alImpact.profile.id, 'aluminum');
  // 0.015 kg * (9.15 * 1000 / 907.18474) ≈ 0.1513 kg CO2e
  assert.ok(alImpact.co2AvoidedKg !== null && Math.abs(alImpact.co2AvoidedKg - 0.1513) < 0.002);
  // 0.015 kg * (152.8 * 293.07107 / 907.18474) ≈ 0.740 kWh primary energy
  assert.ok(alImpact.energySavedKwh !== null && Math.abs(alImpact.energySavedKwh - 0.74) < 0.01);
  // Aluminum direct process water factor is marked unavailable (null)
  assert.equal(alImpact.waterSavedLiters, null);
  assert.equal(alImpact.compostYieldGrams, null);
  assert.equal(alImpact.methanePreventedGrams, 0);

  // Doubling weight scales impact linearly (never a flat constant per item)
  const doubleAluminum = calculateItemImpact({ ...aluminum, weightGrams: aluminum.weightGrams * 2 });
  assert.ok(
    doubleAluminum.co2AvoidedKg !== null &&
      alImpact.co2AvoidedKg !== null &&
      Math.abs(doubleAluminum.co2AvoidedKg - alImpact.co2AvoidedKg * 2) < 0.001
  );

  const banana = findWasteItemById('banana-peel')!;
  const bananaImpact = calculateItemImpact(banana);
  assert.equal(bananaImpact.profile.id, 'food_organics');
  // 0.120 kg * (0.65 * 1000 / 907.18474) ≈ 0.0860 kg CO2e (no double counting of CH4 on top)
  assert.ok(bananaImpact.co2AvoidedKg !== null && Math.abs(bananaImpact.co2AvoidedKg - 0.086) < 0.002);
  // Aerobic composting has no net energy or direct water savings
  assert.equal(bananaImpact.energySavedKwh, null);
  assert.equal(bananaImpact.waterSavedLiters, null);
  // 120g * 0.35 = 42g finished compost
  assert.equal(bananaImpact.compostYieldGrams, 42);
  // 0.120 kg * 40 g CH4/kg = 4.8 g CH4 (separate physical metric)
  assert.equal(bananaImpact.methanePreventedGrams, 4.8);
});

test('items lacking reliable standardized factors return null instead of fabricated savings', () => {
  const bubbleWrap = calculateItemImpact(findWasteItemById('bubble-wrap')!);
  assert.equal(bubbleWrap.profile.id, 'ldpe_film');
  assert.equal(bubbleWrap.co2AvoidedKg, null);
  assert.equal(bubbleWrap.energySavedKwh, null);
  assert.equal(bubbleWrap.waterSavedLiters, null);

  const eggshells = calculateItemImpact(findWasteItemById('eggshells')!);
  assert.equal(eggshells.profile.id, 'eggshells_mineral');
  assert.equal(eggshells.co2AvoidedKg, null);
  assert.equal(eggshells.methanePreventedGrams, 0);

  // Unknown custom dry item does NOT receive a universal fallback factor
  const unknownDry = resolveMaterialProfile({ name: 'Mystery composite widget', category: 'dry' });
  assert.equal(unknownDry.id, 'unmatched_dry');
  assert.equal(unknownDry.co2AvoidedKgPerKg, null);

  // Sanitary and special-only batch marks all recovery metrics as unavailable
  const sanitarySpecialSummary = calculateImpactSummary(SANITARY_AND_SPECIAL_CATALOG);
  assert.equal(sanitarySpecialSummary.totalItems, 6);
  assert.equal(sanitarySpecialSummary.co2AvoidedKg.value, null);
  assert.equal(sanitarySpecialSummary.energySavedKwh.value, null);
  assert.equal(sanitarySpecialSummary.waterSavedLiters.value, null);
  assert.equal(sanitarySpecialSummary.compostYieldGrams.value, null);
  assert.equal(sanitarySpecialSummary.methanePreventedGrams.value, null);
});

test('calculateImpactSummary aggregates full catalog accurately without double counting CO2e and methane', () => {
  const summary = calculateImpactSummary(ALL_CATALOG_ITEMS);
  assert.equal(summary.totalItems, 26);
  assert.equal(summary.dryCount, 10);
  assert.equal(summary.wetCount, 10);
  assert.equal(summary.sanitaryCount, 2);
  assert.equal(summary.specialCount, 4);

  // Verify CO2e total equals the exact sum of individual EPA WARM CO2e factors (not CO2e + CH4*GWP)
  const expectedCo2 = Number(
    summary.itemImpacts
      .reduce((acc, entry) => acc + (entry.impact.co2AvoidedKg ?? 0), 0)
      .toFixed(3)
  );
  assert.equal(summary.co2AvoidedKg.value, expectedCo2);
  assert.ok(summary.co2AvoidedKg.modeledCount > 0 && summary.co2AvoidedKg.modeledCount < 26);
  assert.ok(summary.energySavedKwh.value !== null && summary.energySavedKwh.value > 0);
  assert.ok(summary.waterSavedLiters.value !== null && summary.waterSavedLiters.value > 0);
  assert.ok(summary.compostYieldGrams.value !== null && summary.compostYieldGrams.value > 300);
  assert.ok(summary.methanePreventedGrams.value !== null && summary.methanePreventedGrams.value > 50);

  // Sanity check 20-item core catalog too
  const core = calculateImpactSummary(WASTE_CATALOG);
  assert.equal(core.totalItems, 20);
  assert.equal(core.drySharePercent, 50);
  assert.equal(core.wetSharePercent, 50);
  assert.equal(core.streams.length, 6);
  assert.ok(Object.keys(MATERIAL_IMPACT_FACTORS).length >= 15);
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

test('unavailable metrics distinguish no eligible waste, missing calculation factor, insufficient information, and recalculate dynamically', () => {
  const sanitaryPad = findWasteItemById('used-sanitary-pad')!;
  const milkCarton = findWasteItemById('milk-carton')!;
  const aluminumCan = findWasteItemById('aluminum-can')!;
  const petBottle = findWasteItemById('pet-bottle')!;
  const bananaPeel = findWasteItemById('banana-peel')!;

  // 1. Sanitary-only session => No eligible waste data across all 5 environmental metrics
  const sanitarySummary = calculateImpactSummary([sanitaryPad]);
  assert.equal(sanitarySummary.co2AvoidedKg.value, null);
  assert.equal(sanitarySummary.co2AvoidedKg.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(sanitarySummary.energySavedKwh.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(sanitarySummary.waterSavedLiters.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(sanitarySummary.compostYieldGrams.unavailableReason?.kind, 'no_eligible_waste');
  assert.match(sanitarySummary.compostYieldGrams.unavailableReason?.explanation ?? '', /compostable organic waste/i);
  assert.equal(sanitarySummary.methanePreventedGrams.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(sanitarySummary.streams[0].co2UnavailableReason?.kind, 'no_eligible_waste');
  assert.equal(
    getItemCo2UnavailableReason(sanitaryPad, sanitarySummary.itemImpacts[0].impact)?.kind,
    'no_eligible_waste'
  );

  // 2. Beverage carton (known multi-layer dry material without standardized WARM/water/CH4 factors)
  const cartonSummary = calculateImpactSummary([milkCarton]);
  assert.equal(cartonSummary.co2AvoidedKg.value, null);
  assert.equal(cartonSummary.co2AvoidedKg.unavailableReason?.kind, 'missing_factor');
  assert.equal(cartonSummary.energySavedKwh.unavailableReason?.kind, 'missing_factor');
  assert.equal(cartonSummary.waterSavedLiters.unavailableReason?.kind, 'missing_factor');
  assert.equal(cartonSummary.compostYieldGrams.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(cartonSummary.methanePreventedGrams.unavailableReason?.kind, 'missing_factor');
  assert.equal(cartonSummary.streams[0].co2UnavailableReason?.kind, 'missing_factor');
  assert.equal(
    getItemCo2UnavailableReason(milkCarton, cartonSummary.itemImpacts[0].impact)?.kind,
    'missing_factor'
  );

  // 3. Aluminum can alone => CO2 & Energy modeled; Water missing_factor; Compost no_eligible_waste; Methane modeled as 0
  const aluminumSummary = calculateImpactSummary([aluminumCan]);
  assert.ok(aluminumSummary.co2AvoidedKg.value !== null && aluminumSummary.co2AvoidedKg.value > 0);
  assert.equal(aluminumSummary.co2AvoidedKg.unavailableReason, null);
  assert.ok(aluminumSummary.energySavedKwh.value !== null && aluminumSummary.energySavedKwh.value > 0);
  assert.equal(aluminumSummary.waterSavedLiters.value, null);
  assert.equal(aluminumSummary.waterSavedLiters.unavailableReason?.kind, 'missing_factor');
  assert.equal(aluminumSummary.compostYieldGrams.value, null);
  assert.equal(aluminumSummary.compostYieldGrams.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(aluminumSummary.methanePreventedGrams.value, 0);
  assert.equal(aluminumSummary.methanePreventedGrams.unavailableReason, null);

  // 4. Unspecified custom dry item => Insufficient information
  const unspecifiedDry = {
    ...petBottle,
    id: 'custom-unspecified-1',
    name: 'Mystery Dry Packaging',
    isCustom: true,
  };
  const customSummary = calculateImpactSummary([unspecifiedDry]);
  assert.equal(customSummary.co2AvoidedKg.value, null);
  assert.equal(customSummary.co2AvoidedKg.unavailableReason?.kind, 'insufficient_info');
  assert.equal(customSummary.energySavedKwh.unavailableReason?.kind, 'insufficient_info');
  assert.equal(customSummary.waterSavedLiters.unavailableReason?.kind, 'insufficient_info');
  assert.equal(customSummary.methanePreventedGrams.unavailableReason?.kind, 'insufficient_info');
  assert.equal(customSummary.compostYieldGrams.unavailableReason?.kind, 'no_eligible_waste');
  assert.equal(
    getItemCo2UnavailableReason(unspecifiedDry, customSummary.itemImpacts[0].impact)?.kind,
    'insufficient_info'
  );

  // 5. Dynamic recalculation: adding eligible PET bottle + Banana Peel unlocks all 5 metrics
  const updatedSummary = calculateImpactSummary([sanitaryPad, milkCarton, petBottle, bananaPeel]);
  assert.ok(updatedSummary.co2AvoidedKg.value !== null && updatedSummary.co2AvoidedKg.value > 0);
  assert.equal(updatedSummary.co2AvoidedKg.unavailableReason, null);
  assert.ok(updatedSummary.energySavedKwh.value !== null && updatedSummary.energySavedKwh.value > 0);
  assert.equal(updatedSummary.energySavedKwh.unavailableReason, null);
  assert.ok(updatedSummary.waterSavedLiters.value !== null && updatedSummary.waterSavedLiters.value > 0);
  assert.equal(updatedSummary.waterSavedLiters.unavailableReason, null);
  assert.ok(updatedSummary.compostYieldGrams.value !== null && updatedSummary.compostYieldGrams.value > 0);
  assert.equal(updatedSummary.compostYieldGrams.unavailableReason, null);
  assert.ok(updatedSummary.methanePreventedGrams.value !== null && updatedSummary.methanePreventedGrams.value > 0);
  assert.equal(updatedSummary.methanePreventedGrams.unavailableReason, null);
});
