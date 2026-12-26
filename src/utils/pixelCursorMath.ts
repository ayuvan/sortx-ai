export const CURSOR_LERP_FACTOR = 0.16;
export const HOLD_START_DELAY_MS = 180;
export const HOLD_DURATION_MS = 1000;
export const HOLD_SEGMENT_COUNT = 5;
export const HOLD_MAX_DRAG_PX = 18;

export const INTERACTIVE_TARGET_SELECTOR = [
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="tab"]',
  '[role="link"]',
  '[data-interactive="true"]',
  'canvas[data-testid="autumn-park-canvas"]',
].join(', ');

export interface HoldProgress {
  pct: number;
  filledCount: number;
  isComplete: boolean;
}

export function lerpAxis(current: number, target: number, factor: number = CURSOR_LERP_FACTOR): number {
  return current + (target - current) * factor;
}

export function computeHoldProgress(
  elapsedMs: number,
  durationMs: number = HOLD_DURATION_MS,
  segmentCount: number = HOLD_SEGMENT_COUNT
): HoldProgress {
  if (durationMs <= 0) {
    return { pct: 1, filledCount: segmentCount, isComplete: true };
  }
  const pct = Math.min(1, Math.max(0, elapsedMs / durationMs));
  const filledCount = pct > 0 ? Math.min(segmentCount, Math.ceil(pct * segmentCount)) : 0;
  return {
    pct,
    filledCount,
    isComplete: pct >= 1,
  };
}

export function shouldCancelHoldOnDrag(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  maxDragPx: number = HOLD_MAX_DRAG_PX
): boolean {
  const dx = currentX - startX;
  const dy = currentY - startY;
  return dx * dx + dy * dy > maxDragPx * maxDragPx;
}

export function isEditableTag(tagName: string | undefined, isContentEditable = false): boolean {
  if (isContentEditable) return true;
  if (!tagName) return false;
  const upper = tagName.toUpperCase();
  return upper === 'INPUT' || upper === 'TEXTAREA' || upper === 'SELECT';
}

export function pickDoubleClickPopLabel(randomValue: number): '+2x' | 'CRIT!' {
  return randomValue > 0.5 ? '+2x' : 'CRIT!';
}
