import test from 'node:test';
import assert from 'node:assert/strict';
import { WASTE_CATALOG, findWasteItemById } from './wasteCatalog';

test('catalog contains exactly 20 distinct waste items', () => {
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

test('every waste item has valid positive weights and environmental impact data', () => {
  for (const item of WASTE_CATALOG) {
    assert.ok(item.weightGrams > 0, `${item.id} should have positive weight`);
    assert.ok(item.co2SavedKg > 0, `${item.id} should have positive CO2 saved`);
    assert.ok(item.confidence >= 90 && item.confidence <= 100);
    assert.ok(item.preparationTip.length > 10);
    assert.ok(item.recoveryOutcome.length > 10);
  }
});

test('findWasteItemById returns matching item or undefined', () => {
  assert.equal(findWasteItemById('pet-bottle')?.category, 'dry');
  assert.equal(findWasteItemById('banana-peel')?.category, 'wet');
  assert.equal(findWasteItemById('non-existent'), undefined);
});
