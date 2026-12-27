import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  X,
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

export function AiSortingLab({ onBackHome }: AiSortingLabProps) {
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
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(null);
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!shouldAutoLaunchAiSorterTour(window.location.hash, window.location.search)) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (shouldAutoLaunchAiSorterTour(window.location.hash, window.location.search)) {
        setTourState(createInitialTourState(true));
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, []);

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
      // No 3D view to animate them, so record the items straight away.
      setSortedItems((prev) => [...prev, ...items]);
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
    const stageEl = document.getElementById('stage-top');
    stageEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToLabSection = useCallback((sectionId: 'stage-top' | 'waste-catalog-list' | 'impact') => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    if (sectionId === 'stage-top') {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    const target = document.getElementById(sectionId);
    target?.scrollIntoView({ behavior, block: 'start' });
  }, []);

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
    setDismissedWarningKey(null);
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
  const activeTip = stageStatus.activeItem?.preparationTip?.trim() || null;
  const warningKey = stageStatus.activeItem && activeWarning ? stageStatus.activeItem.id : null;
  const showWarningPopup = Boolean(
    warningKey && warningKey !== dismissedWarningKey && stageStatus.phase !== 'idle'
  );

  useEffect(() => {
    if (!showWarningPopup || !warningKey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDismissedWarningKey(warningKey);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showWarningPopup, warningKey]);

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

  return (
    <div
      id="stage-top"
      className="relative isolate min-h-screen bg-[#08100d] text-[var(--color-lab-ink)] overflow-x-clip"
      data-state={stageStatus.phase}
    >
      <LabAmbientBackground />

      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-40 bg-[#0e1613]/92 backdrop-blur-md border-b border-[var(--color-lab-border)]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 h-16 flex items-center justify-between gap-3 lg:gap-6">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-[#6de0aa] transition-colors"
          >
            SORTX
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[var(--color-lab-muted)]">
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

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <ImpactProfileSwitcher
              value={impactProfile}
              onChange={handleImpactProfileChange}
              className="hidden sm:inline-grid"
              testIdPrefix="profile-switcher"
            />

            <button
              type="button"
              data-testid="header-sort-all-btn"
              onClick={remainingCatalogItems.length > 0 ? handleSortAllRemaining : handleReset}
              className="sortx-pearl-btn shrink-0"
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

      <main className="relative z-10">
        {/* ── 3D Four-Bin Interactive Sorting Stage ── */}
        {stageFailed ? (
          <section className="max-w-[1320px] mx-auto px-6 md:px-10 pt-8">
            <p
              role="status"
              data-testid="stage-fallback"
              className="px-4 py-3 rounded-lg bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)] text-sm"
            >
              The 3D view cannot run on this device. You can still search for any item below.
            </p>
          </section>
        ) : (
        <>
        <section className="relative w-full h-[380px] sm:h-[440px] lg:h-[480px] border-b border-[var(--color-lab-border)] bg-[var(--color-lab-bg)] overflow-hidden">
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

          {/* Idle Garden Tour View Badge (top-left corner while bins are hidden) */}
          {stageStatus.phase === 'idle' && !stageStatus.binsVisible && stageStatus.idleLabel && (
            <div
              data-testid="idle-tour-badge"
              className="absolute top-3 left-3 sm:top-4 sm:left-6 z-10 pointer-events-none inline-flex items-center gap-1.5 text-[11px] font-medium text-[#e9f4ee] bg-[#0e1613]/72 backdrop-blur-md border border-white/15 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 whitespace-nowrap"
            >
              <span>{gardenTheme === 'sakura' ? 'Sakura Grove' : 'Voxel Garden'}</span>
              <span className="text-white/45">·</span>
              <span className="text-[#8fe5bc]">{stageStatus.idleLabel}</span>
            </div>
          )}

          {/* Garden Theme Switcher & Audio Toggle (top-right corner of stage) */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-6 z-10 flex items-center gap-2">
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
              <span>{gardenTheme === 'sakura' ? 'Sakura Grove' : 'Voxel Garden'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="p-1.5 sm:p-2 bg-[#0e1613]/90 border border-[var(--color-lab-border)] rounded-lg text-[var(--color-lab-muted)] hover:text-white transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          {/* 4-Bin Counters & Orbit Hint */}
          <div className="absolute bottom-2.5 left-3 right-3 sm:bottom-4 sm:left-8 sm:right-8 z-10 flex items-center justify-between gap-3 pointer-events-none">
            <div
              data-tour="four-bin-counters"
              className="pointer-events-auto flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-x-3 gap-y-1 bg-[#0e1613]/92 border border-[var(--color-lab-border)] rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs w-full sm:w-auto"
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
                Sanitary: <span data-testid="sanitary-bin-count">{counts.sanitary}</span>
              </span>
              <span className="hidden sm:inline text-[var(--color-lab-border)]">|</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#cfd7df] tabular-nums whitespace-nowrap">
                <Shield className="w-3.5 h-3.5" />
                Special: <span data-testid="special-bin-count">{counts.special}</span>
              </span>
            </div>

            <span className="hidden md:inline-block pointer-events-auto text-[11px] text-[var(--color-lab-muted)] bg-[#0e1613]/85 border border-[var(--color-lab-border)] rounded-lg px-3 py-2 whitespace-nowrap">
              Drag to orbit 3D view
            </span>
          </div>
        </section>

        {/* ── Active Item Glassy Gradient Bar & Speed Control (below 3D stage) ── */}
        <section
          aria-live="polite"
          className="relative max-w-[1320px] mx-auto px-6 md:px-10 pt-3.5"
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

                {activeWarning && stageStatus.phase !== 'idle' && warningKey && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="reopen-warning-btn"
                      onClick={() => setDismissedWarningKey(null)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#f2a65a]/18 border border-[#f2a65a]/45 text-[11px] font-semibold text-[#ffd199] hover:bg-[#f2a65a]/28 transition-colors cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-[#f2a65a]" />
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
        </>
        )}

        {/* ── 3-Tab Input Hub: Search | Photo Scan | Batch List ── */}
        <section
          id="input-hub"
          className="scroll-mt-20 max-w-[1320px] mx-auto px-6 md:px-10 pt-8 pb-4"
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
          className="scroll-mt-20 max-w-[1320px] mx-auto px-6 md:px-10 pt-6 pb-10"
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
      </main>

      <footer className="relative z-10 border-t border-[var(--color-lab-border)] bg-[#0b120f]/92 backdrop-blur-sm">
        <div className="max-w-[1320px] mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--color-lab-muted)]">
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

      {showWarningPopup && stageStatus.activeItem && activeWarning && warningKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setDismissedWarningKey(warningKey)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="warning-popup-title"
            data-testid="warning-popup"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#f2a65a]/55 bg-[#1b1712]/92 backdrop-blur-xl p-6 shadow-[0_24px_64px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,214,160,0.18)] text-[#f5efe6]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#f2a65a]/20 border border-[#f2a65a]/45 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#f6b868]" />
                </div>
                <div>
                  <h2
                    id="warning-popup-title"
                    className="font-display text-base font-bold text-[#ffd199] leading-tight"
                  >
                    Disposal Warning
                  </h2>
                  <p className="text-xs text-[#d6c7b4] mt-0.5">
                    {stageStatus.activeItem.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close disposal warning"
                onClick={() => setDismissedWarningKey(warningKey)}
                className="p-1.5 rounded-lg text-[#c7b8a5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border"
                style={{
                  backgroundColor: BIN_META[stageStatus.activeItem.category].bgCss,
                  borderColor: BIN_META[stageStatus.activeItem.category].borderCss,
                  color: BIN_META[stageStatus.activeItem.category].textCss,
                }}
              >
                {renderBinIcon(stageStatus.activeItem.category, 'w-3 h-3')}
                <span>
                  {BIN_META[stageStatus.activeItem.category].label} ·{' '}
                  {BIN_META[stageStatus.activeItem.category].colourName}
                </span>
              </span>
              <span className="text-[11px] font-medium text-[#f6be78] tabular-nums">
                Slowed automatically ({stageStatus.speedMultiplier.toFixed(2)}×)
              </span>
            </div>

            <p className="mt-3.5 text-sm font-semibold text-white leading-relaxed">
              {activeWarning}
            </p>

            {activeTip && (
              <div className="mt-3 rounded-lg bg-white/6 border border-white/10 px-3.5 py-2.5 text-xs text-[#e5dccf] leading-relaxed">
                <strong className="text-[#ffd199]">Recovery tip:</strong> {activeTip}
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                data-testid="warning-popup-dismiss"
                onClick={() => setDismissedWarningKey(warningKey)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#f2a65a] text-[#1a130b] hover:bg-[#ffbe78] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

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
