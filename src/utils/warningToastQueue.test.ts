import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WARNING_TOAST_VISIBLE_MS,
  advanceWarningToastQueue,
  buildSpecialWasteToast,
  createWarningToastQueueState,
  enqueueWarningToast,
  shouldEmitSpecialWasteToast,
  shouldShowLabBackToTop,
} from './warningToastQueue.ts';
import type { WasteItem } from '../data/wasteCatalog.ts';

function makeItem(overrides: Partial<WasteItem>): WasteItem {
  return {
    id: overrides.id ?? 'item-1',
    name: overrides.name ?? 'Test Item',
    category: overrides.category ?? 'special',
    stream: overrides.stream ?? 'Special & Hazardous',
    weightGrams: overrides.weightGrams ?? 50,
    meshKind: overrides.meshKind ?? 'battery',
    primaryColor: '#2c3136',
    secondaryColor: '#d99e32',
    preparationTip: overrides.preparationTip ?? 'Handle carefully.',
    landfillTime: '100+ years',
    recoveryOutcome: 'Authorized special handling.',
    co2SavedKg: null,
    energySavedKwh: null,
    waterSavedLiters: null,
    compostYieldGrams: null,
    methanePreventedGrams: null,
    warning: overrides.warning,
  };
}

test('shouldEmitSpecialWasteToast detects special waste and warning items only', () => {
  assert.equal(shouldEmitSpecialWasteToast(null), false);
  assert.equal(shouldEmitSpecialWasteToast(makeItem({ category: 'dry', warning: undefined })), false);
  assert.equal(shouldEmitSpecialWasteToast(makeItem({ category: 'wet', warning: '   ' })), false);
  assert.equal(shouldEmitSpecialWasteToast(makeItem({ category: 'special', warning: undefined })), true);
  assert.equal(
    shouldEmitSpecialWasteToast(makeItem({ category: 'dry', warning: 'Sharp glass edges.' })),
    true
  );
});

test('enqueueWarningToast preserves strict FIFO order and never overlaps', () => {
  const first = buildSpecialWasteToast(makeItem({ id: 'battery-1', name: 'Used Battery', warning: 'Do not crush.' }));
  const second = buildSpecialWasteToast(makeItem({ id: 'tube-1', name: 'Broken Tube Light', warning: 'Mercury vapor hazard.' }));
  const third = buildSpecialWasteToast(makeItem({ id: 'tablets-1', name: 'Expired Tablets' }));

  let state = createWarningToastQueueState();
  state = enqueueWarningToast(state, first);
  state = enqueueWarningToast(state, second);
  state = enqueueWarningToast(state, third);

  assert.equal(state.active?.itemName, 'Used Battery');
  assert.deepEqual(
    state.queue.map((t) => t.itemName),
    ['Broken Tube Light', 'Expired Tablets']
  );

  // First dismisses -> second promotes
  state = advanceWarningToastQueue(state);
  assert.equal(state.active?.itemName, 'Broken Tube Light');
  assert.deepEqual(
    state.queue.map((t) => t.itemName),
    ['Expired Tablets']
  );

  // Second dismisses -> third promotes
  state = advanceWarningToastQueue(state);
  assert.equal(state.active?.itemName, 'Expired Tablets');
  assert.equal(state.active?.message.includes('special handling'), true);
  assert.equal(state.queue.length, 0);

  // Third dismisses -> idle
  state = advanceWarningToastQueue(state);
  assert.equal(state.active, null);
  assert.equal(state.queue.length, 0);
});

test('enqueueWarningToast deduplicates repeated detection events while allowing manual replay', () => {
  const toast = buildSpecialWasteToast(makeItem({ id: 'battery-dup', name: 'Used Battery' }));

  let state = createWarningToastQueueState();
  state = enqueueWarningToast(state, toast);
  state = enqueueWarningToast(state, toast);
  assert.equal(state.active?.id, 'battery-dup');
  assert.equal(state.queue.length, 0);

  // Even after dismissal, duplicate detection event key is suppressed until reset
  state = advanceWarningToastQueue(state);
  state = enqueueWarningToast(state, toast);
  assert.equal(state.active, null);

  // Manual replay explicitly overrides deduplication
  state = enqueueWarningToast(state, { ...toast, id: 'battery-dup-manual-1' }, { allowDuplicate: true });
  assert.equal(state.active?.itemName, 'Used Battery');
});

test('timing stays within 4-5 seconds and back-to-top only appears when scrolling up past threshold', () => {
  assert.ok(WARNING_TOAST_VISIBLE_MS >= 4000 && WARNING_TOAST_VISIBLE_MS <= 5000);

  // Near top or insufficient scrollable height: always hidden even when scrolling up
  assert.equal(shouldShowLabBackToTop(0, 100, 1200, true), false);
  assert.equal(shouldShowLabBackToTop(100, 120, 100, false), false);
  assert.equal(shouldShowLabBackToTop(150, 200, 1200, false), false);

  // Scrolling down past threshold: stays hidden
  assert.equal(shouldShowLabBackToTop(600, 400, 1200, false), false);
  assert.equal(shouldShowLabBackToTop(600, 400, 1200, true), false);

  // Scrolling up past threshold: appears
  assert.equal(shouldShowLabBackToTop(580, 600, 1200, false), true);

  // Minor jitter keeps previous state
  assert.equal(shouldShowLabBackToTop(580, 581, 1200, true), true);
  assert.equal(shouldShowLabBackToTop(582, 580, 1200, false), false);
});
