import type { WasteCategory, WasteItem } from '../data/wasteCatalog.ts';

export const WARNING_TOAST_VISIBLE_MS = 4500;
export const WARNING_TOAST_EXIT_MS = 320;

export interface SpecialWasteWarningToast {
  /** Unique detection event key used for deduplication and React keying. */
  id: string;
  itemId: string;
  itemName: string;
  category: WasteCategory;
  /** Short explanation of why the item requires special handling. */
  message: string;
  /** Optional concise preparation tip. */
  tip?: string;
}

export interface WarningToastQueueState {
  active: SpecialWasteWarningToast | null;
  queue: SpecialWasteWarningToast[];
  seenEventKeys: string[];
}

export function createWarningToastQueueState(): WarningToastQueueState {
  return {
    active: null,
    queue: [],
    seenEventKeys: [],
  };
}

/**
 * Preserves existing Special Waste & warning detection: triggers for every item
 * classified as 'special' as well as any item carrying a disposal warning.
 */
export function shouldEmitSpecialWasteToast(item: WasteItem | null | undefined): boolean {
  if (!item) return false;
  if (item.category === 'special') return true;
  return Boolean(item.warning && item.warning.trim().length > 0);
}

export function buildSpecialWasteToast(
  item: WasteItem,
  eventKey: string = item.id
): SpecialWasteWarningToast {
  const warningText = item.warning?.trim();
  const message =
    warningText && warningText.length > 0
      ? warningText
      : 'Requires special handling — keep separate and place safely in the Black Special Waste bin.';

  return {
    id: eventKey,
    itemId: item.id,
    itemName: item.name,
    category: item.category,
    message,
    tip: item.preparationTip?.trim() || undefined,
  };
}

/**
 * Enqueues a warning toast in strict FIFO order without overlapping or duplicating
 * the same detection event key. Promotes immediately when no toast is active.
 */
export function enqueueWarningToast(
  state: WarningToastQueueState,
  toast: SpecialWasteWarningToast,
  options?: { allowDuplicate?: boolean }
): WarningToastQueueState {
  const allowDuplicate = options?.allowDuplicate ?? false;
  if (!allowDuplicate) {
    if (
      state.active?.id === toast.id ||
      state.queue.some((entry) => entry.id === toast.id) ||
      state.seenEventKeys.includes(toast.id)
    ) {
      return state;
    }
  }

  const nextSeen = state.seenEventKeys.includes(toast.id)
    ? state.seenEventKeys
    : [...state.seenEventKeys, toast.id];

  if (!state.active) {
    return {
      active: toast,
      queue: state.queue,
      seenEventKeys: nextSeen,
    };
  }

  return {
    active: state.active,
    queue: [...state.queue, toast],
    seenEventKeys: nextSeen,
  };
}

/**
 * Removes the currently visible warning and promotes the next queued warning in FIFO order.
 */
export function advanceWarningToastQueue(
  state: WarningToastQueueState
): WarningToastQueueState {
  if (state.queue.length === 0) {
    return {
      ...state,
      active: null,
      queue: [],
    };
  }

  const [nextActive, ...rest] = state.queue;
  return {
    ...state,
    active: nextActive,
    queue: rest,
  };
}

/**
 * Computes whether the sorting page floating Back-to-Top button should be visible:
 * stays hidden while scrolling down and only appears once the user is past a
 * reasonable scroll distance AND starts scrolling back up (matching HomePage).
 */
export function shouldShowLabBackToTop(
  scrollTop: number,
  lastScrollTop: number,
  maxScroll: number,
  currentlyVisible: boolean
): boolean {
  if (maxScroll <= 120) return false;
  const threshold = Math.min(380, Math.max(200, maxScroll * 0.2));
  if (scrollTop < threshold) return false;
  const delta = scrollTop - lastScrollTop;
  if (delta < -2) return true;
  if (delta > 4) return false;
  return currentlyVisible;
}
