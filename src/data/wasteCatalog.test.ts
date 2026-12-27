import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CATALOG_ITEMS,
  SANITARY_AND_SPECIAL_CATALOG,
  WASTE_CATALOG,
  findWasteItemById,
} from './wasteCatalog';
import { calculateItemImpact } from './impactFactors';

test('catalog contains exactly 20 distinct core dry/wet waste items', () => {
  assert.equal(WASTE_CATALOG.length, 20);
  const ids = new Set(WASTE_CATALOG.map((i) => i.id));
  assert.equal(ids.size, 20);
});

test('catalog balances dry and wet waste cleanly (10 dry, 10 wet)', () => {
  const dry = WASTE_CATALOG.filter((i) => i.category === 'dry');
  const wet = WASTE_CATALOG.filter((i) => i.category === 'wet');
  assert.equal(dry.length, 10);
  assert.equal(wet.length, 10);
});

test('every catalog item has valid positive weights and impact fields aligned with documented material factors', () => {
  for (const item of ALL_CATALOG_ITEMS) {
    assert.ok(item.weightGrams > 0, `${item.id} should have positive weight`);
    assert.ok(item.preparationTip.length > 10);
    assert.ok(item.recoveryOutcome.length > 10);

    const expected = calculateItemImpact(item);
    assert.equal(item.co2SavedKg, expected.co2AvoidedKg, `${item.id} CO2 should match factor engine`);
    assert.equal(
      item.energySavedKwh,
      expected.energySavedKwh,
      `${item.id} energy should match factor engine`
    );
    assert.equal(
      item.waterSavedLiters,
      expected.waterSavedLiters,
      `${item.id} water should match factor engine`
    );
    assert.equal(
      item.compostYieldGrams,
      expected.compostYieldGrams,
      `${item.id} compost should match factor engine`
    );
    assert.equal(
      item.methanePreventedGrams,
      expected.methanePreventedGrams,
      `${item.id} methane should match factor engine`
    );
  }
});

test('sanitary and special items mark unverified recovery savings as unavailable (null)', () => {
  for (const item of SANITARY_AND_SPECIAL_CATALOG) {
    assert.equal(item.co2SavedKg, null, `${item.id} should not fabricate CO2 savings`);
    assert.equal(item.energySavedKwh, null, `${item.id} should not fabricate energy savings`);
    assert.equal(item.waterSavedLiters, null, `${item.id} should not fabricate water savings`);
    assert.equal(item.compostYieldGrams, null, `${item.id} should not fabricate compost yield`);
    assert.equal(item.methanePreventedGrams, null, `${item.id} should not fabricate methane savings`);
  }
});

test('findWasteItemById returns matching item or undefined', () => {
  assert.equal(findWasteItemById('pet-bottle')?.category, 'dry');
  assert.equal(findWasteItemById('banana-peel')?.category, 'wet');
  assert.equal(findWasteItemById('non-existent'), undefined);
});
