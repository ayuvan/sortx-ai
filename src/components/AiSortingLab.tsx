import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Camera,
  Check,
  Compass,
  FileText,
  Gauge,
  Leaf,
  Recycle,
  RotateCcw,
  Search,
  Shield,
  Trees,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { calculateItemImpact } from '../data/impactFactors';
import {
  ALL_CATALOG_ITEMS,
  BIN_META,
  type MaterialStream,
  type WasteCategory,
  type WasteItem,
} from '../data/wasteCatalog';
import type { FoundResponse } from '../utils/wasteSearch';
import type { PaceMode } from '../utils/trajectoryMath';
import type { GardenTheme } from '../three/gardenBackgrounds';
import {
  AI_SORTER_TOUR_STEPS,
  advanceTourState,
  createInitialTourState,
  hasCompletedOrSkippedAiSorterTour,
  isTrySortxAiRoute,
  retreatTourState,
  saveAiSorterTourStatus,
  shouldAutoLaunchAiSorterTour,
  type TourFlowState,
} from '../utils/aiSorterTour';
import { SortingStage, type StageStatus } from '../three/SortingStage';
import { GuideSearch } from './GuideSearch';
import { StageErrorBoundary } from './StageErrorBoundary';
import { ImpactBreakdown } from './ImpactBreakdown';
import { ImpactProfileSwitcher, type ImpactProfileMode } from './ImpactProfileSwitcher';
import { WasteFileUploader } from './WasteFileUploader';
import { MultiImageWasteUploader } from './MultiImageWasteUploader';
import { ReviewerPanel } from './ReviewerPanel';
import { LabAmbientBackground } from './LabAmbientBackground';
import { AiSorterGuidedTour } from './AiSorterGuidedTour';
import { SpecialWasteToast } from './SpecialWasteToast';
import { BackToTopButton } from './BackToTopButton';
import { DotField } from './DotField';
import { GlitchSortxTitle, SortxWelcomeCaption } from './SortxWelcomeGlitch';
import {
  AUTO_SORT_AFTER_CURSOR_MS,
  computeIntroScrollChoreography,
  markIntroSeen,
  resolveIntroVisitMode,
  type IntroVisitMode,
} from '../utils/sortxIntroSequence';
import {
  advanceWarningToastQueue,
  buildSpecialWasteToast,
  createWarningToastQueueState,
  enqueueWarningToast,
  shouldEmitSpecialWasteToast,
  type WarningToastQueueState,
} from '../utils/warningToastQueue';

const IDLE_STAGE: StageStatus = {
  phase: 'idle',
  activeItem: null,
  queueLength: 0,
  speedMultiplier: 1.0,
  hasWarning: false,
  idleLabel: undefined,
  binsVisible: false,
};

interface AiSortingLabProps {
  onBackHome: () => void;
  fromLanding?: boolean;
}

const STORAGE_KEY = 'data-dynamos-sorted-items-v2';

function buildWasteItemFromGuide(found: FoundResponse): WasteItem {
  const bin = found.result.bin;
  const meta = BIN_META[bin];
  const existing = ALL_CATALOG_ITEMS.find(
    (entry) =>
      entry.id === found.item.id ||
      entry.name.toLowerCase() === found.item.name.toLowerCase()
  );

  const defaultStreamMap: Record<WasteCategory, MaterialStream> = {
    dry: 'Paper & Cardboard',
    wet: 'Food Organics',
    sanitary: 'Sanitary & Hygiene',
    special: 'Special & Hazardous',
  };

  if (existing) {
    return {
      ...existing,
      id: `${existing.id}-q-${Date.now().toString(36).slice(-4)}`,
      name: found.item.name,
      category: bin,
      preparationTip: found.result.prepare || existing.preparationTip,
      reasoning: found.result.reason,
      warning: found.result.warning,
      sourceName: found.result.source_name ?? undefined,
      sourceUrl: found.result.source_url ?? undefined,
      verified: found.item.verified,
    };
  }

  const weightGrams = bin === 'wet' ? 110 : bin === 'special' ? 85 : bin === 'sanitary' ? 60 : 90;
  const stream = defaultStreamMap[bin];
  const impact = calculateItemImpact({
    id: found.item.id,
    name: found.item.name,
    category: bin,
    stream,
    weightGrams,
  });

  return {
    id: `guide-${found.item.id}-${Date.now().toString(36).slice(-4)}`,
    name: found.item.name,
    category: bin,
    stream,
    weightGrams,
    meshKind: 'custom-parcel',
    primaryColor: meta.accentCss,
    secondaryColor: '#1f282c',
    preparationTip: found.result.prepare,
    landfillTime: bin === 'wet' ? '2–6 months (methane)' : 'Varies by material',
    recoveryOutcome: found.result.reason,
    co2SavedKg: impact.co2AvoidedKg,
    energySavedKwh: impact.energySavedKwh,
    waterSavedLiters: impact.waterSavedLiters,
    compostYieldGrams: impact.compostYieldGrams,
    methanePreventedGrams: impact.methanePreventedGrams,
    reasoning: found.result.reason,
    warning: found.result.warning,
    sourceName: found.result.source_name ?? undefined,
    sourceUrl: found.result.source_url ?? undefined,
    verified: found.item.verified,
  };
}

function renderBinIcon(category: WasteCategory, className = 'w-3.5 h-3.5') {
  if (category === 'dry') return <Recycle className={className} />;
  if (category === 'wet') return <Leaf className={className} />;
  if (category === 'sanitary') return <AlertTriangle className={className} />;
  return <Shield className={className} />;
}

export function AiSortingLab({ onBackHome, fromLanding = false }: AiSortingLabProps) {
  const [visitMode] = useState<IntroVisitMode>(() =>
    resolveIntroVisitMode(Boolean(fromLanding))
  );
  const introTrackRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const headerLogoRef = useRef<HTMLButtonElement>(null);
  const autoSortTimerRef = useRef<number | null>(null);
  const userInterruptedRef = useRef(false);

  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [headerHeight, setHeaderHeight] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 112 : 64
  );
  const [logoAnchor, setLogoAnchor] = useState<{ cx: number; cy: number }>({
    cx: 68,
    cy: 32,
  });
  const [introProgress, setIntroProgress] = useState(0);

  const [sortedItems, setSortedItems] = useState<WasteItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [pendingQueue, setPendingQueue] = useState<WasteItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inFlightIds, setInFlightIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<'all' | WasteCategory | 'remaining'>('all');

  const [stageStatus, setStageStatus] = useState<StageStatus>(IDLE_STAGE);
  const [stageFailed, setStageFailed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [paceMode, setPaceMode] = useState<PaceMode>('auto');
  const [gardenTheme, setGardenTheme] = useState<GardenTheme>(() =>
    Math.random() < 0.5 ? 'sakura' : 'voxel'
  );
  const [warningQueueState, setWarningQueueState] = useState<WarningToastQueueState>(
    createWarningToastQueueState
  );
  const labRootRef = useRef<HTMLDivElement>(null);
  const [resetSignal, setResetSignal] = useState(0);

  // Reviewer panel modal
  const [reviewerOpen, setReviewerOpen] = useState(false);

  // Calm task-based input hub tab state (Search | Photo Scan | Batch List)
  const [activeInputTab, setActiveInputTab] = useState<'search' | 'photo' | 'batch'>('search');

  // Impact Metrics profile mode (defaults to User Mode on open)
  const [impactProfile, setImpactProfile] = useState<ImpactProfileMode>('user');

  // Page-scoped First-Time User Guided Tour (ONLY on Try SortX AI page)
  const [tourState, setTourState] = useState<TourFlowState>(() => createInitialTourState(false));
  const [tourSeen, setTourSeen] = useState<boolean>(() => hasCompletedOrSkippedAiSorterTour());

  const choreography = useMemo(
    () => computeIntroScrollChoreography(stageFailed ? 1 : introProgress),
    [stageFailed, introProgress]
  );
  const effectiveInWorkspace = stageFailed || choreography.inWorkspace;

  // Record intro seen after initial mode has been captured cleanly (StrictMode-safe)
  useEffect(() => {
    markIntroSeen();
  }, []);

  // Measure viewport, fixed header height & header SORTX button center for seamless morph landing
  const measureGeometry = useCallback(() => {
    if (typeof window === 'undefined') return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport({ w, h });
    if (headerRef.current) {
      const hRect = headerRef.current.getBoundingClientRect();
      if (hRect.height > 0) {
        const rounded = Math.round(hRect.height);
        setHeaderHeight((prev) => (prev === rounded ? prev : rounded));
      }
    }
    if (headerLogoRef.current) {
      const rect = headerLogoRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setLogoAnchor({ cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 });
      }
    }
  }, []);

  useEffect(() => {
    measureGeometry();
    window.addEventListener('resize', measureGeometry);
    window.addEventListener('orientationchange', measureGeometry);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && headerRef.current) {
      ro = new ResizeObserver(measureGeometry);
      ro.observe(headerRef.current);
    }
    return () => {
      window.removeEventListener('resize', measureGeometry);
      window.removeEventListener('orientationchange', measureGeometry);
      ro?.disconnect();
    };
  }, [measureGeometry]);

  // Track normalized scroll progress across the sticky 250vh intro track
  useEffect(() => {
    if (stageFailed || typeof window === 'undefined') return;
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const track = introTrackRef.current;
      const vh = window.innerHeight || 1;
      const travel = track ? Math.max(1, track.offsetHeight - vh) : Math.max(1, vh * 1.5);
      const next = Math.min(1, Math.max(0, window.scrollY / travel));
      setIntroProgress((prev) => (Math.abs(prev - next) < 0.0005 ? prev : next));
    };

    const scheduleUpdate = () => {
      if (window.scrollY > 12) {
        userInterruptedRef.current = true;
        if (autoSortTimerRef.current !== null) {
          window.clearTimeout(autoSortTimerRef.current);
          autoSortTimerRef.current = null;
        }
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [stageFailed]);

  // Cancel repeat-visit auto-scroll if user starts interacting manually
  useEffect(() => {
    if (visitMode !== 'repeat' || typeof window === 'undefined') return;
    const cancelAuto = () => {
      userInterruptedRef.current = true;
      if (autoSortTimerRef.current !== null) {
        window.clearTimeout(autoSortTimerRef.current);
        autoSortTimerRef.current = null;
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        e.key === ' ' ||
        e.key === 'Spacebar'
      ) {
        cancelAuto();
      }
    };
    window.addEventListener('wheel', cancelAuto, { passive: true });
    window.addEventListener('touchmove', cancelAuto, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', cancelAuto);
      window.removeEventListener('touchmove', cancelAuto);
      window.removeEventListener('keydown', onKeyDown);
      if (autoSortTimerRef.current !== null) {
        window.clearTimeout(autoSortTimerRef.current);
        autoSortTimerRef.current = null;
      }
    };
  }, [visitMode]);

  const getTheaterScrollY = useCallback(() => {
    if (typeof window === 'undefined' || stageFailed) return 0;
    const track = introTrackRef.current;
    const vh = window.innerHeight || 1;
    const travel = track ? Math.max(0, track.offsetHeight - vh) : Math.round(vh * 1.5);
    return travel;
  }, [stageFailed]);

  const handleStartSortingScroll = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (autoSortTimerRef.current !== null) {
      window.clearTimeout(autoSortTimerRef.current);
      autoSortTimerRef.current = null;
    }
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targetY = getTheaterScrollY();
    window.scrollTo({
      top: targetY,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [getTheaterScrollY]);

  const handleManualSortNow = useCallback(() => {
    userInterruptedRef.current = true;
    handleStartSortingScroll();
  }, [handleStartSortingScroll]);

  const handleCaptionAndCursorDone = useCallback(() => {
    if (visitMode !== 'repeat' || stageFailed || typeof window === 'undefined') return;
    if (userInterruptedRef.current || window.scrollY > 16) return;
    autoSortTimerRef.current = window.setTimeout(() => {
      autoSortTimerRef.current = null;
      if (!userInterruptedRef.current && window.scrollY <= 16) {
        handleStartSortingScroll();
      }
    }, AUTO_SORT_AFTER_CURSOR_MS);
  }, [visitMode, stageFailed, handleStartSortingScroll]);

  // Automatically reveal the matching input tab whenever the guided tour highlights a feature inside it
  useEffect(() => {
    if (!tourState.open || tourState.phase !== 'steps') return;
    const step = AI_SORTER_TOUR_STEPS[tourState.stepIndex];
    if (!step) return;
    if (step.id === 'waste-search' || step.id === 'check-bin') {
      setActiveInputTab('search');
    } else if (
      step.id === 'image-upload' ||
      step.id === 'camera-capture' ||
      step.id === 'multi-image-selection'
    ) {
      setActiveInputTab('photo');
    } else if (step.id === 'import-waste-list') {
      setActiveInputTab('batch');
    }
  }, [tourState.open, tourState.phase, tourState.stepIndex]);

  // Delay guided tour auto-launch until user enters the theater/search workspace (fires once per visit)
  const tourAutoLaunchedRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !effectiveInWorkspace || tourAutoLaunchedRef.current) {
      return;
    }
    if (!shouldAutoLaunchAiSorterTour(window.location.hash, window.location.search)) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (
        !tourAutoLaunchedRef.current &&
        shouldAutoLaunchAiSorterTour(window.location.hash, window.location.search)
      ) {
        tourAutoLaunchedRef.current = true;
        setTourState(createInitialTourState(true));
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [effectiveInWorkspace]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      if (!isTrySortxAiRoute(window.location.hash, window.location.search)) {
        setTourState((prev) => (prev.open ? createInitialTourState(false) : prev));
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTourNext = useCallback(() => {
    setTourState((prev) => {
      const next = advanceTourState(prev);
      if (next.phase === 'complete' || !next.open) {
        saveAiSorterTourStatus('completed');
        setTourSeen(true);
      }
      return next;
    });
  }, []);

  const handleTourBack = useCallback(() => {
    setTourState((prev) => retreatTourState(prev));
  }, []);

  const handleTourSkip = useCallback(() => {
    saveAiSorterTourStatus('skipped');
    setTourSeen(true);
    setTourState(createInitialTourState(false));
  }, []);

  const handleTourComplete = useCallback(() => {
    saveAiSorterTourStatus('completed');
    setTourSeen(true);
    setTourState(createInitialTourState(false));
  }, []);

  const handleReplayTour = useCallback(() => {
    setReviewerOpen(false);
    setTourState(createInitialTourState(true));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sortedItems));
    } catch {
      // Ignore storage errors
    }
  }, [sortedItems]);

  const sortedIdSet = useMemo(() => new Set(sortedItems.map((i) => i.id)), [sortedItems]);
  const counts = useMemo(() => {
    const c = { dry: 0, wet: 0, sanitary: 0, special: 0 };
    sortedItems.forEach((i) => {
      if (i.category in c) c[i.category] += 1;
    });
    return c;
  }, [sortedItems]);

  const remainingCatalogItems = useMemo(
    () => ALL_CATALOG_ITEMS.filter((item) => !sortedIdSet.has(item.id) && !inFlightIds.has(item.id)),
    [sortedIdSet, inFlightIds]
  );

  const visibleCatalog = useMemo(() => {
    return ALL_CATALOG_ITEMS.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'remaining') return !sortedIdSet.has(item.id);
      return item.category === filter;
    });
  }, [filter, sortedIdSet]);

  const enqueueItems = useCallback((items: WasteItem[]) => {
    if (items.length === 0) return;
    if (stageFailed) {
      // No 3D view to animate them, so record the items straight away and queue warnings in order.
      setSortedItems((prev) => [...prev, ...items]);
      const warningItems = items.filter((item) => shouldEmitSpecialWasteToast(item));
      if (warningItems.length > 0) {
        setWarningQueueState((prev) =>
          warningItems.reduce(
            (acc, item) => enqueueWarningToast(acc, buildSpecialWasteToast(item, item.id)),
            prev
          )
        );
      }
    } else {
      setInFlightIds((prev) => {
        const next = new Set(prev);
        items.forEach((i) => next.add(i.id));
        return next;
      });
      setPendingQueue((prev) => [...prev, ...items]);
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      items.forEach((i) => next.delete(i.id));
      return next;
    });
  }, [stageFailed]);

  // Called when WebGL is missing or the 3D view breaks. Items it was still
  // holding are released, so they can be picked again.
  const handleStageError = useCallback(() => {
    setStageFailed(true);
    setPendingQueue([]);
    setInFlightIds(new Set());
    setStageStatus(IDLE_STAGE);
  }, []);

  const handleConsumeQueueBatch = useCallback((consumedIds: string[]) => {
    const consumedSet = new Set(consumedIds);
    setPendingQueue((prev) => prev.filter((item) => !consumedSet.has(item.id)));
  }, []);

  const handleItemSorted = useCallback((item: WasteItem) => {
    setInFlightIds((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
    setSortedItems((prev) => {
      if (prev.some((existing) => existing.id === item.id)) return prev;
      return [...prev, item];
    });
  }, []);

  const handleItemClick = (item: WasteItem) => {
    if (sortedIdSet.has(item.id) || inFlightIds.has(item.id)) return;
    enqueueItems([item]);
  };

  const toggleSelect = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (sortedIdSet.has(id) || inFlightIds.has(id)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSortSelected = () => {
    const items = ALL_CATALOG_ITEMS.filter(
      (i) => selectedIds.has(i.id) && !sortedIdSet.has(i.id) && !inFlightIds.has(i.id)
    );
    enqueueItems(items);
  };

  const handleSortAllRemaining = () => {
    enqueueItems(remainingCatalogItems);
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: getTheaterScrollY(),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const scrollToLabSection = useCallback(
    (sectionId: 'stage-top' | 'waste-catalog-list' | 'impact') => {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

      if (sectionId === 'stage-top') {
        window.scrollTo({ top: getTheaterScrollY(), behavior });
        return;
      }

      const target = document.getElementById(sectionId);
      target?.scrollIntoView({ behavior, block: 'start' });
    },
    [getTheaterScrollY]
  );

  const handleImpactProfileChange = useCallback(
    (nextMode: ImpactProfileMode) => {
      setImpactProfile(nextMode);
      if (typeof window === 'undefined') return;
      const impactEl = document.getElementById('impact');
      if (!impactEl) return;
      const rect = impactEl.getBoundingClientRect();
      // Gently bring the Impact section into view when switching from above or below
      if (rect.top > window.innerHeight * 0.65 || rect.bottom < 80) {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        impactEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    },
    []
  );

  const handleReset = () => {
    setSortedItems([]);
    setPendingQueue([]);
    setInFlightIds(new Set());
    setSelectedIds(new Set());
    setWarningQueueState(createWarningToastQueueState());
    setResetSignal((s) => s + 1);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const statusHeadline = useMemo(() => {
    if (stageStatus.phase === 'idle') {
      if (sortedItems.length >= ALL_CATALOG_ITEMS.length) {
        return 'All catalog items sorted';
      }
      if (!stageStatus.binsVisible) {
        return 'Garden Tour · Search an item or click below to reveal bins and sort';
      }
      return 'Ready · Search an item or click below to sort in 3D';
    }
    const name = stageStatus.activeItem?.name || 'Item';
    const cat = stageStatus.activeItem?.category || 'dry';
    const targetBin = BIN_META[cat]?.label ?? 'Dry Waste';
    if (stageStatus.phase === 'spawning') return `Loading · ${name}`;
    if (stageStatus.phase === 'showing') return `Showing · ${name}`;
    if (stageStatus.phase === 'throwing') return `Throwing ${name} → ${targetBin}`;
    return `Securing ${targetBin} bin`;
  }, [stageStatus, sortedItems.length]);

  const activeCategory = stageStatus.activeItem?.category;
  const activeWarning = stageStatus.activeItem?.warning?.trim() || null;
  const hasActiveSpecialHandling = shouldEmitSpecialWasteToast(stageStatus.activeItem);

  // Enqueue a non-blocking Special Waste toast whenever a Special Waste / warning item is detected
  useEffect(() => {
    if (stageStatus.phase === 'idle') return;
    const item = stageStatus.activeItem;
    if (!shouldEmitSpecialWasteToast(item) || !item) return;
    setWarningQueueState((prev) =>
      enqueueWarningToast(prev, buildSpecialWasteToast(item, item.id))
    );
  }, [stageStatus.phase, stageStatus.activeItem]);

  const handleToastDismissComplete = useCallback(() => {
    setWarningQueueState((prev) => advanceWarningToastQueue(prev));
  }, []);

  const handleReplayActiveWarningToast = useCallback(() => {
    const item = stageStatus.activeItem;
    if (!item || !shouldEmitSpecialWasteToast(item)) return;
    setWarningQueueState((prev) =>
      enqueueWarningToast(
        prev,
        buildSpecialWasteToast(item, `${item.id}-replay-${Date.now()}`),
        { allowDuplicate: true }
      )
    );
  }, [stageStatus.activeItem]);

  const glassStyle = useMemo<React.CSSProperties>(() => {
    if (stageStatus.phase === 'idle' || !activeCategory) {
      return {
        background:
          'linear-gradient(120deg, rgba(255,255,255,0.09) 0%, rgba(59,169,118,0.14) 50%, rgba(255,255,255,0.04) 100%)',
        borderColor: 'rgba(255,255,255,0.16)',
      };
    }
    if (activeWarning) {
      return {
        background:
          'linear-gradient(120deg, rgba(242,166,90,0.18) 0%, rgba(227,84,88,0.12) 55%, rgba(255,255,255,0.05) 100%)',
        borderColor: 'rgba(242,166,90,0.48)',
      };
    }
    const accent = BIN_META[activeCategory].accentCss;
    return {
      background: `linear-gradient(120deg, rgba(255,255,255,0.09) 0%, ${accent}28 52%, rgba(255,255,255,0.04) 100%)`,
      borderColor: `${accent}66`,
    };
  }, [stageStatus.phase, activeCategory, activeWarning]);

  const phaseLabel = useMemo(() => {
    if (stageStatus.phase === 'idle') return 'Ready';
    if (stageStatus.phase === 'spawning') return 'Loading';
    if (stageStatus.phase === 'showing') return 'Showing';
    if (stageStatus.phase === 'throwing') return 'Launching';
    return 'Securing Bin';
  }, [stageStatus.phase]);

  // Interpolate full-screen 3D stage -> elevated theater frame directly beneath fixed header
  const padX = viewport.w >= 768 ? 40 : viewport.w >= 640 ? 24 : 16;
  const theaterW = Math.max(280, Math.min(1320, viewport.w) - padX * 2);
  const theaterTop = headerHeight + 12;
  const theaterH =
    viewport.h < 520
      ? Math.round(Math.min(320, Math.max(190, viewport.h - theaterTop - 16)))
      : Math.round(Math.min(460, Math.max(280, viewport.h * 0.48)));
  const theaterLeft = Math.round((viewport.w - theaterW) / 2);

  const tStage = choreography.theaterProgress;
  const stageLeft = theaterLeft * tStage;
  const stageTop = theaterTop * tStage;
  const stageWidth = viewport.w + (theaterW - viewport.w) * tStage;
  const stageHeight = viewport.h + (theaterH - viewport.h) * tStage;
  const stageRadius = 18 * tStage;
  const workspaceMarginTop = stageFailed ? 0 : Math.round(theaterTop + theaterH + 16 - viewport.h);

  // Interpolate glitching "SORTX" hero title smoothly into the fixed header's top-left logo slot
  const heroFontPx = Math.min(131.2, Math.max(57.6, viewport.w * 0.11));
  const startCenterX = viewport.w / 2;
  const startCenterY = viewport.h / 2 - (viewport.w < 640 ? 52 : 48);
  const tTitle = choreography.titleMorph;
  const titleScale = 1 + (18 / heroFontPx - 1) * tTitle;
  const titleTx = (logoAnchor.cx - startCenterX) * tTitle;
  const titleTy = (logoAnchor.cy - startCenterY) * tTitle;
  const titleLetterSpacingEm = 0.14 + (-0.025 - 0.14) * tTitle;
  const showFlyingTitle = !stageFailed && !choreography.headerLogoSettled;
  const showDotField = !stageFailed && choreography.welcomeBgOpacity > 0.005;

  return (
    <div
      ref={labRootRef}
      id="stage-top"
      data-intro-mode={visitMode}
      data-intro-progress={stageFailed ? '1.000' : introProgress.toFixed(3)}
      className="relative isolate min-h-screen bg-[#08100d] text-[var(--color-lab-ink)] overflow-x-clip"
      data-state={stageStatus.phase}
    >
      <LabAmbientBackground />

      {/* ── Fixed Top Bar (smoothly fades in as theater settles; SORTX lands top-left) ── */}
      <header
        ref={headerRef}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
        className="fixed top-0 left-0 right-0 z-40 pointer-events-none"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#0e1613]/92 backdrop-blur-md border-b border-[var(--color-lab-border)]"
          style={{ opacity: choreography.headerChromeOpacity }}
        />
        <div className="relative max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 py-2.5 sm:py-0 min-h-16 sm:h-16 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 lg:gap-x-6">
          <button
            ref={headerLogoRef}
            type="button"
            onClick={onBackHome}
            data-testid="header-sortx-logo"
            style={{
              opacity: choreography.headerLogoSettled ? 1 : 0,
              pointerEvents: choreography.headerLogoSettled ? 'auto' : 'none',
              backgroundColor:
                choreography.headerChromeOpacity < 0.98
                  ? `rgba(14, 22, 19, ${(0.72 * (1 - choreography.headerChromeOpacity)).toFixed(3)})`
                  : 'transparent',
              borderColor:
                choreography.headerChromeOpacity < 0.98
                  ? `rgba(167, 243, 208, ${(0.22 * (1 - choreography.headerChromeOpacity)).toFixed(3)})`
                  : 'transparent',
            }}
            className="order-1 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-[#6de0aa] transition-colors rounded-lg border px-2.5 py-1 -ml-2.5"
          >
            SORTX
          </button>

          <nav
            style={{
              opacity: choreography.headerControlsOpacity,
              pointerEvents: choreography.headerControlsOpacity > 0.25 ? 'auto' : 'none',
            }}
            className="order-2 hidden lg:flex items-center gap-6 text-sm font-medium text-[var(--color-lab-muted)]"
          >
            <button
              type="button"
              onClick={() => scrollToLabSection('stage-top')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              3D Stage
            </button>
            <button
              type="button"
              onClick={() => scrollToLabSection('waste-catalog-list')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Waste Catalog
            </button>
            <button
              type="button"
              onClick={() => scrollToLabSection('impact')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Impact Metrics
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Company Home</span>
            </button>
          </nav>

          <div className="contents sm:flex sm:items-center sm:gap-3 sm:shrink-0 sm:order-3">
            <div
              style={{
                opacity: choreography.headerControlsOpacity,
                pointerEvents: choreography.headerControlsOpacity > 0.25 ? 'auto' : 'none',
              }}
              className="order-3 w-full flex justify-center sm:order-none sm:w-auto sm:justify-end"
            >
              <ImpactProfileSwitcher
                value={impactProfile}
                onChange={handleImpactProfileChange}
                testIdPrefix="profile-switcher"
              />
            </div>

            <button
              type="button"
              data-testid="header-sort-all-btn"
              onClick={remainingCatalogItems.length > 0 ? handleSortAllRemaining : handleReset}
              style={{
                opacity: choreography.headerControlsOpacity,
                pointerEvents: choreography.headerControlsOpacity > 0.25 ? 'auto' : 'none',
              }}
              className="order-2 sm:order-none sortx-pearl-btn shrink-0"
            >
              <div className="sortx-pearl-wrap">
                <p>
                  <span className="sortx-pearl-spark sortx-pearl-spark-idle" aria-hidden="true">✧</span>
                  <span className="sortx-pearl-spark sortx-pearl-spark-hover" aria-hidden="true">✦</span>
                  {remainingCatalogItems.length > 0
                    ? `Sort All (${remainingCatalogItems.length})`
                    : 'Reset Lab'}
                </p>
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* ── Flying Emerald Matrix Glitch "SORTX" Title (morphs into top-left header slot) ── */}
      {showFlyingTitle && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 pointer-events-none"
        >
          <div
            style={{
              position: 'absolute',
              left: `${startCenterX}px`,
              top: `${startCenterY}px`,
              transform: `translate(-50%, -50%) translate3d(${titleTx}px, ${titleTy}px, 0) scale(${titleScale})`,
              transformOrigin: 'center center',
              willChange: 'transform',
            }}
          >
            <GlitchSortxTitle
              active={tTitle < 0.22}
              style={{
                fontSize: `${heroFontPx}px`,
                letterSpacing: `${titleLetterSpacingEm}em`,
                textShadow:
                  tTitle > 0.72
                    ? 'none'
                    : `0 0 ${22 * (1 - tTitle)}px rgba(16, 185, 129, ${(0.48 * (1 - tTitle)).toFixed(3)}), 0 0 ${48 * (1 - tTitle)}px rgba(5, 150, 105, ${(0.3 * (1 - tTitle)).toFixed(3)})`,
              }}
            />
          </div>
        </div>
      )}

      <main className="relative z-10">
        {/* ── 3D Four-Bin Interactive Sorting Stage (Sticky 250vh Welcome -> Full-Screen -> Theater Track) ── */}
        {stageFailed ? (
          <section className="max-w-[1320px] mx-auto px-6 md:px-10 pt-24">
            <p
              role="status"
              data-testid="stage-fallback"
              className="px-4 py-3 rounded-lg bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)] text-sm"
            >
              The 3D view cannot run on this device. You can still search for any item below.
            </p>
          </section>
        ) : (
          <div
            ref={introTrackRef}
            data-testid="sortx-intro-track"
            className="relative w-full"
            style={{ height: '250vh' }}
          >
            <div className="sticky top-0 h-screen supports-[height:100dvh]:h-[100dvh] w-full overflow-hidden">
              {/* Morphing 3D Stage Frame */}
              <section
                data-testid="sorting-stage-frame"
                style={{
                  position: 'absolute',
                  left: `${stageLeft}px`,
                  top: `${stageTop}px`,
                  width: `${stageWidth}px`,
                  height: `${stageHeight}px`,
                  borderRadius: `${stageRadius}px`,
                  border:
                    tStage > 0.02
                      ? `1px solid rgba(52, 199, 136, ${(0.24 * tStage).toFixed(3)})`
                      : 'none',
                  boxShadow:
                    tStage > 0.02
                      ? `0 24px 60px -18px rgba(0, 0, 0, ${(0.62 * tStage).toFixed(3)}), 0 0 0 1px rgba(110, 231, 183, ${(0.06 * tStage).toFixed(3)})`
                      : 'none',
                }}
                className="bg-[var(--color-lab-bg)] overflow-hidden"
              >
                <StageErrorBoundary onError={handleStageError}>
                  <SortingStage
                    pendingQueue={pendingQueue}
                    onConsumeQueueBatch={handleConsumeQueueBatch}
                    onItemSorted={handleItemSorted}
                    onStatusChange={setStageStatus}
                    soundEnabled={soundEnabled}
                    paceMode={paceMode}
                    gardenTheme={gardenTheme}
                    resetSignal={resetSignal}
                    onError={handleStageError}
                  />
                </StageErrorBoundary>

                {/* Stage Chrome Overlays fade in once welcome clears */}
                <div
                  style={{
                    opacity: choreography.stageOverlayOpacity,
                    pointerEvents: choreography.stageOverlayOpacity > 0.35 ? 'auto' : 'none',
                  }}
                >
                  {/* Idle Garden Tour View Badge (clears top-left SORTX logo during full-screen hold) */}
                  {stageStatus.phase === 'idle' &&
                    !stageStatus.binsVisible &&
                    stageStatus.idleLabel && (
                      <div
                        data-testid="idle-tour-badge"
                        style={{
                          top: `${Math.round((headerHeight + 10) * (1 - tStage) + 16 * tStage)}px`,
                        }}
                        className="absolute left-3 sm:left-6 z-10 pointer-events-none inline-flex items-center gap-1.5 text-[11px] font-medium text-[#e9f4ee] bg-[#0e1613]/78 backdrop-blur-md border border-white/15 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 whitespace-nowrap"
                      >
                        <span className="hidden sm:inline">
                          {gardenTheme === 'sakura' ? 'Sakura Grove' : 'Voxel Garden'}
                        </span>
                        <span className="hidden sm:inline text-white/45">·</span>
                        <span className="text-[#8fe5bc]">{stageStatus.idleLabel}</span>
                      </div>
                    )}

                  {/* Garden Theme Switcher & Audio Toggle (top-right corner of stage, aligned with badge) */}
                  <div
                    style={{
                      top: `${Math.round((headerHeight + 10) * (1 - tStage) + 16 * tStage)}px`,
                    }}
                    className="absolute right-3 sm:right-6 z-10 flex items-center gap-2"
                  >
                    <button
                      type="button"
                      data-testid="theme-toggle-btn"
                      onClick={() =>
                        setGardenTheme((t) => (t === 'sakura' ? 'voxel' : 'sakura'))
                      }
                      aria-label="Switch 3D garden background theme"
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#e6f0eb] bg-[#0e1613]/88 border border-[var(--color-lab-border)] rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 hover:border-[#5cd69d] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trees className="w-3.5 h-3.5 text-[#7de0b1]" />
                      <span>
                        {gardenTheme === 'sakura' ? 'Sakura Grove' : 'Voxel Garden'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSoundEnabled((v) => !v)}
                      aria-label={
                        soundEnabled ? 'Mute sound effects' : 'Enable sound effects'
                      }
                      className="p-1.5 sm:p-2 bg-[#0e1613]/90 border border-[var(--color-lab-border)] rounded-lg text-[var(--color-lab-muted)] hover:text-white transition-colors cursor-pointer"
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* 4-Bin Counters & Orbit Hint */}
                  <div className="absolute bottom-2.5 left-3 right-3 sm:bottom-4 sm:left-8 sm:right-8 z-10 flex items-center justify-between gap-3 pointer-events-none">
                    <div
                      data-tour="four-bin-counters"
                      className="pointer-events-auto grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-x-4 gap-y-1 sm:gap-x-3 bg-[#0e1613]/92 border border-[var(--color-lab-border)] rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs w-full sm:w-auto"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#6dbaf0] tabular-nums whitespace-nowrap">
                        <Recycle className="w-3.5 h-3.5" />
                        Dry: <span data-testid="dry-bin-count">{counts.dry}</span>
                      </span>
                      <span className="hidden sm:inline text-[var(--color-lab-border)]">|</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#5cd69d] tabular-nums whitespace-nowrap">
                        <Leaf className="w-3.5 h-3.5" />
                        Wet: <span data-testid="wet-bin-count">{counts.wet}</span>
                      </span>
                      <span className="hidden sm:inline text-[var(--color-lab-border)]">|</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#f28588] tabular-nums whitespace-nowrap">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Sanitary:{' '}
                        <span data-testid="sanitary-bin-count">{counts.sanitary}</span>
                      </span>
                      <span className="hidden sm:inline text-[var(--color-lab-border)]">|</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#cfd7df] tabular-nums whitespace-nowrap">
                        <Shield className="w-3.5 h-3.5" />
                        Special:{' '}
                        <span data-testid="special-bin-count">{counts.special}</span>
                      </span>
                    </div>

                    <span className="hidden md:inline-block pointer-events-auto text-[11px] text-[var(--color-lab-muted)] bg-[#0e1613]/85 border border-[var(--color-lab-border)] rounded-lg px-3 py-2 whitespace-nowrap">
                      Drag to orbit 3D view
                    </span>
                  </div>
                </div>
              </section>

              {/* ── DotField Welcome Overlay (fades away cleanly during Stage 1 scroll) ── */}
              {showDotField && (
                <section
                  data-testid="sortx-welcome-overlay"
                  aria-label="Welcome to SortX AI"
                  style={{
                    opacity: choreography.welcomeBgOpacity,
                    pointerEvents: choreography.welcomeInteractive ? 'auto' : 'none',
                  }}
                  className="absolute inset-0 z-20 bg-[#040d0a]"
                >
                  <DotField
                    pattern="hex"
                    dotRadius={1.55}
                    dotSpacing={20}
                    gradientFrom="#0b5d3f"
                    gradientTo="#6ee7b7"
                    glowColor="#a7f3d0"
                    baseOpacity={0.34}
                    glowIntensity={0.48}
                    waveAmplitude={2.2}
                    sparkle
                    cursorRadius={180}
                    bulgeStrength={36}
                    interactive={choreography.welcomeInteractive}
                    className="w-full h-full"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 sortx-welcome-scanlines opacity-80"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(4, 13, 10, 0.25) 0%, rgba(4, 13, 10, 0.72) 100%)',
                    }}
                  />

                  {/* Caption + Emerald Pearl "Sort Now" button centered directly below the flying SORTX title */}
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center px-6 pointer-events-none"
                    style={{
                      paddingTop: `${Math.round(heroFontPx * 1.12)}px`,
                      opacity: choreography.welcomeControlsOpacity,
                      transform: `translate3d(0, ${choreography.welcomeControlsShiftY}px, 0)`,
                    }}
                  >
                    <SortxWelcomeCaption
                      onTypingAndCursorDone={handleCaptionAndCursorDone}
                      className="mb-7"
                    />
                    <button
                      type="button"
                      data-testid="welcome-sort-now-btn"
                      onClick={handleManualSortNow}
                      className="sortx-pearl-btn pointer-events-auto"
                    >
                      <div className="sortx-pearl-wrap !px-7 !py-3 !text-sm">
                        <p>
                          <span
                            className="sortx-pearl-spark sortx-pearl-spark-idle"
                            aria-hidden="true"
                          >
                            ✧
                          </span>
                          <span
                            className="sortx-pearl-spark sortx-pearl-spark-hover"
                            aria-hidden="true"
                          >
                            ✦
                          </span>
                          Sort Now
                        </p>
                      </div>
                    </button>
                  </div>
                </section>
              )}
            </div>
          </div>
        )}

        {/* ── Rising Workspace: Active Item Glass Bar + Search Bar / 3-Tab Hub + Catalog + Impact ── */}
        <div
          id="sortx-workspace"
          className="relative z-20"
          style={{
            marginTop: `${workspaceMarginTop}px`,
          }}
        >
        {!stageFailed && (
        <section
          aria-live="polite"
          className="relative max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 pt-2"
        >
          <div
            data-testid="active-item-glass-bar"
            style={glassStyle}
            className="rounded-2xl border backdrop-blur-xl px-5 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_32px_rgba(0,0,0,0.28)] transition-all duration-300"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#c5d6cd]">
                  <span className="uppercase tracking-wider">{phaseLabel}</span>
                  <span>·</span>
                  <span>4-Bin Lab</span>
                  {stageStatus.queueLength > 0 && (
                    <>
                      <span>·</span>
                      <span className="tabular-nums">{stageStatus.queueLength} queued</span>
                    </>
                  )}
                  {stageStatus.phase !== 'idle' && (
                    <>
                      <span>·</span>
                      <span
                        data-testid="live-speed-indicator"
                        className={`tabular-nums font-semibold ${
                          activeWarning ? 'text-[#f6be78]' : 'text-[#8fe5bc]'
                        }`}
                      >
                        {activeWarning
                          ? `Slowed · ${stageStatus.speedMultiplier.toFixed(2)}×`
                          : `Speed ${stageStatus.speedMultiplier.toFixed(2)}×`}
                      </span>
                    </>
                  )}
                </div>

                <p
                  className="text-base sm:text-lg font-bold tracking-tight leading-snug"
                  style={{
                    color:
                      stageStatus.phase === 'idle' || !activeCategory
                        ? '#f3f7f5'
                        : BIN_META[activeCategory].textCss,
                  }}
                >
                  {statusHeadline}
                </p>

                {hasActiveSpecialHandling && stageStatus.phase !== 'idle' && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="reopen-warning-btn"
                      onClick={handleReplayActiveWarningToast}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400/18 border border-amber-400/45 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/28 transition-colors cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                      <span>View disposal warning</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Pace Controller: strictly Normal and Auto */}
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#d4e3db] whitespace-nowrap">
                  <Gauge className="w-3.5 h-3.5 text-[#8fe5bc]" />
                  <span>Pace</span>
                </span>
                <div
                  role="group"
                  aria-label="Sorting pace mode"
                  className="inline-flex items-center p-0.5 rounded-lg bg-[#0b1411]/55 border border-white/15"
                >
                  {(
                    [
                      {
                        value: 'normal',
                        label: 'Normal',
                        title: 'Equal constant duration for each item',
                      },
                      {
                        value: 'auto',
                        label: 'Auto',
                        title: 'Starts slow and speeds up gradually',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = paceMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPaceMode(opt.value)}
                        aria-pressed={active}
                        title={opt.title}
                        data-testid={`pace-btn-${opt.value}`}
                        className={`px-3.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                            : 'text-[#b7cac0] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
        )}

        {/* ── 3-Tab Input Hub: Search | Photo Scan | Batch List ── */}
        <section
          id="input-hub"
          className="scroll-mt-20 max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 pt-6 pb-4"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Choose how to add waste items"
              className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[var(--color-lab-surface)]/90 border border-[var(--color-lab-border)] backdrop-blur-sm"
            >
              {(
                [
                  { id: 'search', label: 'Search', icon: Search },
                  { id: 'photo', label: 'Photo Scan', icon: Camera },
                  { id: 'batch', label: 'Batch List', icon: FileText },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = activeInputTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`input-tab-${id}`}
                    aria-selected={active}
                    aria-controls={`input-panel-${id}`}
                    data-testid={`input-tab-${id}`}
                    onClick={() => setActiveInputTab(id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#20382e] text-white shadow-[inset_0_1px_0_rgba(167,243,208,0.18)]'
                        : 'text-[var(--color-lab-muted)] hover:text-white'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#6ee7b7]' : ''}`} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReplayTour}
              data-testid="replay-tour-btn"
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--color-lab-border)] bg-[var(--color-lab-surface)]/85 text-[#9fe5c2] hover:text-white hover:border-[#4ec48d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{tourSeen ? 'Replay Guide' : 'Take a Tour'}</span>
            </button>
          </div>

          <div
            role="tabpanel"
            id="input-panel-search"
            aria-labelledby="input-tab-search"
            hidden={activeInputTab !== 'search'}
          >
            <GuideSearch
              key={resetSignal}
              onFound={(found) => enqueueItems([buildWasteItemFromGuide(found)])}
              onAiEstimate={(item) => enqueueItems([item])}
            />
          </div>

          <div
            role="tabpanel"
            id="input-panel-photo"
            aria-labelledby="input-tab-photo"
            hidden={activeInputTab !== 'photo'}
          >
            <MultiImageWasteUploader
              key={`multi-img-${resetSignal}`}
              onSortClassified={(entries) =>
                enqueueItems(
                  entries.map((entry) =>
                    entry.kind === 'guide' ? buildWasteItemFromGuide(entry.found) : entry.item
                  )
                )
              }
            />
          </div>

          <div
            role="tabpanel"
            id="input-panel-batch"
            aria-labelledby="input-tab-batch"
            hidden={activeInputTab !== 'batch'}
          >
            <WasteFileUploader onEnqueueBatch={enqueueItems} />
          </div>
        </section>

        {/* ── Waste Catalog Section (Filter Tabs glued directly above cards) ── */}
        <section
          id="catalog"
          className="scroll-mt-32 sm:scroll-mt-20 max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 pt-6 pb-10"
        >
          <div className="mb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
                Waste Catalog
              </h2>
              <p className="text-xs text-[var(--color-lab-muted)] mt-0.5">
                Click any item to sort it in 3D, or tick checkboxes to batch-sort multiple items together.
              </p>
            </div>
          </div>

          {/* Toolbar Row: 4-Bin Filter Tabs + Catalog Actions glued directly above the grid */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
            <div
              data-tour="catalog-filter-tabs"
              className="inline-flex flex-wrap items-center p-1 bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)] rounded-lg"
              role="tablist"
              aria-label="Filter waste items"
            >
              {(
                [
                  { id: 'all', label: `All (${ALL_CATALOG_ITEMS.length})` },
                  { id: 'dry', label: 'Dry (10)' },
                  { id: 'wet', label: 'Wet (10)' },
                  { id: 'sanitary', label: 'Sanitary (2)' },
                  { id: 'special', label: 'Special (4)' },
                  { id: 'remaining', label: `Remaining (${remainingCatalogItems.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filter === tab.id
                      ? 'bg-[#263b32] text-white'
                      : 'text-[var(--color-lab-muted)] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={handleSortSelected}
                  className="px-4 py-2 text-xs font-semibold bg-[#3f94d1] text-white rounded-lg hover:bg-[#52a6e3] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Sort Selected ({selectedIds.size})
                </button>
              )}
              <button
                type="button"
                data-tour="review-reports-btn"
                onClick={() => setReviewerOpen(true)}
                className="px-3.5 py-2 text-xs font-medium border border-[var(--color-lab-border)] text-[var(--color-lab-muted)] rounded-lg hover:text-white hover:border-[#4b6a5d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Review Reports</span>
              </button>
              <button
                type="button"
                data-tour="reset-lab-btn"
                onClick={handleReset}
                className="px-3.5 py-2 text-xs font-medium border border-[var(--color-lab-border)] text-[var(--color-lab-muted)] rounded-lg hover:text-white hover:border-[#4b6a5d] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Interactive Catalog Grid */}
          <div
            id="waste-catalog-list"
            className="scroll-mt-24 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3.5"
          >
            {visibleCatalog.map((item) => {
              const isSorted = sortedIdSet.has(item.id);
              const isQueued = inFlightIds.has(item.id);
              const isSelected = selectedIds.has(item.id);
              const meta = BIN_META[item.category];

              return (
                <div
                  key={item.id}
                  style={
                    isSorted
                      ? { backgroundColor: meta.bgCss, borderColor: meta.borderCss }
                      : undefined
                  }
                  className={`relative rounded-xl border p-4 transition-all ${
                    isSorted
                      ? 'opacity-75'
                      : isSelected
                        ? 'bg-[#1d3129] border-[#4ec48d]'
                        : isQueued
                          ? 'bg-[#1a2b24] border-[#56a8e2]'
                          : 'bg-[var(--color-lab-surface)] border-[var(--color-lab-border)] hover:border-[#4c7161] hover:bg-[var(--color-lab-surface-elevated)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm mt-1 shrink-0"
                      style={{ backgroundColor: item.primaryColor }}
                      aria-hidden="true"
                    />
                    {!isSorted && !isQueued && (
                      <button
                        type="button"
                        onClick={(e) => toggleSelect(e, item.id)}
                        aria-label={`Select ${item.name} for batch sorting`}
                        className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#3ba976] border-[#3ba976] text-[#0b1410]'
                            : 'border-[#3a5247] hover:border-[#7ca392]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                    )}
                    {isSorted && (
                      <span className="text-[11px] font-semibold" style={{ color: meta.textCss }}>
                        {meta.shortLabel}
                      </span>
                    )}
                    {isQueued && (
                      <span className="text-[11px] font-medium text-[#d9b56c]">
                        Sorting…
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleItemClick(item)}
                    disabled={isSorted || isQueued}
                    aria-label={
                      isSorted
                        ? `${item.name} already sorted into ${meta.label}`
                        : `Sort ${item.name}`
                    }
                    className="w-full text-left cursor-pointer disabled:cursor-default focus:outline-none"
                  >
                    <h3 className="text-sm font-semibold text-white leading-snug mb-1">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-[var(--color-lab-muted)] tabular-nums">
                      {item.weightGrams} g · {item.stream}
                    </p>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Detailed Recycling Metrics & Environmental Impact Breakdown ── */}
        <ImpactBreakdown
          sortedItems={sortedItems}
          onSortAllRemaining={handleSortAllRemaining}
          hasRemaining={remainingCatalogItems.length > 0}
          profileMode={impactProfile}
          onProfileModeChange={handleImpactProfileChange}
        />
        </div>
      </main>

      <footer className="relative z-10 border-t border-[var(--color-lab-border)] bg-[#0b120f]/92 backdrop-blur-sm">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 pr-20 sm:pr-28 md:pr-32 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--color-lab-muted)]">
          <p>
            <strong className="font-display text-white">SORTX</strong> · Waste sorting guide for Chennai by Data Dynamos
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="text-[#5cd69d] hover:text-white transition-colors cursor-pointer"
          >
            Return to Company Home
          </button>
        </div>
      </footer>

      <SpecialWasteToast
        toast={warningQueueState.active}
        queuedCount={warningQueueState.queue.length}
        onDismissComplete={handleToastDismissComplete}
      />

      <BackToTopButton
        containerRef={labRootRef}
        suppressed={reviewerOpen || tourState.open || !effectiveInWorkspace}
      />

      <ReviewerPanel open={reviewerOpen} onClose={() => setReviewerOpen(false)} />
      <AiSorterGuidedTour
        open={tourState.open}
        phase={tourState.phase}
        stepIndex={tourState.stepIndex}
        onNext={handleTourNext}
        onBack={handleTourBack}
        onSkip={handleTourSkip}
        onComplete={handleTourComplete}
      />
    </div>
  );
}
