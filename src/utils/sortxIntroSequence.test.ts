import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CURSOR_BLINK_AFTER_TYPE_MS,
  SORTX_INTRO_CAPTION,
  SORTX_INTRO_SEEN_KEY,
  computeIntroScrollChoreography,
  resolveIntroVisitMode,
} from './sortxIntroSequence.ts';

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('resolveIntroVisitMode chooses full mode on first visit or landing redirect, repeat otherwise', () => {
  assert.equal(resolveIntroVisitMode(false, memoryStorage()), 'full');
  assert.equal(resolveIntroVisitMode(true, memoryStorage({ [SORTX_INTRO_SEEN_KEY]: '1' })), 'full');
  assert.equal(resolveIntroVisitMode(true, memoryStorage()), 'full');
  assert.equal(resolveIntroVisitMode(false, memoryStorage({ [SORTX_INTRO_SEEN_KEY]: '1' })), 'repeat');
});

test('computeIntroScrollChoreography follows welcome -> full-screen hold -> theater transition', () => {
  // Start: Welcome visible, title centered, theater not started
  const start = computeIntroScrollChoreography(0);
  assert.equal(start.welcomeBgOpacity, 1);
  assert.equal(start.welcomeControlsOpacity, 1);
  assert.equal(start.titleMorph, 0);
  assert.equal(start.theaterProgress, 0);
  assert.equal(start.welcomeInteractive, true);
  assert.equal(start.headerLogoSettled, false);
  assert.equal(start.inWorkspace, false);

  // Full-screen 3D stage hold (p = 0.45): welcome gone, title settled top-left, NOT theater yet
  const hold = computeIntroScrollChoreography(0.45);
  assert.equal(hold.welcomeBgOpacity, 0);
  assert.equal(hold.welcomeControlsOpacity, 0);
  assert.equal(hold.titleMorph, 1);
  assert.equal(hold.theaterProgress, 0);
  assert.equal(hold.welcomeInteractive, false);
  assert.equal(hold.headerLogoSettled, true);
  assert.equal(hold.inWorkspace, false);

  // Mid-transition to theater (p = 0.82)
  const mid = computeIntroScrollChoreography(0.82);
  assert.ok(mid.theaterProgress > 0 && mid.theaterProgress < 1);
  assert.ok(mid.headerChromeOpacity > 0 && mid.headerChromeOpacity < 1);

  // Settled theater mode (p = 1.0)
  const end = computeIntroScrollChoreography(1);
  assert.equal(end.titleMorph, 1);
  assert.equal(end.theaterProgress, 1);
  assert.equal(end.headerChromeOpacity, 1);
  assert.equal(end.headerControlsOpacity, 1);
  assert.equal(end.inWorkspace, true);
});

test('caption copy and cursor blink duration are sane', () => {
  assert.ok(SORTX_INTRO_CAPTION.length > 20);
  assert.ok(CURSOR_BLINK_AFTER_TYPE_MS >= 1500 && CURSOR_BLINK_AFTER_TYPE_MS <= 3500);
});
