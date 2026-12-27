import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_SORTER_TOUR_STEPS,
  AI_SORTER_TOUR_STORAGE_KEY,
  advanceTourState,
  computeScrollTargetY,
  computeTooltipPosition,
  createInitialTourState,
  expandRect,
  hasCompletedOrSkippedAiSorterTour,
  isTrySortxAiRoute,
  readAiSorterTourStatus,
  rectsOverlap,
  retreatTourState,
  saveAiSorterTourStatus,
  shouldAutoLaunchAiSorterTour,
  type StorageLike,
} from './aiSorterTour';

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

test('isTrySortxAiRoute matches only Try SortX AI routes and rejects other pages/sections', () => {
  assert.equal(isTrySortxAiRoute('#/ai-sorter', ''), true);
  assert.equal(isTrySortxAiRoute('#/ai-sorter?demo=1', ''), true);
  assert.equal(isTrySortxAiRoute('', '?autostart=1'), true);

  // Must NEVER match Company Home or other sections
  assert.equal(isTrySortxAiRoute('', ''), false);
  assert.equal(isTrySortxAiRoute('#/', ''), false);
  assert.equal(isTrySortxAiRoute('#stage-top', ''), false);
  assert.equal(isTrySortxAiRoute('#catalog', ''), false);
  assert.equal(isTrySortxAiRoute('#impact', ''), false);
  assert.equal(isTrySortxAiRoute('#mission', ''), false);
});

test('localStorage persistence prevents tour auto-launch after completion or skip', () => {
  const storage = createMemoryStorage();

  assert.equal(readAiSorterTourStatus(storage), null);
  assert.equal(hasCompletedOrSkippedAiSorterTour(storage), false);
  assert.equal(shouldAutoLaunchAiSorterTour('#/ai-sorter', '', storage), true);
  assert.equal(shouldAutoLaunchAiSorterTour('#/', '', storage), false);

  saveAiSorterTourStatus('skipped', storage);
  assert.equal(storage.data.get(AI_SORTER_TOUR_STORAGE_KEY), 'skipped');
  assert.equal(hasCompletedOrSkippedAiSorterTour(storage), true);
  assert.equal(shouldAutoLaunchAiSorterTour('#/ai-sorter', '', storage), false);

  saveAiSorterTourStatus('completed', storage);
  assert.equal(readAiSorterTourStatus(storage), 'completed');
  assert.equal(shouldAutoLaunchAiSorterTour('#/ai-sorter', '', storage), false);
});

test('tour state machine advances through all steps to completion and retreats cleanly', () => {
  const total = AI_SORTER_TOUR_STEPS.length;
  assert.ok(total >= 8, 'expected comprehensive walkthrough steps for Try SortX AI features');

  const profileStep = AI_SORTER_TOUR_STEPS.find((s) => s.id === 'impact-profile-modes');
  assert.ok(profileStep, 'expected guided tour to include User & Developer modes step');
  assert.equal(profileStep.targetSelector, '[data-testid="profile-switcher"]');
  assert.equal(profileStep.fallbackSelector, undefined);
  assert.match(profileStep.description, /User Mode/i);
  assert.match(profileStep.description, /Developer Mode/i);

  let state = createInitialTourState(true);
  assert.equal(state.stepIndex, 0);
  assert.equal(state.phase, 'steps');

  // Retreating at step 0 is a no-op
  assert.deepEqual(retreatTourState(state, total), state);

  // Advance to the last step
  for (let i = 0; i < total - 1; i += 1) {
    state = advanceTourState(state, total);
  }
  assert.equal(state.phase, 'steps');
  assert.equal(state.stepIndex, total - 1);

  // Next from final step enters completion screen
  state = advanceTourState(state, total);
  assert.equal(state.open, true);
  assert.equal(state.phase, 'complete');

  // Back from completion returns to last step
  const backFromComplete = retreatTourState(state, total);
  assert.equal(backFromComplete.phase, 'steps');
  assert.equal(backFromComplete.stepIndex, total - 1);

  // Advancing from completion closes the tour
  const closed = advanceTourState(state, total);
  assert.equal(closed.open, false);
});

test('computeTooltipPosition places tooltip cleanly without overlapping target on desktop and mobile', () => {
  // Desktop target near top-left
  const target = expandRect(
    { top: 220, left: 120, width: 320, height: 48, right: 440, bottom: 268 },
    6
  );
  const pos = computeTooltipPosition(
    target,
    { width: 340, height: 190 },
    { width: 1440, height: 900 },
    'bottom'
  );
  assert.equal(pos.placement, 'bottom');
  assert.equal(pos.overlapsTarget, false);
  assert.ok(pos.top >= target.bottom + 14);

  // Desktop target near bottom edge -> flips cleanly to top without covering button
  const bottomTarget = expandRect(
    { top: 790, left: 920, width: 160, height: 42, right: 1080, bottom: 832 },
    6
  );
  const flipped = computeTooltipPosition(
    bottomTarget,
    { width: 340, height: 190 },
    { width: 1440, height: 900 },
    'bottom'
  );
  assert.equal(flipped.placement, 'top');
  assert.equal(flipped.overlapsTarget, false);
  assert.ok(flipped.top + 190 <= bottomTarget.top);

  // Mobile 390x844 viewport -> stays within margins and never overlaps target
  const mobileTarget = expandRect(
    { top: 480, left: 24, width: 342, height: 48, right: 366, bottom: 528 },
    6
  );
  const mobilePos = computeTooltipPosition(
    mobileTarget,
    { width: 340, height: 200 },
    { width: 390, height: 844 },
    'bottom'
  );
  assert.equal(mobilePos.overlapsTarget, false);
  assert.ok(mobilePos.left >= 12);
  assert.ok(mobilePos.left + 340 <= 390 - 12);

  const tooltipBox = {
    top: mobilePos.top,
    left: mobilePos.left,
    width: 340,
    height: 200,
    right: mobilePos.left + 340,
    bottom: mobilePos.top + 200,
  };
  assert.equal(rectsOverlap(tooltipBox, mobileTarget), false);
});

test('computeScrollTargetY keeps target inside comfortable viewport band and clamped to document bounds', () => {
  const y = computeScrollTargetY(1500, 120, 900, 3200, 'bottom');
  assert.ok(y > 0 && y < 3200 - 900);
  const targetViewportTop = 1500 - y;
  assert.ok(targetViewportTop >= 80, `expected target below sticky header, got ${targetViewportTop}`);
  assert.ok(targetViewportTop <= 500, `expected room below target, got ${targetViewportTop}`);

  // Near top of page clamps to 0
  assert.equal(computeScrollTargetY(40, 48, 900, 3200, 'top'), 0);
  // Near bottom clamps to maxScroll
  assert.equal(computeScrollTargetY(3100, 60, 900, 3200, 'bottom'), 2300);
});
