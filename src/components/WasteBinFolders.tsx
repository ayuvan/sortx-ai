import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Leaf,
  Play,
  Recycle,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { BIN_META, type WasteItem } from '../data/wasteCatalog';
import {
  FOLDER_AUTO_CLOSE_DELAY_MS,
  FOLDER_CARDS_RETRACT_MS,
  WASTE_FOLDERS,
  getFolderItems,
  getFolderVisualState,
  getUnknownGuideEntries,
  getVisibleFolderIds,
  transitionCloseFolder,
  transitionOpenFolder,
  transitionRetractFolder,
  type CatalogFilterValue,
  type FolderStateMap,
  type WasteFolderDescriptor,
  type WasteFolderId,
} from '../utils/wasteFolders';

interface WasteBinFoldersProps {
  catalogItems: readonly WasteItem[];
  sortedIdSet: ReadonlySet<string>;
  inFlightIds: ReadonlySet<string>;
  selectedIds: ReadonlySet<string>;
  filter: CatalogFilterValue;
  onToggleSelect: (e: React.MouseEvent, id: string) => void;
  onSortItem: (item: WasteItem) => void;
  onSortFolderRemaining: (items: WasteItem[]) => void;
  onOpenSearch: () => void;
}

const FOLDER_ICONS: Record<WasteFolderId, React.ComponentType<{ className?: string }>> = {
  dry: Recycle,
  wet: Leaf,
  sanitary: AlertTriangle,
  special: Shield,
  unknown: HelpCircle,
};

const CARD_SLOTS = [
  { key: 'card-1', openRotation: 18, suffix: 'c1' },
  { key: 'card-2', openRotation: -3, suffix: 'c2' },
  { key: 'card-3', openRotation: -14, suffix: 'c3' },
] as const;

interface FolderCardSvgProps {
  filterId: string;
  fill: string;
  stroke: string;
  lineFill: string;
  className?: string;
}

function FolderCardSvg({
  filterId,
  fill,
  stroke,
  lineFill,
  className = 'block select-none',
}: FolderCardSvgProps) {
  return (
    <svg
      width={164}
      height={214}
      viewBox="0 0 164 214"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g filter={`url(#${filterId})`}>
        <rect width="163.078" height="213.262" rx={20} fill={fill} />
      </g>
      <rect x="0.5" y="0.5" width="162.078" height="212.262" rx="19.5" stroke={stroke} />
      <rect x="14.1193" y="31.2091" width="134.84" height="11.8892" rx="5.94459" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="60.9939" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="60.9617" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="75.1122" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="75.0801" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="89.2306" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="89.1985" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="103.349" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="103.317" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="117.467" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="117.435" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="131.586" fill={lineFill} />
      <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="131.554" fill={lineFill} />
      <defs>
        <filter
          id={filterId}
          x={0}
          y={0}
          width="166.078"
          height="218.262"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity={0} result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feMorphology radius={2} operator="erode" in="SourceAlpha" result={`effect1_${filterId}`} />
          <feOffset dx={3} dy={5} />
          <feGaussianBlur stdDeviation="3.05" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2={-1} k3={1} />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.85 0"
          />
          <feBlend mode="normal" in2="shape" result={`effect1_${filterId}`} />
        </filter>
      </defs>
    </svg>
  );
}

interface MorphOrigin {
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotate: number;
}

export function WasteBinFolders({
  catalogItems,
  sortedIdSet,
  inFlightIds,
  selectedIds,
  filter,
  onToggleSelect,
  onSortItem,
  onSortFolderRemaining,
  onOpenSearch,
}: WasteBinFoldersProps) {
  const [folderStates, setFolderStates] = useState<FolderStateMap>({});
  const [activeReaderIndex, setActiveReaderIndex] = useState<number | null>(null);
  const [morphPhase, setMorphPhase] = useState<'idle' | 'opening' | 'open' | 'closing'>('idle');
  const [morphOrigin, setMorphOrigin] = useState<MorphOrigin | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right' | null>(null);

  const folderRefs = useRef<Partial<Record<WasteFolderId, HTMLDivElement | null>>>({});
  const folderStatesRef = useRef<FolderStateMap>({});
  const hoveredFolderRef = useRef<WasteFolderId | null>(null);
  const leaveTimersRef = useRef<Partial<Record<WasteFolderId, number>>>({});
  const retractTimersRef = useRef<Partial<Record<WasteFolderId, number>>>({});
  const isReaderMountedRef = useRef(false);
  const dragStartX = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    folderStatesRef.current = folderStates;
  }, [folderStates]);

  useEffect(() => {
    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const clearLeaveTimer = useCallback((folderId: WasteFolderId) => {
    const timer = leaveTimersRef.current[folderId];
    if (timer !== undefined) {
      window.clearTimeout(timer);
      delete leaveTimersRef.current[folderId];
    }
  }, []);

  const clearRetractTimer = useCallback((folderId: WasteFolderId) => {
    const timer = retractTimersRef.current[folderId];
    if (timer !== undefined) {
      window.clearTimeout(timer);
      delete retractTimersRef.current[folderId];
    }
  }, []);

  const clearFolderTimers = useCallback(
    (folderId: WasteFolderId) => {
      clearLeaveTimer(folderId);
      clearRetractTimer(folderId);
    },
    [clearLeaveTimer, clearRetractTimer]
  );

  const startRetractingFolder = useCallback(
    (folderId: WasteFolderId) => {
      clearLeaveTimer(folderId);
      clearRetractTimer(folderId);
      const next = transitionRetractFolder(folderStatesRef.current, folderId);
      if (next === folderStatesRef.current) return;
      folderStatesRef.current = next;
      setFolderStates(next);

      retractTimersRef.current[folderId] = window.setTimeout(() => {
        delete retractTimersRef.current[folderId];
        const closed = transitionCloseFolder(folderStatesRef.current, folderId);
        if (closed !== folderStatesRef.current) {
          folderStatesRef.current = closed;
          setFolderStates(closed);
          // Release lingering click-focus so CSS :focus-visible does not keep the flap open
          const slotEl = folderRefs.current[folderId];
          const activeEl = document.activeElement;
          if (slotEl && activeEl instanceof HTMLElement && slotEl.contains(activeEl)) {
            activeEl.blur();
          }
        }
      }, FOLDER_CARDS_RETRACT_MS);
    },
    [clearLeaveTimer, clearRetractTimer]
  );

  const scheduleAutoClose = useCallback(
    (folderId: WasteFolderId) => {
      clearLeaveTimer(folderId);
      if (isReaderMountedRef.current) return;
      if (getFolderVisualState(folderStatesRef.current, folderId) !== 'open') return;
      leaveTimersRef.current[folderId] = window.setTimeout(() => {
        delete leaveTimersRef.current[folderId];
        if (hoveredFolderRef.current === folderId || isReaderMountedRef.current) return;
        startRetractingFolder(folderId);
      }, FOLDER_AUTO_CLOSE_DELAY_MS);
    },
    [clearLeaveTimer, startRetractingFolder]
  );

  const openFolder = useCallback(
    (folderId: WasteFolderId) => {
      clearFolderTimers(folderId);
      const { next, startedRetracting } = transitionOpenFolder(folderStatesRef.current, folderId);
      folderStatesRef.current = next;
      setFolderStates(next);

      // Begin two-stage retract-then-close on any previously open folder
      for (const otherId of startedRetracting) {
        clearLeaveTimer(otherId);
        clearRetractTimer(otherId);
        retractTimersRef.current[otherId] = window.setTimeout(() => {
          delete retractTimersRef.current[otherId];
          const closed = transitionCloseFolder(folderStatesRef.current, otherId);
          if (closed !== folderStatesRef.current) {
            folderStatesRef.current = closed;
            setFolderStates(closed);
          }
        }, FOLDER_CARDS_RETRACT_MS);
      }
    },
    [clearFolderTimers, clearLeaveTimer, clearRetractTimer]
  );

  const handleFolderMouseEnter = useCallback(
    (folderId: WasteFolderId) => {
      hoveredFolderRef.current = folderId;
      clearLeaveTimer(folderId);
      if (getFolderVisualState(folderStatesRef.current, folderId) === 'retracting') {
        openFolder(folderId);
      }
    },
    [clearLeaveTimer, openFolder]
  );

  const handleFolderMouseLeave = useCallback(
    (folderId: WasteFolderId) => {
      if (hoveredFolderRef.current === folderId) {
        hoveredFolderRef.current = null;
      }
      scheduleAutoClose(folderId);
    },
    [scheduleAutoClose]
  );

  useEffect(() => {
    const leaveTimers = leaveTimersRef.current;
    const retractTimers = retractTimersRef.current;
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      for (const timer of Object.values(leaveTimers)) {
        if (timer !== undefined) window.clearTimeout(timer);
      }
      for (const timer of Object.values(retractTimers)) {
        if (timer !== undefined) window.clearTimeout(timer);
      }
    };
  }, []);

  const unknownEntries = useMemo(() => getUnknownGuideEntries(), []);

  const visibleFolders = useMemo(() => {
    const ids = new Set(getVisibleFolderIds(filter));
    return WASTE_FOLDERS.filter((f) => ids.has(f.id));
  }, [filter]);

  const isReaderMounted = activeReaderIndex !== null && morphPhase !== 'idle';
  isReaderMountedRef.current = isReaderMounted;
  const activeFolder: WasteFolderDescriptor | null =
    isReaderMounted && visibleFolders[activeReaderIndex]
      ? visibleFolders[activeReaderIndex]
      : null;

  // Resume leave auto-close after reader overlay closes if the mouse is not hovering the open folder
  const prevReaderMountedRef = useRef(false);
  useEffect(() => {
    if (prevReaderMountedRef.current && !isReaderMounted) {
      for (const key of Object.keys(folderStatesRef.current) as WasteFolderId[]) {
        if (folderStatesRef.current[key] === 'open' && hoveredFolderRef.current !== key) {
          scheduleAutoClose(key);
        }
      }
    }
    prevReaderMountedRef.current = isReaderMounted;
  }, [isReaderMounted, scheduleAutoClose]);

  // Keep active reader index in bounds if filter tabs change
  useEffect(() => {
    if (activeReaderIndex !== null && activeReaderIndex >= visibleFolders.length) {
      setMorphPhase('idle');
      setActiveReaderIndex(null);
      setMorphOrigin(null);
    }
  }, [visibleFolders.length, activeReaderIndex]);

  const getOriginRect = useCallback((folderId: WasteFolderId): MorphOrigin => {
    const el = folderRefs.current[folderId];
    if (el) {
      const rect = el.getBoundingClientRect();
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        width: Math.max(120, Math.min(rect.width * 0.72, 164)),
        height: Math.max(150, Math.min(rect.height * 0.85, 214)),
        rotate: -3,
      };
    }
    return {
      cx: window.innerWidth / 2,
      cy: window.innerHeight / 2,
      width: 164,
      height: 214,
      rotate: 0,
    };
  }, []);

  const openFolderReader = useCallback(
    (folderIndex: number) => {
      const folder = visibleFolders[folderIndex];
      if (!folder) return;
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      openFolder(folder.id);
      setMorphOrigin(getOriginRect(folder.id));
      setActiveReaderIndex(folderIndex);
      setSlideDirection(null);
      setDragX(0);
      setMorphPhase('opening');

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setMorphPhase('open');
        });
      });
    },
    [visibleFolders, getOriginRect, openFolder]
  );

  const closeReader = useCallback(() => {
    if (activeReaderIndex === null || morphPhase === 'closing') return;
    const folder = visibleFolders[activeReaderIndex];
    if (folder) {
      setMorphOrigin(getOriginRect(folder.id));
    }
    setDragX(0);
    setIsDragging(false);
    setSlideDirection(null);
    setMorphPhase('closing');

    closeTimerRef.current = window.setTimeout(() => {
      setMorphPhase('idle');
      setActiveReaderIndex(null);
      setMorphOrigin(null);
    }, 440);
  }, [activeReaderIndex, morphPhase, visibleFolders, getOriginRect]);

  const goToNext = useCallback(() => {
    setActiveReaderIndex((prev) => {
      if (prev === null || prev >= visibleFolders.length - 1) return prev;
      setSlideDirection('left');
      return prev + 1;
    });
  }, [visibleFolders.length]);

  const goToPrev = useCallback(() => {
    setActiveReaderIndex((prev) => {
      if (prev === null || prev <= 0) return prev;
      setSlideDirection('right');
      return prev - 1;
    });
  }, []);

  useEffect(() => {
    if (!isReaderMounted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeReader();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        goToPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReaderMounted, closeReader, goToNext, goToPrev]);

  useEffect(() => {
    if (!slideDirection) return;
    const timer = window.setTimeout(() => setSlideDirection(null), 300);
    return () => window.clearTimeout(timer);
  }, [activeReaderIndex, slideDirection]);

  // Unified mouse/touch drag-to-switch-folders inside reader
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (morphPhase !== 'open') return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('[data-no-drag="true"]')) return;
    dragStartX.current = e.clientX;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartX.current === null || activeReaderIndex === null) return;
    const delta = e.clientX - dragStartX.current;
    const atStart = activeReaderIndex === 0 && delta > 0;
    const atEnd = activeReaderIndex === visibleFolders.length - 1 && delta < 0;
    setDragX(atStart || atEnd ? delta * 0.28 : delta);
  };

  const handlePointerEnd = () => {
    if (!isDragging || activeReaderIndex === null) return;
    const threshold = 68;
    if (dragX <= -threshold && activeReaderIndex < visibleFolders.length - 1) {
      goToNext();
    } else if (dragX >= threshold && activeReaderIndex > 0) {
      goToPrev();
    }
    setDragX(0);
    setIsDragging(false);
    dragStartX.current = null;
  };

  const handleFolderClick = (folderId: WasteFolderId, index: number) => {
    if (getFolderVisualState(folderStatesRef.current, folderId) === 'open') {
      openFolderReader(index);
    } else {
      openFolder(folderId);
    }
  };

  const isExpanded = morphPhase === 'open';
  const expandedW = Math.min(viewport.w * 0.92, 520);
  const expandedH = Math.min(viewport.h * 0.82, 620);

  const morphCardStyle: React.CSSProperties = (() => {
    if (!morphOrigin) return {};
    if (isExpanded) {
      return {
        position: 'fixed',
        left: `${viewport.w / 2}px`,
        top: `${viewport.h / 2}px`,
        width: `${expandedW}px`,
        height: `${expandedH}px`,
        borderRadius: '22px',
        transform: `translate(-50%, -50%) translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.02}deg)`,
        transition: isDragging
          ? 'none'
          : 'left 0.46s cubic-bezier(0.22, 1, 0.36, 1), top 0.46s cubic-bezier(0.22, 1, 0.36, 1), width 0.46s cubic-bezier(0.22, 1, 0.36, 1), height 0.46s cubic-bezier(0.22, 1, 0.36, 1), transform 0.46s cubic-bezier(0.22, 1, 0.36, 1), border-radius 0.46s cubic-bezier(0.22, 1, 0.36, 1)',
        touchAction: 'pan-y',
      };
    }
    return {
      position: 'fixed',
      left: `${morphOrigin.cx}px`,
      top: `${morphOrigin.cy}px`,
      width: `${morphOrigin.width}px`,
      height: `${morphOrigin.height}px`,
      borderRadius: '18px',
      transform: `translate(-50%, -50%) rotate(${morphOrigin.rotate}deg)`,
      transition:
        morphPhase === 'closing'
          ? 'left 0.42s cubic-bezier(0.22, 1, 0.36, 1), top 0.42s cubic-bezier(0.22, 1, 0.36, 1), width 0.42s cubic-bezier(0.22, 1, 0.36, 1), height 0.42s cubic-bezier(0.22, 1, 0.36, 1), transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), border-radius 0.42s cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none',
      touchAction: 'pan-y',
    };
  })();

  const activeItems = useMemo(() => {
    if (!activeFolder || activeFolder.isUnknown) return [];
    return getFolderItems(activeFolder.id, catalogItems, sortedIdSet, filter);
  }, [activeFolder, catalogItems, sortedIdSet, filter]);

  const activeRemainingItems = useMemo(
    () => activeItems.filter((item) => !sortedIdSet.has(item.id) && !inFlightIds.has(item.id)),
    [activeItems, sortedIdSet, inFlightIds]
  );

  const readerOverlay =
    isReaderMounted && activeFolder && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[75]"
            role="dialog"
            aria-modal="true"
            aria-label={activeFolder.label}
            data-testid="waste-folder-reader"
          >
            {/* Dark Backdrop */}
            <div
              onClick={closeReader}
              className={`fixed inset-0 bg-[#050c09]/80 backdrop-blur-md transition-opacity duration-300 ${
                isExpanded ? 'opacity-100' : 'opacity-0'
              }`}
            />

            {/* Desktop Flanking Prev Arrow */}
            {visibleFolders.length > 1 && (
              <button
                type="button"
                onClick={goToPrev}
                disabled={activeReaderIndex === 0}
                aria-label="Previous waste folder"
                data-testid="folder-reader-prev"
                style={{
                  left: `calc(50% - ${expandedW / 2}px - 58px)`,
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
                className={`hidden sm:flex fixed z-[76] items-center justify-center w-11 h-11 rounded-full border transition-all duration-200 cursor-pointer ${
                  isExpanded ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'
                } ${
                  activeReaderIndex === 0
                    ? 'opacity-25 border-white/10 text-zinc-500 cursor-not-allowed'
                    : 'bg-[#11201a]/90 hover:bg-[#1a3329] border-white/15 text-white shadow-lg'
                }`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Desktop Flanking Next Arrow */}
            {visibleFolders.length > 1 && (
              <button
                type="button"
                onClick={goToNext}
                disabled={activeReaderIndex === visibleFolders.length - 1}
                aria-label="Next waste folder"
                data-testid="folder-reader-next"
                style={{
                  left: `calc(50% + ${expandedW / 2}px + 14px)`,
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
                className={`hidden sm:flex fixed z-[76] items-center justify-center w-11 h-11 rounded-full border transition-all duration-200 cursor-pointer ${
                  isExpanded ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'
                } ${
                  activeReaderIndex === visibleFolders.length - 1
                    ? 'opacity-25 border-white/10 text-zinc-500 cursor-not-allowed'
                    : 'bg-[#11201a]/90 hover:bg-[#1a3329] border-white/15 text-white shadow-lg'
                }`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}

            {/* Morphing Folder Card Reader */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              style={{
                ...morphCardStyle,
                borderColor: activeFolder.shellBorder,
              }}
              className="z-[76] bg-[#0e1a15] border text-[#edf4f0] shadow-[0_32px_70px_-14px_rgba(0,0,0,0.86)] select-none cursor-grab active:cursor-grabbing overflow-hidden"
            >
              {/* Layer 1: Miniature Card Skeleton during FLIP transition */}
              <div
                className={`absolute inset-0 pointer-events-none transition-opacity ${
                  isExpanded ? 'opacity-0 duration-180' : 'opacity-100 duration-250 delay-75'
                }`}
              >
                <FolderCardSvg
                  filterId={`sortx_morph_${activeFolder.id}`}
                  fill={activeFolder.cardFill}
                  stroke={activeFolder.cardStroke}
                  lineFill={activeFolder.cardLineFill}
                  className="w-full h-full object-cover block"
                />
              </div>

              {/* Layer 2: Folder Contents */}
              <div
                key={activeFolder.id}
                className={`relative w-full h-full flex flex-col justify-between transition-all ${
                  isExpanded
                    ? 'opacity-100 translate-y-0 duration-250 delay-120'
                    : 'opacity-0 translate-y-2 duration-120 pointer-events-none'
                } ${
                  slideDirection === 'left'
                    ? 'sortx-folder-slide-left'
                    : slideDirection === 'right'
                      ? 'sortx-folder-slide-right'
                      : ''
                }`}
              >
                {/* Header */}
                <div className="px-5 pt-5 pb-4 border-b border-[var(--color-lab-border)] flex items-start justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--color-lab-muted)] tabular-nums">
                      <span style={{ color: activeFolder.textCss }} className="font-semibold">
                        Folder {activeFolder.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeFolder.colourLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeFolder.isUnknown
                          ? `${unknownEntries.length} items`
                          : `${activeItems.length} items`}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white leading-snug mt-0.5 flex items-center gap-2">
                      {React.createElement(FOLDER_ICONS[activeFolder.id], {
                        className: 'w-4 h-4 shrink-0',
                      })}
                      <span className="truncate">{activeFolder.label}</span>
                    </h3>
                    <p className="text-xs text-[var(--color-lab-muted)] mt-0.5">
                      {activeFolder.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeReader}
                    aria-label="Close folder"
                    data-testid="folder-reader-close"
                    className="p-2 rounded-lg border border-[var(--color-lab-border)] bg-[#14251e] text-[#b4ccc0] hover:text-white hover:border-[#4ec48d] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div
                  data-no-drag="true"
                  className="px-4 sm:px-5 py-3.5 overflow-y-auto flex-1 space-y-2.5 overscroll-contain"
                >
                  {activeFolder.isUnknown ? (
                    <>
                      <p className="text-xs text-[#c7d6d0] leading-relaxed pb-1">
                        These items do not have a confirmed household bin rule yet, so SortX never
                        guesses a bin for them. Ask your sanitation team or check local guidance.
                      </p>
                      {unknownEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-[#34454c] bg-[#141d21] p-3.5"
                        >
                          <h4 className="text-sm font-semibold text-white leading-snug">
                            {entry.name}
                          </h4>
                          <p className="text-xs text-[#a9bcc5] mt-1 leading-relaxed">
                            {entry.reason}
                          </p>
                          <p className="text-[11px] text-[#dce7ec] mt-1.5 leading-relaxed">
                            {entry.prepare}
                          </p>
                          {entry.warning && (
                            <p className="text-[11px] text-[#f3cf75] mt-1.5 flex items-start gap-1.5 leading-relaxed">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{entry.warning}</span>
                            </p>
                          )}
                          <p className="text-[10px] text-[#8096a1] mt-2">
                            Source: {entry.sourceName}
                          </p>
                        </div>
                      ))}
                    </>
                  ) : activeItems.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="text-sm font-semibold text-white">All sorted in this folder</p>
                      <p className="text-xs text-[var(--color-lab-muted)] mt-1">
                        Switch to the All tab or click Reset to sort these items again.
                      </p>
                    </div>
                  ) : (
                    activeItems.map((item) => {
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
                          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                            isSorted
                              ? 'opacity-75'
                              : isSelected
                                ? 'bg-[#1d3129] border-[#4ec48d]'
                                : isQueued
                                  ? 'bg-[#1a2b24] border-[#56a8e2]'
                                  : 'bg-[#12221c] border-[var(--color-lab-border)] hover:border-[#4b7261]'
                          }`}
                        >
                          {!isSorted && !isQueued ? (
                            <button
                              type="button"
                              onClick={(e) => onToggleSelect(e, item.id)}
                              aria-label={`Select ${item.name} for batch sorting`}
                              className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#3ba976] border-[#3ba976] text-[#08120e]'
                                  : 'border-[#3a5247] hover:border-[#7ca392]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </button>
                          ) : (
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0 ml-1 mr-1.5"
                              style={{ backgroundColor: item.primaryColor }}
                              aria-hidden="true"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onSortItem(item);
                              closeReader();
                            }}
                            disabled={isSorted || isQueued}
                            className="flex-1 min-w-0 text-left cursor-pointer disabled:cursor-default focus:outline-none"
                          >
                            <div className="text-sm font-semibold text-white leading-snug truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-[var(--color-lab-muted)] tabular-nums truncate">
                              {item.weightGrams} g · {item.stream}
                            </div>
                          </button>

                          {isSorted ? (
                            <span
                              className="text-[11px] font-semibold shrink-0"
                              style={{ color: meta.textCss }}
                            >
                              Sorted
                            </span>
                          ) : isQueued ? (
                            <span className="text-[11px] font-medium text-[#d9b56c] shrink-0">
                              Sorting…
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onSortItem(item);
                                closeReader();
                              }}
                              aria-label={`Sort ${item.name}`}
                              className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[#1d392d] hover:bg-[#3ba976] text-[#9ee8c4] hover:text-[#07130d] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Sort</span>
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Footer */}
                <div className="px-5 py-3 bg-[#0a1410] border-t border-[var(--color-lab-border)] flex items-center justify-between gap-3 shrink-0">
                  {activeFolder.isUnknown ? (
                    <button
                      type="button"
                      onClick={() => {
                        closeReader();
                        onOpenSearch();
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#3ba976] hover:bg-[#4ec48d] text-[#07130d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Check Item in Search</span>
                    </button>
                  ) : activeRemainingItems.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSortFolderRemaining(activeRemainingItems);
                        closeReader();
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#3ba976] hover:bg-[#4ec48d] text-[#07130d] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Sort {activeFolder.shortLabel} ({activeRemainingItems.length})
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#6de0aa]">
                      Folder complete
                    </span>
                  )}

                  <span className="text-[11px] font-mono font-semibold text-[var(--color-lab-muted)] tabular-nums whitespace-nowrap">
                    {activeReaderIndex + 1} / {visibleFolders.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Navigation Dots + Mobile Arrows */}
            {visibleFolders.length > 1 && (
              <div
                style={{
                  top: `calc(50% + ${expandedH / 2}px + 18px)`,
                  left: '50%',
                  transform: 'translateX(-50%)',
                }}
                className={`fixed z-[76] flex items-center gap-4 transition-all duration-250 ${
                  isExpanded
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-2 pointer-events-none'
                }`}
              >
                <button
                  type="button"
                  onClick={goToPrev}
                  disabled={activeReaderIndex === 0}
                  aria-label="Previous waste folder"
                  className={`sm:hidden flex items-center justify-center w-9 h-9 rounded-full border cursor-pointer ${
                    activeReaderIndex === 0
                      ? 'opacity-25 border-white/10 text-zinc-500'
                      : 'bg-[#11201a]/90 border-white/15 text-white'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2">
                  {visibleFolders.map((folder, idx) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        if (idx === activeReaderIndex) return;
                        setSlideDirection(idx > activeReaderIndex ? 'left' : 'right');
                        setActiveReaderIndex(idx);
                      }}
                      aria-label={`View ${folder.label} folder`}
                      className={`h-2 rounded-full transition-all duration-250 cursor-pointer ${
                        idx === activeReaderIndex
                          ? 'w-7'
                          : 'w-2 bg-white/30 hover:bg-white/55'
                      }`}
                      style={
                        idx === activeReaderIndex
                          ? { backgroundColor: folder.accentCss }
                          : undefined
                      }
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={goToNext}
                  disabled={activeReaderIndex === visibleFolders.length - 1}
                  aria-label="Next waste folder"
                  className={`sm:hidden flex items-center justify-center w-9 h-9 rounded-full border cursor-pointer ${
                    activeReaderIndex === visibleFolders.length - 1
                      ? 'opacity-25 border-white/10 text-zinc-500'
                      : 'bg-[#11201a]/90 border-white/15 text-white'
                  }`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        data-testid="waste-folders-grid"
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-7 sm:gap-x-5 sm:gap-y-8 pt-8 sm:pt-12"
      >
        {visibleFolders.map((folder, idx) => {
          const visualState = getFolderVisualState(folderStates, folder.id);
          const isOpen = visualState === 'open';
          const isRetracting = visualState === 'retracting';
          const items = folder.isUnknown
            ? []
            : getFolderItems(folder.id, catalogItems, sortedIdSet, filter);
          const sortedCount = items.filter((item) => sortedIdSet.has(item.id)).length;
          const countLabel = folder.isUnknown
            ? `${unknownEntries.length} items`
            : `${sortedCount}/${items.length} sorted`;
          const Icon = FOLDER_ICONS[folder.id];
          const previewTitles = folder.isUnknown
            ? unknownEntries.slice(0, 3).map((e) => e.name)
            : items.slice(0, 3).map((i) => i.name);

          return (
            <div
              key={folder.id}
              data-testid={`waste-folder-${folder.id}`}
              data-folder-state={visualState}
              onMouseEnter={() => handleFolderMouseEnter(folder.id)}
              onMouseLeave={() => handleFolderMouseLeave(folder.id)}
              className="flex flex-col items-center last:odd:col-span-2 md:last:odd:col-span-1"
            >
              {/* Scaled 3D Folder Stage */}
              <div
                ref={(el) => {
                  folderRefs.current[folder.id] = el;
                }}
                className="sortx-folder-slot"
              >
                <div
                  className={`sortx-folder ${isOpen ? 'is-open' : ''} ${isRetracting ? 'is-retracting' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  aria-label={`${folder.label} folder (${countLabel})`}
                  onClick={() => handleFolderClick(folder.id, idx)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      handleFolderClick(folder.id, idx);
                    }
                  }}
                >
                  <div className="sortx-folder-stage">
                    <div
                      className="sortx-folder-back"
                      style={{
                        backgroundColor: folder.shellBg,
                        border: `1px solid ${folder.shellBorder}`,
                      }}
                    />

                    {/* 3 Fanned Preview Cards */}
                    <div className="sortx-folder-cards">
                      {CARD_SLOTS.map((slot, sIdx) => (
                        <div
                          key={slot.key}
                          className={`sortx-folder-card sortx-folder-${slot.key}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isOpen) {
                              openFolder(folder.id);
                              return;
                            }
                            openFolderReader(idx);
                          }}
                        >
                          <div className="absolute top-3 left-3 right-3 pointer-events-none">
                            <span className="text-[10.5px] font-semibold text-zinc-700 truncate leading-tight block">
                              {previewTitles[sIdx] ?? folder.shortLabel}
                            </span>
                          </div>
                          <FolderCardSvg
                            filterId={`sortx_${folder.id}_${slot.suffix}`}
                            fill={folder.cardFill}
                            stroke={folder.cardStroke}
                            lineFill={folder.cardLineFill}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Frosted Glass Folder Flap */}
                    <div className="sortx-folder-flap">
                      <div className="sortx-folder-flap-blur" />
                      <svg
                        width={321}
                        height={241}
                        viewBox="0 0 321 241"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                      >
                        <g filter={`url(#sortx_flap_${folder.id})`}>
                          <path
                            d="M0 25C0 11.1929 11.1929 0 25 0H136.084C143.044 0 149.689 2.90139 154.42 8.00608L178.08 33.5343C182.811 38.639 189.456 41.5404 196.416 41.5404H296C309.807 41.5404 321 52.7333 321 66.5404V216C321 229.807 309.807 241 296 241H25C11.1929 241 0 229.807 0 216V25Z"
                            fill={folder.flapFill}
                          />
                          <path
                            d="M25 0.5H136.084C142.905 0.5 149.417 3.3431 154.054 8.3457L177.713 33.874C182.539 39.0808 189.317 42.04 196.416 42.04H296C309.531 42.04 320.5 53.0092 320.5 66.54V216C320.5 229.531 309.531 240.5 296 240.5H25C11.469 240.5 0.5 229.531 0.5 216V25C0.5 11.469 11.469 0.5 25 0.5Z"
                            stroke={folder.flapStroke}
                            strokeWidth={1.5}
                          />
                        </g>
                        <defs>
                          <filter
                            id={`sortx_flap_${folder.id}`}
                            x="-25.4"
                            y="-25.4"
                            width="371.8"
                            height="291.8"
                            filterUnits="userSpaceOnUse"
                            colorInterpolationFilters="sRGB"
                          >
                            <feFlood floodOpacity={0} result="BackgroundImageFix" />
                            <feBlend
                              mode="normal"
                              in="SourceGraphic"
                              in2="BackgroundImageFix"
                              result="shape"
                            />
                            <feColorMatrix
                              in="SourceAlpha"
                              type="matrix"
                              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
                              result="hardAlpha"
                            />
                            <feOffset />
                            <feGaussianBlur stdDeviation="2.65" />
                            <feComposite in2="hardAlpha" operator="arithmetic" k2={-1} k3={1} />
                            <feColorMatrix
                              type="matrix"
                              values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.28 0"
                            />
                            <feBlend
                              mode="normal"
                              in2="shape"
                              result={`effect1_inner_${folder.id}`}
                            />
                          </filter>
                        </defs>
                      </svg>

                      {/* Clean Label Engraved on Front Flap */}
                      <div className="absolute inset-x-0 bottom-0 top-[56px] px-6 pb-6 flex flex-col justify-between pointer-events-none">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center justify-center shrink-0"
                            style={{ color: folder.textCss }}
                            aria-hidden="true"
                          >
                            <Icon className="w-7 h-7" />
                          </span>
                          <span
                            className="font-mono text-sm font-bold tabular-nums opacity-90"
                            style={{ color: folder.textCss }}
                          >
                            {folder.number}
                          </span>
                        </div>
                        <div>
                          <div className="font-display text-[26px] font-bold text-white leading-tight tracking-tight">
                            {folder.shortLabel}
                          </div>
                          <div
                            className="text-sm font-medium mt-1 tabular-nums"
                            style={{ color: folder.textCss }}
                          >
                            {countLabel}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quiet Unboxed Caption & Action Trigger under each Folder */}
              <div className="mt-2.5 text-center w-full max-w-[180px]">
                <button
                  type="button"
                  onClick={() => openFolderReader(idx)}
                  data-testid={`open-folder-btn-${folder.id}`}
                  className="text-xs font-semibold text-[#e6f0eb] hover:text-white transition-colors inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>{isOpen ? 'Open items' : `View ${folder.shortLabel}`}</span>
                  <ChevronRight className="w-3.5 h-3.5" style={{ color: folder.accentCss }} />
                </button>
                <p className="text-[11px] text-[var(--color-lab-muted)] leading-snug mt-0.5 truncate">
                  {folder.colourLabel} · {folder.isUnknown ? `${unknownEntries.length}` : items.length}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {readerOverlay}
    </>
  );
}
