export type TourPlacement = 'top' | 'bottom' | 'left' | 'right';
export type TourCompletionStatus = 'completed' | 'skipped';

export interface TourStepDefinition {
  id: string;
  targetSelector: string;
  fallbackSelector?: string;
  title: string;
  description: string;
  preferredPlacement: TourPlacement;
  padding?: number;
}

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface TooltipPositionResult {
  top: number;
  left: number;
  placement: TourPlacement;
  arrowOffset: number;
  overlapsTarget: boolean;
}

export interface TourFlowState {
  open: boolean;
  phase: 'steps' | 'complete';
  stepIndex: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?: (key: string) => void;
}

export const AI_SORTER_TOUR_STORAGE_KEY = 'sortx_ai_sorter_tour_status_v1';

export type TourInputTab = 'search' | 'photo' | 'batch';

export const AI_SORTER_TOUR_STEPS: readonly TourStepDefinition[] = [
  {
    id: 'waste-search',
    targetSelector: '#custom-waste-input[data-tour="waste-search-input"]',
    title: 'Search Any Waste Item',
    description:
      'Type any household item—such as a pizza box, used battery, or tea bag—to look up its verified bin and preparation rule.',
    preferredPlacement: 'bottom',
    padding: 6,
  },
  {
    id: 'check-bin',
    targetSelector: '#check-bin-search-btn[data-tour="check-bin-btn"]',
    title: 'Check Bin & Sort',
    description:
      'Click the magnifying glass (Check Bin) icon on the left of the search bar to verify the exact waste stream, review disposal warnings, and launch the item into the 3D sorter.',
    preferredPlacement: 'bottom',
    padding: 6,
  },
  {
    id: 'image-upload',
    targetSelector: '#multi-image-dropzone[data-tour="image-upload-zone"]',
    title: 'Upload Waste Images',
    description:
      'Drag and drop waste photos into this Photo Scan upload area—or use the photo-upload icon on the right side of the Search bar for a quick single scan—to identify items with AI vision (JPG, PNG, or WEBP).',
    preferredPlacement: 'top',
    padding: 8,
  },
  {
    id: 'camera-capture',
    targetSelector: '#camera-capture-btn[data-tour="camera-capture-btn"]',
    title: 'Live Camera Capture',
    description:
      'Click Open Camera directly from here to open your device camera, snap waste items in real time, and queue them straight into your batch.',
    preferredPlacement: 'top',
    padding: 6,
  },
  {
    id: 'multi-image-selection',
    targetSelector: '#multi-image-browse-btn[data-tour="multi-image-browse-btn"]',
    title: 'Multiple Image Selection',
    description:
      'Click Browse Files (or Add More Images) to select up to 8 photos at once, add more images anytime, and analyze every item together into Wet, Dry, Sanitary, or Special waste.',
    preferredPlacement: 'top',
    padding: 6,
  },
  {
    id: 'four-bin-classification',
    targetSelector: '[data-tour="four-bin-counters"]',
    fallbackSelector: '[data-tour="catalog-filter-tabs"]',
    title: 'Four-Bin Waste Classification',
    description:
      'Track sorted items live across all four streams: Dry (Blue), Wet (Green), Sanitary (Red), and Special (Black/Yellow).',
    preferredPlacement: 'top',
    padding: 8,
  },
  {
    id: 'catalog-filters',
    targetSelector: '[data-tour="catalog-filter-tabs"]',
    title: 'Waste Catalog Filters',
    description:
      'Filter the 26-item practice catalog by Dry, Wet, Sanitary, Special, or Remaining items—and click any card or checkbox to sort in 3D.',
    preferredPlacement: 'bottom',
    padding: 6,
  },
  {
    id: 'import-waste-list',
    targetSelector: '#import-waste-list-zone[data-tour="import-waste-list"]',
    title: 'Import a Waste List',
    description:
      'Upload a .txt or .json file—or download a sample template—to classify and queue an entire list of waste items in one step.',
    preferredPlacement: 'top',
    padding: 8,
  },
  {
    id: 'review-reports',
    targetSelector: '#review-reports-btn[data-tour="review-reports-btn"]',
    title: 'Sorting Results & Review Reports',
    description:
      'Watch live sorting status below the 3D stage, and open Review Reports here to inspect or approve community item reports.',
    preferredPlacement: 'bottom',
    padding: 6,
  },
  {
    id: 'reset-lab',
    targetSelector: '#reset-lab-btn[data-tour="reset-lab-btn"]',
    title: 'Reset Your Session',
    description:
      'Use Reset anytime to clear bin counters, empty active search cards, and begin a fresh sorting run.',
    preferredPlacement: 'bottom',
    padding: 6,
  },
  {
    id: 'impact-profile-modes',
    targetSelector: '[data-testid="profile-switcher"]',
    title: 'User & Developer Modes',
    description:
      'Switch between User Mode for a simple environmental impact summary and Developer Mode for calculation methodology, emission factors, and technical details.',
    preferredPlacement: 'bottom',
    padding: 6,
  },
];

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readAiSorterTourStatus(
  storage: StorageLike | null = getDefaultStorage()
): TourCompletionStatus | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AI_SORTER_TOUR_STORAGE_KEY);
    if (raw === 'completed' || raw === 'skipped') return raw;
    return null;
  } catch {
    return null;
  }
}

export function saveAiSorterTourStatus(
  status: TourCompletionStatus,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(AI_SORTER_TOUR_STORAGE_KEY, status);
    return true;
  } catch {
    return false;
  }
}

export function hasCompletedOrSkippedAiSorterTour(
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  return readAiSorterTourStatus(storage) !== null;
}

/**
 * Returns true only when the browser is on the Try SortX AI page route
 * (`#/ai-sorter` or `?autostart=1`), never on Company Home (`#/`),
 * `#stage-top`, `#catalog`, `#impact`, or other hash sections.
 */
export function isTrySortxAiRoute(hash: string, search: string): boolean {
  const normalizedHash = hash.trim().toLowerCase();
  if (normalizedHash === '#/ai-sorter' || normalizedHash.startsWith('#/ai-sorter?')) {
    return true;
  }
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  if (params.get('autostart') === '1' && normalizedHash === '') {
    return true;
  }
  return false;
}

export function shouldAutoLaunchAiSorterTour(
  hash: string,
  search: string,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!isTrySortxAiRoute(hash, search)) return false;
  return !hasCompletedOrSkippedAiSorterTour(storage);
}

export function createInitialTourState(open = false): TourFlowState {
  return {
    open,
    phase: 'steps',
    stepIndex: 0,
  };
}

export function advanceTourState(
  state: TourFlowState,
  totalSteps: number = AI_SORTER_TOUR_STEPS.length
): TourFlowState {
  if (!state.open) return state;
  if (state.phase === 'complete') {
    return { open: false, phase: 'steps', stepIndex: 0 };
  }
  if (state.stepIndex >= totalSteps - 1) {
    return { open: true, phase: 'complete', stepIndex: totalSteps - 1 };
  }
  return { open: true, phase: 'steps', stepIndex: state.stepIndex + 1 };
}

export function retreatTourState(
  state: TourFlowState,
  totalSteps: number = AI_SORTER_TOUR_STEPS.length
): TourFlowState {
  if (!state.open) return state;
  if (state.phase === 'complete') {
    return { open: true, phase: 'steps', stepIndex: Math.max(0, totalSteps - 1) };
  }
  if (state.stepIndex <= 0) {
    return state;
  }
  return { open: true, phase: 'steps', stepIndex: state.stepIndex - 1 };
}

/**
 * Returns the input hub tab (`search` | `photo` | `batch`) that must be active
 * for the given guided tour step so its target control is visible immediately.
 */
export function getRequiredInputTabForTourStep(stepId: string | undefined): TourInputTab | null {
  if (stepId === 'waste-search' || stepId === 'check-bin') return 'search';
  if (
    stepId === 'image-upload' ||
    stepId === 'camera-capture' ||
    stepId === 'multi-image-selection'
  ) {
    return 'photo';
  }
  if (stepId === 'import-waste-list') return 'batch';
  return null;
}

export function expandRect(rect: RectBox, padding: number): RectBox {
  const top = rect.top - padding;
  const left = rect.left - padding;
  const width = rect.width + padding * 2;
  const height = rect.height + padding * 2;
  return {
    top,
    left,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

export function rectsOverlap(a: RectBox, b: RectBox, epsilon = 0): boolean {
  return (
    a.left < b.right - epsilon &&
    a.right > b.left + epsilon &&
    a.top < b.bottom - epsilon &&
    a.bottom > b.top + epsilon
  );
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

function makeBox(top: number, left: number, width: number, height: number): RectBox {
  return { top, left, width, height, right: left + width, bottom: top + height };
}

function placementOrder(
  preferred: TourPlacement,
  isNarrowViewport: boolean
): TourPlacement[] {
  if (isNarrowViewport) {
    const verticalFirst: TourPlacement[] =
      preferred === 'top' ? ['top', 'bottom'] : ['bottom', 'top'];
    return [...verticalFirst, 'right', 'left'];
  }
  const map: Record<TourPlacement, TourPlacement[]> = {
    bottom: ['bottom', 'top', 'right', 'left'],
    top: ['top', 'bottom', 'right', 'left'],
    right: ['right', 'left', 'bottom', 'top'],
    left: ['left', 'right', 'bottom', 'top'],
  };
  return map[preferred];
}

export function computeTooltipPosition(
  targetRect: RectBox,
  tooltipSize: { width: number; height: number },
  viewport: ViewportSize,
  preferredPlacement: TourPlacement,
  options?: {
    gap?: number;
    margin?: number;
    stickyTopOffset?: number;
  }
): TooltipPositionResult {
  const gap = options?.gap ?? 14;
  const margin = options?.margin ?? 12;
  const stickyTopOffset = options?.stickyTopOffset ?? 76;

  const width = Math.min(tooltipSize.width, Math.max(220, viewport.width - margin * 2));
  const height = tooltipSize.height;
  const isNarrow = viewport.width < 640;

  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;

  const candidates = placementOrder(preferredPlacement, isNarrow).map((placement) => {
    let rawTop = 0;
    let rawLeft = 0;

    if (placement === 'bottom') {
      rawTop = targetRect.bottom + gap;
      rawLeft = clamp(targetCenterX - width / 2, margin, viewport.width - width - margin);
    } else if (placement === 'top') {
      rawTop = targetRect.top - height - gap;
      rawLeft = clamp(targetCenterX - width / 2, margin, viewport.width - width - margin);
    } else if (placement === 'right') {
      rawLeft = targetRect.right + gap;
      rawTop = clamp(targetCenterY - height / 2, stickyTopOffset, viewport.height - height - margin);
    } else {
      rawLeft = targetRect.left - width - gap;
      rawTop = clamp(targetCenterY - height / 2, stickyTopOffset, viewport.height - height - margin);
    }

    const box = makeBox(rawTop, rawLeft, width, height);
    const fitsViewport =
      box.top >= stickyTopOffset &&
      box.bottom <= viewport.height - margin &&
      box.left >= margin &&
      box.right <= viewport.width - margin;
    const overlaps = rectsOverlap(box, targetRect, 1);

    const arrowOffset =
      placement === 'top' || placement === 'bottom'
        ? clamp(targetCenterX - box.left, 24, width - 24)
        : clamp(targetCenterY - box.top, 24, height - 24);

    return { placement, box, fitsViewport, overlaps, arrowOffset };
  });

  // 1. Ideal: completely inside viewport AND zero overlap with target.
  const ideal = candidates.find((c) => c.fitsViewport && !c.overlaps);
  if (ideal) {
    return {
      top: Math.round(ideal.box.top),
      left: Math.round(ideal.box.left),
      placement: ideal.placement,
      arrowOffset: Math.round(ideal.arrowOffset),
      overlapsTarget: false,
    };
  }

  // 2. Fallback: pick vertical side with the largest space outside target, clamping gently
  // without overlapping target if possible.
  const spaceAbove = targetRect.top - stickyTopOffset - gap;
  const spaceBelow = viewport.height - margin - targetRect.bottom - gap;
  const chooseTop = spaceAbove >= spaceBelow;
  const placement: TourPlacement = chooseTop ? 'top' : 'bottom';
  const left = clamp(targetCenterX - width / 2, margin, viewport.width - width - margin);

  const unclampedTop = chooseTop
    ? targetRect.top - height - gap
    : targetRect.bottom + gap;

  // Prefer keeping the tooltip inside viewport bounds; if that would overlap a giant element,
  // pin to the edge furthest from target center.
  let top = clamp(unclampedTop, stickyTopOffset, viewport.height - height - margin);
  let box = makeBox(top, left, width, height);

  if (rectsOverlap(box, targetRect, 1)) {
    const pinnedTop = stickyTopOffset;
    const pinnedBottom = Math.max(stickyTopOffset, viewport.height - height - margin);
    const topBox = makeBox(pinnedTop, left, width, height);
    const bottomBox = makeBox(pinnedBottom, left, width, height);
    if (!rectsOverlap(topBox, targetRect, 1)) {
      top = pinnedTop;
      box = topBox;
    } else if (!rectsOverlap(bottomBox, targetRect, 1)) {
      top = pinnedBottom;
      box = bottomBox;
    }
  }

  const arrowOffset = clamp(targetCenterX - left, 24, width - 24);
  return {
    top: Math.round(top),
    left: Math.round(left),
    placement,
    arrowOffset: Math.round(arrowOffset),
    overlapsTarget: rectsOverlap(box, targetRect, 1),
  };
}

/**
 * Computes the ideal document scrollY so that both the target element and its
 * accompanying tooltip have clear breathing room inside the viewport.
 */
export function computeScrollTargetY(
  targetDocTop: number,
  targetHeight: number,
  viewportHeight: number,
  documentHeight: number,
  preferredPlacement: TourPlacement,
  stickyHeaderHeight = 76
): number {
  const usableHeight = Math.max(240, viewportHeight - stickyHeaderHeight);
  const maxScroll = Math.max(0, documentHeight - viewportHeight);

  // Bias target slightly upward when tooltip prefers bottom, slightly downward when top.
  const anchorRatio =
    preferredPlacement === 'bottom' ? 0.28 : preferredPlacement === 'top' ? 0.62 : 0.42;

  const desiredViewportTop = stickyHeaderHeight + usableHeight * anchorRatio - targetHeight / 2;
  const clampedViewportTop = clamp(
    desiredViewportTop,
    stickyHeaderHeight + 16,
    Math.max(stickyHeaderHeight + 16, viewportHeight - targetHeight - 24)
  );

  const scrollY = targetDocTop - clampedViewportTop;
  return Math.round(clamp(scrollY, 0, maxScroll));
}
