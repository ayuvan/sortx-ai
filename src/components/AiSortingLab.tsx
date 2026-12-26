import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Flag,
  Gauge,
  HelpCircle,
  Leaf,
  Loader2,
  Play,
  Recycle,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trees,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ALL_CATALOG_ITEMS,
  BIN_META,
  type MaterialStream,
  type WasteCategory,
  type WasteItem,
} from '../data/wasteCatalog';
import {
  classifyWasteItem,
  getWasteGuideResult,
  searchWasteGuide,
  submitWasteReport,
} from '../services/wasteAiClient';
import { isUnidentified, type FoundResponse, type GuideSearchResponse } from '../utils/wasteSearch';
import type { PaceMode } from '../utils/trajectoryMath';
import type { GardenTheme } from '../three/gardenBackgrounds';
import { SortingStage, type StageStatus } from '../three/SortingStage';
import { ImpactBreakdown } from './ImpactBreakdown';
import { WasteFileUploader } from './WasteFileUploader';
import { ReviewerPanel } from './ReviewerPanel';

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
  return {
    id: `guide-${found.item.id}-${Date.now().toString(36).slice(-4)}`,
    name: found.item.name,
    category: bin,
    stream: defaultStreamMap[bin],
    weightGrams,
    meshKind: 'custom-parcel',
    primaryColor: meta.accentCss,
    secondaryColor: '#1f282c',
    confidence: found.item.verified ? 99.0 : 92.0,
    spectralSignature: found.item.verified ? 'Verified guide rule' : 'Guide rule (pending source)',
    preparationTip: found.result.prepare,
    landfillTime: bin === 'wet' ? '2–6 months (methane)' : 'Varies by material',
    recoveryOutcome: found.result.reason,
    co2SavedKg: bin === 'special' ? 0.16 : bin === 'dry' ? 0.14 : bin === 'wet' ? 0.09 : 0.05,
    energySavedKwh: bin === 'special' ? 0.25 : bin === 'dry' ? 0.24 : 0.06,
    waterSavedLiters: bin === 'special' ? 2.4 : bin === 'dry' ? 1.5 : 0.6,
    compostYieldGrams: bin === 'wet' ? 46 : 0,
    methanePreventedGrams: bin === 'wet' ? 8.2 : 0,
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

  const [stageStatus, setStageStatus] = useState<StageStatus>({
    phase: 'idle',
    activeItem: null,
    queueLength: 0,
    speedMultiplier: 1.0,
    hasWarning: false,
    idleLabel: undefined,
    binsVisible: false,
  });
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [paceMode, setPaceMode] = useState<PaceMode>('auto');
  const [gardenTheme, setGardenTheme] = useState<GardenTheme>(() =>
    Math.random() < 0.5 ? 'sakura' : 'voxel'
  );
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  // Guide search + follow-up question + report state (CLAUDE.md Section 5 & 10)
  const [queryInput, setQueryInput] = useState('');
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [guideResponse, setGuideResponse] = useState<GuideSearchResponse | null>(null);
  const [aiFallbackLoading, setAiFallbackLoading] = useState(false);

  // Report inline form state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMode, setReportMode] = useState<'missing' | 'wrong'>('missing');
  const [reportItemText, setReportItemText] = useState('');
  const [reportItemId, setReportItemId] = useState<string | null>(null);
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  // Reviewer panel modal
  const [reviewerOpen, setReviewerOpen] = useState(false);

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
    setInFlightIds((prev) => {
      const next = new Set(prev);
      items.forEach((i) => next.add(i.id));
      return next;
    });
    setPendingQueue((prev) => [...prev, ...items]);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      items.forEach((i) => next.delete(i.id));
      return next;
    });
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

  const handleReset = () => {
    setSortedItems([]);
    setPendingQueue([]);
    setInFlightIds(new Set());
    setSelectedIds(new Set());
    setQueryError(null);
    setGuideResponse(null);
    setReportOpen(false);
    setReportFeedback(null);
    setDismissedWarningKey(null);
    setResetSignal((s) => s + 1);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleGuideResult = useCallback(
    (response: GuideSearchResponse) => {
      setGuideResponse(response);
      setReportOpen(false);
      setReportFeedback(null);

      if (response.status === 'found') {
        const wasteItem = buildWasteItemFromGuide(response);
        enqueueItems([wasteItem]);
      }
    },
    [enqueueItems]
  );

  const handleQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryInput.trim();
    if (!trimmed || trimmed.length < 2) {
      setQueryError('Enter a waste item name (at least 2 characters).');
      return;
    }
    if (trimmed.length > 80) {
      setQueryError('Query must be 80 characters or fewer.');
      return;
    }
    setQueryLoading(true);
    setQueryError(null);
    setReportFeedback(null);
    setReportOpen(false);
    try {
      const result = await searchWasteGuide(trimmed);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'Could not search the waste guide right now.');
        return;
      }
      handleGuideResult(result.data);
    } finally {
      setQueryLoading(false);
    }
  };

  const handlePickQuestionAnswer = async (itemId: string, answer: string) => {
    setQueryLoading(true);
    setQueryError(null);
    try {
      const result = await getWasteGuideResult(itemId, answer);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'Could not resolve your answer.');
        return;
      }
      handleGuideResult(result.data);
    } finally {
      setQueryLoading(false);
    }
  };

  const handlePickChooseMatch = async (itemId: string) => {
    setQueryLoading(true);
    setQueryError(null);
    try {
      const result = await getWasteGuideResult(itemId);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'Could not load that item.');
        return;
      }
      handleGuideResult(result.data);
    } finally {
      setQueryLoading(false);
    }
  };

  const handleAiEstimateFallback = async (itemName: string) => {
    setAiFallbackLoading(true);
    setQueryError(null);
    try {
      const result = await classifyWasteItem(itemName);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'AI classification is unavailable right now.');
        return;
      }
      enqueueItems([result.data]);
    } finally {
      setAiFallbackLoading(false);
    }
  };

  const openReportForm = (type: 'missing' | 'wrong', text: string, itemId: string | null) => {
    setReportMode(type);
    setReportItemText(text.slice(0, 80));
    setReportItemId(itemId);
    setReportNote('');
    setReportFeedback(null);
    setReportOpen(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportSubmitting(true);
    setQueryError(null);
    try {
      const res = await submitWasteReport({
        type: reportMode,
        item_text: reportItemText.trim(),
        item_id: reportMode === 'wrong' ? reportItemId : null,
        note: reportNote.trim(),
      });
      if (!res.ok) {
        setQueryError(res.error || 'Could not submit report.');
        return;
      }
      setReportOpen(false);
      setReportFeedback(
        `Report submitted for "${reportItemText.trim()}". Once a reviewer approves it, it will appear in search.`
      );
    } finally {
      setReportSubmitting(false);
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
    if (stageStatus.phase === 'scanning') return `Scanning · ${name}`;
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
    if (stageStatus.phase === 'scanning') return 'Scanning';
    if (stageStatus.phase === 'throwing') return 'Launching';
    return 'Securing Bin';
  }, [stageStatus.phase]);

  return (
    <div
      id="stage-top"
      className="min-h-screen bg-[var(--color-lab-bg)] text-[var(--color-lab-ink)] overflow-x-clip"
      data-state={stageStatus.phase}
    >
      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-40 bg-[#0e1613]/95 border-b border-[var(--color-lab-border)]">
        <div className="max-w-[1320px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-[#6de0aa] transition-colors"
          >
            SORTX
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--color-lab-muted)]">
            <a href="#stage-top" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              3D Stage
            </a>
            <a href="#catalog" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Waste Catalog
            </a>
            <a href="#impact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Impact Metrics
            </a>
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Company Home</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={remainingCatalogItems.length > 0 ? handleSortAllRemaining : handleReset}
            className="px-4 py-2 text-xs font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4ec48d] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
          >
            {remainingCatalogItems.length > 0 ? (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Sort All ({remainingCatalogItems.length})</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Lab</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main>
        {/* ── 3D Four-Bin Interactive Sorting Stage ── */}
        <section className="relative w-full h-[380px] sm:h-[440px] lg:h-[480px] border-b border-[var(--color-lab-border)] bg-[var(--color-lab-bg)] overflow-hidden">
          <SortingStage
            pendingQueue={pendingQueue}
            onConsumeQueueBatch={handleConsumeQueueBatch}
            onItemSorted={handleItemSorted}
            onStatusChange={setStageStatus}
            soundEnabled={soundEnabled}
            paceMode={paceMode}
            gardenTheme={gardenTheme}
            resetSignal={resetSignal}
          />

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
            <div className="pointer-events-auto flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-x-3 gap-y-1 bg-[#0e1613]/92 border border-[var(--color-lab-border)] rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs w-full sm:w-auto">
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

        {/* ── Search Guide, Catalog & Custom Uploads ── */}
        <section id="catalog" className="scroll-mt-16 max-w-[1320px] mx-auto px-6 md:px-10 py-8">
          {/* Waste Guide Query Form (follows CLAUDE.md Section 5 & 10 demo path) */}
          <form
            onSubmit={handleQuerySubmit}
            className="mb-4 p-4 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)] flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <div className="flex-1">
              <label htmlFor="custom-waste-input" className="sr-only">
                Search or enter a waste item
              </label>
              <input
                id="custom-waste-input"
                type="text"
                maxLength={80}
                value={queryInput}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  if (queryError) setQueryError(null);
                }}
                placeholder="Search any waste item (e.g., newspaper, pizza box, used battery, used sanitary pad)..."
                className="w-full px-4 py-2.5 text-sm rounded-lg bg-[#0d1512] border border-[var(--color-lab-border)] text-white placeholder:text-[#6f8378] focus:outline-none focus:border-[#45c78a]"
                disabled={queryLoading}
              />
            </div>
            <button
              type="submit"
              disabled={queryLoading}
              className="px-5 py-2.5 text-sm font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4ec48d] transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {queryLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Checking…</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Check Bin</span>
                </>
              )}
            </button>
          </form>

          {queryError && (
            <div
              role="alert"
              className="mb-4 px-4 py-3 rounded-lg bg-[#2e1b18] border border-[#6e372d] text-xs text-[#f2b8ad]"
            >
              {queryError}
            </div>
          )}

          {reportFeedback && (
            <div
              role="status"
              data-testid="report-feedback"
              className="mb-4 px-4 py-3 rounded-lg bg-[#10241b] border border-[#26543e] text-xs text-[#8fe5bc]"
            >
              {reportFeedback}
            </div>
          )}

          {/* Guide Response Card: found | question | choose | unknown */}
          {guideResponse && (
            <div
              data-testid={`guide-result-${guideResponse.status}`}
              className="mb-6 p-5 rounded-xl bg-[var(--color-lab-surface-elevated)] border border-[var(--color-lab-border)]"
            >
              {guideResponse.status === 'found' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border"
                        style={{
                          backgroundColor: BIN_META[guideResponse.result.bin].bgCss,
                          borderColor: BIN_META[guideResponse.result.bin].borderCss,
                          color: BIN_META[guideResponse.result.bin].textCss,
                        }}
                      >
                        {renderBinIcon(guideResponse.result.bin)}
                        <span>
                          {BIN_META[guideResponse.result.bin].label} ({BIN_META[guideResponse.result.bin].colourName})
                        </span>
                      </span>
                      <h3 className="text-base font-bold text-white">{guideResponse.item.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openReportForm('wrong', guideResponse.item.name, guideResponse.item.id)
                      }
                      className="text-xs text-[var(--color-lab-muted)] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report wrong bin</span>
                    </button>
                  </div>
                  <p className="text-sm text-[#e0ece5]">{guideResponse.result.reason}</p>
                  <p className="text-xs text-[var(--color-lab-muted)]">
                    <strong className="text-white">Prepare:</strong> {guideResponse.result.prepare}
                  </p>
                  {guideResponse.result.warning && (
                    <p className="text-xs text-[#f2a65a] font-medium">
                      Warning: {guideResponse.result.warning}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--color-lab-muted)]">
                    {guideResponse.item.verified
                      ? 'Verified rule'
                      : 'Not yet checked against an official source'}
                    {guideResponse.result.source_name && ` · ${guideResponse.result.source_name}`}
                    {guideResponse.result.source_url &&
                    guideResponse.result.source_url.startsWith('https://') ? (
                      <>
                        {' · '}
                        <a
                          href={guideResponse.result.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="underline text-[#6dbaf0] hover:text-white"
                        >
                          Source
                        </a>
                      </>
                    ) : null}
                  </p>
                </div>
              )}

              {guideResponse.status === 'question' && (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <HelpCircle className="w-4 h-4 text-[#6dbaf0] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-[#6dbaf0]">
                        {guideResponse.item.name} · Quick follow-up
                      </p>
                      <p className="text-base font-bold text-white mt-0.5">
                        {guideResponse.question}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {guideResponse.options.map((opt) => (
                      <button
                        key={opt.answer}
                        type="button"
                        disabled={queryLoading}
                        onClick={() =>
                          void handlePickQuestionAnswer(guideResponse.item.id, opt.answer)
                        }
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d2e27] border border-[#3a5c4e] text-white hover:bg-[#2a4238] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {guideResponse.status === 'choose' && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-white">Which one do you mean?</p>
                  <div className="flex flex-wrap gap-2">
                    {guideResponse.matches.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={queryLoading}
                        onClick={() => void handlePickChooseMatch(m.id)}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#182620] border border-[var(--color-lab-border)] text-white hover:border-[#4ec48d] transition-colors cursor-pointer"
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {guideResponse.status === 'unknown' && (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#e6a95c]">Not sure</p>
                    <p className="text-sm text-white mt-1">{guideResponse.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        openReportForm(
                          // An item we already list is reported as wrong, not missing.
                          guideResponse.item ? 'wrong' : 'missing',
                          guideResponse.item?.name ?? guideResponse.query,
                          guideResponse.item?.id ?? null
                        )
                      }
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#0b1410] hover:bg-[#4ec48d] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report this item</span>
                    </button>
                    {/* The AI must not guess a bin for something unidentified. */}
                    {!isUnidentified(`${guideResponse.query} ${guideResponse.item?.name ?? ''}`) && (
                      <button
                        type="button"
                        disabled={aiFallbackLoading}
                        onClick={() =>
                          void handleAiEstimateFallback(guideResponse.query || queryInput.trim())
                        }
                        className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1c2b25] border border-[var(--color-lab-border)] text-[#d7e5de] hover:border-[#4ec48d] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {aiFallbackLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>Estimate with AI &amp; sort in 3D</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {reportOpen && (
                <form
                  onSubmit={(e) => void handleSubmitReport(e)}
                  className="mt-4 pt-4 border-t border-[var(--color-lab-border)] grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-[var(--color-lab-muted)] mb-1">
                      Item name ({reportMode === 'wrong' ? 'wrong bin' : 'missing item'})
                    </label>
                    <input
                      required
                      maxLength={80}
                      value={reportItemText}
                      onChange={(e) => setReportItemText(e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[var(--color-lab-muted)] mb-1">
                      Note (optional). Please do not include personal details.
                    </label>
                    <input
                      maxLength={300}
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      placeholder="Any detail to help the reviewer"
                      className="w-full px-3 py-2 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-end gap-2">
                    <button
                      type="submit"
                      disabled={reportSubmitting}
                      className="w-full px-3 py-2 rounded font-semibold bg-[#3ba976] text-[#0b1410] hover:bg-[#4ec48d] cursor-pointer disabled:opacity-60"
                    >
                      {reportSubmitting ? 'Sending…' : 'Send'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Toolbar Row: 4-Bin Filter Tabs + Batch & Reviewer Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
            <div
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
                onClick={() => setReviewerOpen(true)}
                className="px-3.5 py-2 text-xs font-medium border border-[var(--color-lab-border)] text-[var(--color-lab-muted)] rounded-lg hover:text-white hover:border-[#4b6a5d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Review Reports</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 text-xs font-medium border border-[var(--color-lab-border)] text-[var(--color-lab-muted)] rounded-lg hover:text-white hover:border-[#4b6a5d] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Batch Import Extension (.txt / .json waste files) */}
          <WasteFileUploader onEnqueueBatch={enqueueItems} />

          {/* Interactive Catalog Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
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
        />
      </main>

      <footer className="border-t border-[var(--color-lab-border)] bg-[#0b120f]">
        <div className="max-w-[1320px] mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--color-lab-muted)]">
          <p>
            <strong className="font-display text-white">SORTX</strong> · Interactive Sorting Lab by Data Dynamos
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
    </div>
  );
}
