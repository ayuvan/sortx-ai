import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  Calendar,
  CheckCircle2,
  Circle,
  Sparkles,
  Layers,
  Rocket,
  Hand,
} from 'lucide-react';

// Document data mapped left-to-right across the fanned cards:
// card-3 (left) -> Index 0, card-2 (center) -> Index 1, card-1 (right) -> Index 2
const FILES = [
  {
    id: 'roadmap',
    cardClass: 'card-3',
    filterId: 'filter0_i_card_3',
    openRotation: -14,
    number: '01',
    shortTitle: 'Project Roadmap Q1',
    title: 'Project Roadmap Q1',
    category: 'Strategy',
    date: 'Jan 06, 2027',
    status: 'Approved',
    icon: FileText,
    summary:
      'A tactile, depth-driven document organizer designed to make digital files feel physical, immediate, and effortless to browse on both desktop and touch devices.',
    checklist: [
      { id: 'r1', text: 'Finalize 3D perspective & frosted-glass folder shell', done: true },
      { id: 'r2', text: 'Ship seamless FLIP card morphing & content reveal', done: true },
      { id: 'r3', text: 'Calibrate touch swipe velocity & rubber-band physics', done: false },
    ],
    tags: ['Spatial UI', 'Q1 Milestone', 'Core UX'],
    metrics: [
      { label: 'Target Latency', value: '< 16ms' },
      { label: 'Core Files', value: '3 Docs' },
      { label: 'Owner', value: 'Product Team' },
    ],
  },
  {
    id: 'design',
    cardClass: 'card-2',
    filterId: 'filter0_i_card_2',
    openRotation: -3,
    number: '02',
    shortTitle: 'Design System Specs',
    title: 'Design System Specs',
    category: 'UI / UX',
    date: 'Jan 12, 2027',
    status: 'In Review',
    icon: Layers,
    summary:
      'Visual tokens and spring easing curves calibrated for a refined, distraction-free reading experience with realistic frosted-glass layering.',
    checklist: [
      { id: 'd1', text: 'Flap blur(6px) with custom SVG tab clip-path (-55deg)', done: true },
      { id: 'd2', text: 'Morph curve: cubic-bezier(0.22, 1, 0.36, 1) at 480ms', done: true },
      { id: 'd3', text: 'Verify reduced-motion fallbacks & keyboard focus rings', done: false },
    ],
    tags: ['Tokens', 'Motion', 'Accessibility'],
    metrics: [
      { label: 'Perspective', value: '800px' },
      { label: 'Flap Tilt', value: '-55deg' },
      { label: 'Surface', value: '#F1F1F1' },
    ],
  },
  {
    id: 'launch',
    cardClass: 'card-1',
    filterId: 'filter0_i_card_1',
    openRotation: 18,
    number: '03',
    shortTitle: 'Launch Checklist',
    title: 'Launch Checklist',
    category: 'Operations',
    date: 'Jan 20, 2027',
    status: 'Ready',
    icon: Rocket,
    summary:
      'Phased release schedule covering interactive QA, touch gesture calibration, keyboard accessibility, and final production deployment.',
    checklist: [
      { id: 'l1', text: 'Verify touch swipe & mouse drag thresholds across devices', done: true },
      { id: 'l2', text: 'Confirm Escape, Left, and Right arrow key navigation', done: true },
      { id: 'l3', text: 'Publish live interactive demo & release notes', done: false },
    ],
    tags: ['v1.0.0', 'QA Pass', 'Rollout'],
    metrics: [
      { label: 'Release', value: 'v1.0.0' },
      { label: 'QA Pass', value: '100%' },
      { label: 'Target Date', value: 'Jan 20' },
    ],
  },
];

// Reusable exact SVG card graphic from the original folder design
const CardSvg = ({ filterId, className = 'block select-none' }) => (
  <svg
    width={164}
    height={214}
    viewBox="0 0 164 214"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <g filter={`url(#${filterId})`}>
      <rect width="163.078" height="213.262" rx={20} fill="var(--card-fill)" />
    </g>
    <rect
      x="0.5"
      y="0.5"
      width="162.078"
      height="212.262"
      rx="19.5"
      stroke="var(--card-stroke)"
    />
    <rect
      x="14.1193"
      y="31.2091"
      width="134.84"
      height="11.8892"
      rx="5.94459"
      fill="var(--card-line-fill)"
    />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="60.9939" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="60.9617" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="75.1122" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="75.0801" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="89.2306" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="89.1985" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="103.349" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="103.317" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="117.467" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="117.435" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="14.8253" y="131.586" fill="var(--card-line-fill)" />
    <rect width="64.5183" height="5.88276" rx="2.94138" x="84.4303" y="131.554" fill="var(--card-line-fill)" />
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
          values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"
        />
        <feBlend mode="normal" in2="shape" result={`effect1_${filterId}`} />
      </filter>
    </defs>
  </svg>
);

export default function App() {
  const [isFolderOpen, setIsFolderOpen] = useState(false);
  const [activeFileIndex, setActiveFileIndex] = useState(null);

  // Morphing FLIP state: 'idle' | 'opening' | 'open' | 'closing'
  const [morphPhase, setMorphPhase] = useState('idle');
  const [morphOrigin, setMorphOrigin] = useState(null);
  const cardRefs = useRef({});
  const closeTimerRef = useRef(null);

  // Track viewport size for responsive centered card morphing
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Interactive checklist state per file
  const [checkedMap, setCheckedMap] = useState(() => {
    const initial = {};
    FILES.forEach((f) => {
      f.checklist.forEach((item) => {
        initial[item.id] = item.done;
      });
    });
    return initial;
  });

  // Swipe / Drag state for the Document Reader
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [slideDirection, setSlideDirection] = useState(null); // 'left' | 'right' | null
  const dragStartX = useRef(null);

  const isReaderMounted = activeFileIndex !== null && morphPhase !== 'idle';

  // Measure the clicked/active card's exact position in the folder for the FLIP transition
  const getCardOriginRect = useCallback((index) => {
    const el = cardRefs.current[index];
    const file = FILES[index];
    if (el) {
      const rect = el.getBoundingClientRect();
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        width: 164,
        height: 214,
        rotate: file ? file.openRotation : 0,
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

  const openCardWithMorph = useCallback(
    (fileIndex) => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      const origin = getCardOriginRect(fileIndex);
      setMorphOrigin(origin);
      setActiveFileIndex(fileIndex);
      setSlideDirection(null);
      setDragX(0);
      setMorphPhase('opening');

      // Double rAF ensures the browser paints the initial origin frame before transitioning
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setMorphPhase('open');
        });
      });
    },
    [getCardOriginRect]
  );

  const closeReader = useCallback(() => {
    if (activeFileIndex === null || morphPhase === 'closing') return;
    // Measure the currently active card's slot in the folder so it flies back to its own position
    const targetOrigin = getCardOriginRect(activeFileIndex);
    setMorphOrigin(targetOrigin);
    setDragX(0);
    setIsDragging(false);
    setSlideDirection(null);
    setMorphPhase('closing');

    closeTimerRef.current = setTimeout(() => {
      setMorphPhase('idle');
      setActiveFileIndex(null);
      setMorphOrigin(null);
    }, 460);
  }, [activeFileIndex, morphPhase, getCardOriginRect]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const goToNext = useCallback(() => {
    setActiveFileIndex((prev) => {
      if (prev === null || prev >= FILES.length - 1) return prev;
      setSlideDirection('left');
      return prev + 1;
    });
  }, []);

  const goToPrev = useCallback(() => {
    setActiveFileIndex((prev) => {
      if (prev === null || prev <= 0) return prev;
      setSlideDirection('right');
      return prev - 1;
    });
  }, []);

  // Keyboard navigation when reader is open
  useEffect(() => {
    if (!isReaderMounted) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeReader();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        goToPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReaderMounted, closeReader, goToNext, goToPrev]);

  // Clear slide animation class after transition completes
  useEffect(() => {
    if (!slideDirection) return;
    const timer = setTimeout(() => setSlideDirection(null), 320);
    return () => clearTimeout(timer);
  }, [activeFileIndex, slideDirection]);

  // Pointer handlers for unified touch + mouse swipe
  const handlePointerDown = (e) => {
    if (morphPhase !== 'open') return;
    // Ignore clicks on buttons or interactive checklist items inside the card
    if (e.target.closest('button') || e.target.closest('[data-no-drag="true"]')) return;
    dragStartX.current = e.clientX;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDragging || dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;

    // Apply subtle rubber-band resistance at the first and last file
    const atStart = activeFileIndex === 0 && delta > 0;
    const atEnd = activeFileIndex === FILES.length - 1 && delta < 0;
    const resistedDelta = atStart || atEnd ? delta * 0.28 : delta;
    setDragX(resistedDelta);
  };

  const handlePointerEnd = () => {
    if (!isDragging) return;
    const threshold = 70;
    if (dragX <= -threshold && activeFileIndex < FILES.length - 1) {
      goToNext();
    } else if (dragX >= threshold && activeFileIndex > 0) {
      goToPrev();
    }
    setDragX(0);
    setIsDragging(false);
    dragStartX.current = null;
  };

  const toggleCheckItem = (itemId) => {
    setCheckedMap((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const handleFolderClick = () => {
    setIsFolderOpen((prev) => !prev);
  };

  const handleCardClick = (e, fileIndex) => {
    e.stopPropagation();
    if (!isFolderOpen) {
      setIsFolderOpen(true);
      return;
    }
    openCardWithMorph(fileIndex);
  };

  // Render cards in DOM order matching original: card-1, card-2, card-3
  const renderOrder = [
    { file: FILES[2], index: 2 }, // card-1 (right)
    { file: FILES[1], index: 1 }, // card-2 (center)
    { file: FILES[0], index: 0 }, // card-3 (left)
  ];

  const activeFile = isReaderMounted ? FILES[activeFileIndex] : null;
  const ActiveIcon = activeFile ? activeFile.icon : FileText;

  // Dynamic status pill text
  const statusText = isReaderMounted
    ? 'Swipe or drag left/right to switch files'
    : isFolderOpen
      ? 'Click any card to expand'
      : 'Click folder to open';

  // Compute target expanded dimensions and inline morphing style
  const isExpanded = morphPhase === 'open';
  const expandedW = Math.min(viewport.w * 0.9, 440);
  const expandedH = Math.min(viewport.h * 0.78, 560);

  const morphCardStyle = (() => {
    if (!morphOrigin) return {};
    if (isExpanded) {
      return {
        position: 'fixed',
        left: `${viewport.w / 2}px`,
        top: `${viewport.h / 2}px`,
        width: `${expandedW}px`,
        height: `${expandedH}px`,
        borderRadius: '24px',
        transform: `translate(-50%, -50%) translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.025}deg)`,
        transition: isDragging
          ? 'none'
          : 'left 0.48s cubic-bezier(0.22, 1, 0.36, 1), top 0.48s cubic-bezier(0.22, 1, 0.36, 1), width 0.48s cubic-bezier(0.22, 1, 0.36, 1), height 0.48s cubic-bezier(0.22, 1, 0.36, 1), transform 0.48s cubic-bezier(0.22, 1, 0.36, 1), border-radius 0.48s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.48s cubic-bezier(0.22, 1, 0.36, 1)',
        touchAction: 'pan-y',
      };
    }
    return {
      position: 'fixed',
      left: `${morphOrigin.cx}px`,
      top: `${morphOrigin.cy}px`,
      width: `${morphOrigin.width}px`,
      height: `${morphOrigin.height}px`,
      borderRadius: '20px',
      transform: `translate(-50%, -50%) rotate(${morphOrigin.rotate}deg)`,
      transition:
        morphPhase === 'closing'
          ? 'left 0.44s cubic-bezier(0.22, 1, 0.36, 1), top 0.44s cubic-bezier(0.22, 1, 0.36, 1), width 0.44s cubic-bezier(0.22, 1, 0.36, 1), height 0.44s cubic-bezier(0.22, 1, 0.36, 1), transform 0.44s cubic-bezier(0.22, 1, 0.36, 1), border-radius 0.44s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.44s cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none',
      touchAction: 'pan-y',
    };
  })();

  return (
    <div className="folder-app-root min-h-screen w-full flex flex-col items-center justify-center relative overflow-hidden px-4 py-12">
      {/* Exact CSS variables, 3D folder transforms, and frosted glass flap */}
      <style>{`
        .folder-app-root {
          --back-fill: #000000;
          --back-inset-shadow: inset 0 0 6px 2px rgba(255, 255, 255, 0.37);
          --flap-fill: #292929;
          --flap-fill-opacity: 0.25;
          --flap-stroke: #979797;
          --card-fill: #f1f1f1;
          --card-stroke: #e0e0e0;
          --card-line-fill: #d4d4d4;

          --base-w: 321px;
          --base-h: 270px;

          background: radial-gradient(circle at 50% 35%, #1c1d24 0%, #121318 52%, #0e0e11 100%);
        }

        .folder {
          position: relative;
          width: var(--base-w);
          height: var(--base-h);
          display: block;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
        }

        .folder-stage {
          position: absolute;
          inset: 0;
          perspective: 800px;
        }

        .folder-back {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: var(--base-w);
          height: var(--base-h);
          border-radius: 25px;
          background-color: var(--back-fill);
          box-shadow: var(--back-inset-shadow), 0 28px 60px -12px rgba(0, 0, 0, 0.75);
        }

        .cards {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 0;
          height: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .card {
          position: absolute;
          top: 50%;
          left: 50%;
          transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.15), filter 0.3s ease, opacity 0.15s ease;
          border-radius: 20px;
        }

        .card-1 {
          transform: translate(-50%, -50%) translate(40px, -10px) rotate(10deg);
        }
        .card-2 {
          transform: translate(-50%, -50%) translate(3px, -20px) rotate(2deg);
          transition-delay: 0.02s;
        }
        .card-3 {
          transform: translate(-50%, -50%) translate(-40px, -22px) rotate(-5deg);
        }

        .folder:not(.is-open):hover .card-1 {
          transform: translate(-50%, -50%) translate(40px, -30px) rotate(14deg);
          transition-delay: 0.12s;
        }

        .folder:not(.is-open):hover .card-2 {
          transform: translate(-50%, -50%) translate(3px, -35px) rotate(-1deg);
          transition-delay: 0.06s;
        }

        .folder:not(.is-open):hover .card-3 {
          transform: translate(-50%, -50%) translate(-40px, -44px) rotate(-9deg);
          transition-delay: 0s;
        }

        .folder.is-open .card-1 {
          transform: translate(-50%, -50%) translate(70px, -160px) rotate(18deg);
          transition-delay: 0.1s;
          cursor: pointer;
        }

        .folder.is-open .card-2 {
          transform: translate(-50%, -50%) translate(0px, -180px) rotate(-3deg);
          transition-delay: 0.05s;
          cursor: pointer;
        }

        .folder.is-open .card-3 {
          transform: translate(-50%, -50%) translate(-65px, -170px) rotate(-14deg);
          transition-delay: 0s;
          cursor: pointer;
        }

        .folder.is-open .card:hover {
          z-index: 20;
          filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.55));
        }

        .folder.is-open .card-1:hover {
          transform: translate(-50%, -50%) translate(74px, -182px) rotate(16deg) scale(1.05);
          transition-delay: 0s;
        }

        .folder.is-open .card-2:hover {
          transform: translate(-50%, -50%) translate(0px, -202px) rotate(0deg) scale(1.05);
          transition-delay: 0s;
        }

        .folder.is-open .card-3:hover {
          transform: translate(-50%, -50%) translate(-69px, -192px) rotate(-12deg) scale(1.05);
          transition-delay: 0s;
        }

        .card-pill {
          opacity: 0;
          transform: translate(-50%, 6px);
          transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.15);
          pointer-events: none;
        }

        .folder.is-open .card:hover .card-pill,
        .folder.is-open .card:focus-visible .card-pill {
          opacity: 1;
          transform: translate(-50%, 0);
        }

        .flap {
          position: absolute;
          top: 50%;
          left: 50%;
          margin-top: 16px;
          width: 321px;
          height: 241px;
          transform: translate(-50%, -50%) rotateX(-15deg);
          transform-origin: bottom center;
          transform-style: preserve-3d;
          transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.1);
          pointer-events: none;
        }

        .folder:hover .flap {
          transform: translate(-50%, -50%) rotateX(-45deg);
        }

        .folder.is-open .flap {
          transform: translate(-50%, -50%) rotateX(-55deg);
        }

        .flap-blur {
          position: absolute;
          inset: 0;
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          clip-path: path(
            "M0 25C0 11.1929 11.1929 0 25 0H136.084C143.044 0 149.689 2.90139 154.42 8.00608L178.08 33.5343C182.811 38.639 189.456 41.5404 196.416 41.5404H296C309.807 41.5404 321 52.7333 321 66.5404V216C321 229.807 309.807 241 296 241H25C11.1929 241 0 229.807 0 216V25Z"
          );
          -webkit-clip-path: path(
            "M0 25C0 11.1929 11.1929 0 25 0H136.084C143.044 0 149.689 2.90139 154.42 8.00608L178.08 33.5343C182.811 38.639 189.456 41.5404 196.416 41.5404H296C309.807 41.5404 321 52.7333 321 66.5404V216C321 229.807 309.807 241 296 241H25C11.1929 241 0 229.807 0 216V25Z"
          );
          transform: translateZ(0);
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }

        .flap svg {
          position: absolute;
          inset: 0;
        }

        @keyframes slideInFromRight {
          from {
            opacity: 0;
            transform: translateX(36px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInFromLeft {
          from {
            opacity: 0;
            transform: translateX(-36px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .slide-left {
          animation: slideInFromRight 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        .slide-right {
          animation: slideInFromLeft 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @media (prefers-reduced-motion: reduce) {
          .card,
          .flap,
          .card-pill,
          .slide-left,
          .slide-right {
            transition: none !important;
            animation: none !important;
          }
        }
      `}</style>

      {/* Main Folder Stage with generous headroom for fanned cards */}
      <div className="flex flex-col items-center justify-center pt-36 sm:pt-44 pb-8">
        <div
          className={`folder ${isFolderOpen ? 'is-open' : ''}`}
          onClick={handleFolderClick}
          role="button"
          tabIndex={0}
          aria-expanded={isFolderOpen}
          aria-label={isFolderOpen ? 'Close folder' : 'Open folder'}
          onKeyDown={(e) => {
            if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              handleFolderClick();
            }
          }}
        >
          <div className="folder-stage">
            <div className="folder-back" />

            {/* Fanned Interactive Cards */}
            <div className="cards">
              {renderOrder.map(({ file, index }) => {
                const isHiddenInFolder = isReaderMounted && activeFileIndex === index;
                return (
                  <div
                    key={file.id}
                    ref={(el) => {
                      cardRefs.current[index] = el;
                    }}
                    className={`card ${file.cardClass}`}
                    style={{
                      opacity: isHiddenInFolder ? 0 : 1,
                      pointerEvents: isHiddenInFolder ? 'none' : undefined,
                    }}
                    onClick={(e) => handleCardClick(e, index)}
                    role="button"
                    tabIndex={isFolderOpen ? 0 : -1}
                    aria-label={`Open ${file.shortTitle}`}
                    onKeyDown={(e) => {
                      if (isFolderOpen && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        e.stopPropagation();
                        openCardWithMorph(index);
                      }
                    }}
                  >
                    {/* Floating hover label pill */}
                    <div className="card-pill absolute -top-9 left-1/2 whitespace-nowrap z-30">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium tracking-wide bg-zinc-900/95 text-zinc-100 border border-white/15 shadow-lg backdrop-blur-md">
                        <span className="text-zinc-400 font-mono">{file.number}</span>
                        <span className="text-zinc-500">•</span>
                        <span>{file.shortTitle}</span>
                      </span>
                    </div>

                    {/* Subtle top badge on card when open */}
                    <div
                      className={`absolute top-2.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none transition-opacity duration-300 ${
                        isFolderOpen ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      <span className="text-[10px] font-semibold tracking-wider uppercase text-zinc-500">
                        {file.number}
                      </span>
                      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-zinc-200/80 text-zinc-600">
                        {file.category}
                      </span>
                    </div>

                    <CardSvg filterId={file.filterId} />
                  </div>
                );
              })}
            </div>

            {/* Frosted Glass Folder Flap */}
            <div className="flap">
              <div className="flap-blur" />
              <svg
                width={321}
                height={241}
                viewBox="0 0 321 241"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <g filter="url(#filter0_i_flap)">
                  <path
                    d="M0 25C0 11.1929 11.1929 0 25 0H136.084C143.044 0 149.689 2.90139 154.42 8.00608L178.08 33.5343C182.811 38.639 189.456 41.5404 196.416 41.5404H296C309.807 41.5404 321 52.7333 321 66.5404V216C321 229.807 309.807 241 296 241H25C11.1929 241 0 229.807 0 216V25Z"
                    fill="var(--flap-fill)"
                    fillOpacity="var(--flap-fill-opacity)"
                  />
                  <path
                    d="M25 0.5H136.084C142.905 0.5 149.417 3.3431 154.054 8.3457L177.713 33.874C182.539 39.0808 189.317 42.04 196.416 42.04H296C309.531 42.04 320.5 53.0092 320.5 66.54V216C320.5 229.531 309.531 240.5 296 240.5H25C11.469 240.5 0.5 229.531 0.5 216V25C0.5 11.469 11.469 0.5 25 0.5Z"
                    stroke="var(--flap-stroke)"
                  />
                </g>
                <defs>
                  <filter
                    id="filter0_i_flap"
                    x="-25.4"
                    y="-25.4"
                    width="371.8"
                    height="291.8"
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
                    <feOffset />
                    <feGaussianBlur stdDeviation="2.65" />
                    <feComposite in2="hardAlpha" operator="arithmetic" k2={-1} k3={1} />
                    <feColorMatrix
                      type="matrix"
                      values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.37 0"
                    />
                    <feBlend mode="normal" in2="shape" result="effect1_innerShadow_flap" />
                  </filter>
                </defs>
              </svg>
            </div>
          </div>
        </div>

        {/* Minimal Status Pill & Quick File Selectors */}
        <div className="mt-10 flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-zinc-400 tracking-wide">
            <span
              className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
                isFolderOpen ? 'bg-emerald-400' : 'bg-zinc-500'
              }`}
            />
            <span>{statusText}</span>
          </div>

          {isFolderOpen && !isReaderMounted && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {FILES.map((file, idx) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => openCardWithMorph(idx)}
                  className="px-3 py-1 rounded-full text-[11px] font-medium text-zinc-400 hover:text-zinc-100 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] transition-colors cursor-pointer"
                >
                  {file.number} • {file.shortTitle}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Seamless Morphing Document Reader Overlay */}
      {isReaderMounted && activeFile && (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-label={activeFile.title}
        >
          {/* Soft Dark Blurred Backdrop */}
          <div
            onClick={closeReader}
            className={`fixed inset-0 bg-black/75 backdrop-blur-md transition-opacity duration-300 ${
              isExpanded ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Flanking Desktop Left Arrow */}
          <button
            type="button"
            onClick={goToPrev}
            disabled={activeFileIndex === 0}
            aria-label="Previous file"
            style={{
              left: `calc(50% - ${expandedW / 2}px - 60px)`,
              top: '50%',
              transform: 'translateY(-50%)',
            }}
            className={`hidden sm:flex fixed z-50 items-center justify-center w-11 h-11 rounded-full border transition-all duration-300 cursor-pointer ${
              isExpanded ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'
            } ${
              activeFileIndex === 0
                ? 'opacity-25 border-white/10 text-zinc-500 cursor-not-allowed'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white shadow-lg active:scale-95'
            }`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Flanking Desktop Right Arrow */}
          <button
            type="button"
            onClick={goToNext}
            disabled={activeFileIndex === FILES.length - 1}
            aria-label="Next file"
            style={{
              left: `calc(50% + ${expandedW / 2}px + 16px)`,
              top: '50%',
              transform: 'translateY(-50%)',
            }}
            className={`hidden sm:flex fixed z-50 items-center justify-center w-11 h-11 rounded-full border transition-all duration-300 cursor-pointer ${
              isExpanded ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'
            } ${
              activeFileIndex === FILES.length - 1
                ? 'opacity-25 border-white/10 text-zinc-500 cursor-not-allowed'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white shadow-lg active:scale-95'
            }`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* The Morphing Paper Card Container */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            style={morphCardStyle}
            className="z-50 bg-[#f1f1f1] border border-[#e0e0e0] text-zinc-900 shadow-[inset_3px_5px_8px_rgba(255,255,255,0.9),0_30px_70px_-15px_rgba(0,0,0,0.85)] select-none cursor-grab active:cursor-grabbing overflow-hidden"
          >
            {/* Layer 1: Miniature SVG Skeleton (fades out during expand, fades back in during close) */}
            <div
              className={`absolute inset-0 pointer-events-none transition-opacity ${
                isExpanded ? 'opacity-0 duration-200' : 'opacity-100 duration-300 delay-100'
              }`}
            >
              <CardSvg
                filterId={`${activeFile.filterId}_morph`}
                className="w-full h-full object-cover block"
              />
            </div>

            {/* Layer 2: Rich Document Content (fades in with slight stagger as card expands) */}
            <div
              key={activeFile.id}
              className={`relative w-full h-full flex flex-col justify-between transition-all ${
                isExpanded
                  ? 'opacity-100 translate-y-0 duration-300 delay-150'
                  : 'opacity-0 translate-y-2 duration-150 pointer-events-none'
              } ${
                slideDirection === 'left'
                  ? 'slide-left'
                  : slideDirection === 'right'
                    ? 'slide-right'
                    : ''
              }`}
            >
              {/* Card Header */}
              <div className="px-6 pt-6 pb-4 border-b border-zinc-200/90 flex items-start justify-between gap-4 shrink-0">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-900 text-zinc-100">
                      <ActiveIcon className="w-3 h-3" />
                      {activeFile.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                      <Calendar className="w-3 h-3" />
                      {activeFile.date}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <Sparkles className="w-2.5 h-2.5" />
                      {activeFile.status}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-zinc-900 leading-snug">
                    {activeFile.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={closeReader}
                  aria-label="Close document"
                  className="p-2 rounded-full bg-zinc-200/70 hover:bg-zinc-300/80 text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Card Body */}
              <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
                <p className="text-sm leading-relaxed text-zinc-700">
                  {activeFile.summary}
                </p>

                {/* Interactive Checklist */}
                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Action Items
                  </h3>
                  <ul className="space-y-2">
                    {activeFile.checklist.map((item) => {
                      const isDone = !!checkedMap[item.id];
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            data-no-drag="true"
                            onClick={() => toggleCheckItem(item.id)}
                            className="w-full flex items-start gap-2.5 text-left text-sm p-2 -mx-2 rounded-xl hover:bg-black/[0.04] transition-colors cursor-pointer"
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                            )}
                            <span
                              className={`leading-snug transition-colors ${
                                isDone ? 'line-through text-zinc-400' : 'text-zinc-800'
                              }`}
                            >
                              {item.text}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1.5">
                  {activeFile.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-200/70 text-zinc-600"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  {activeFile.metrics.map((metric, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white/75 border border-zinc-200/80 px-3 py-2"
                    >
                      <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        {metric.label}
                      </div>
                      <div className="text-xs font-semibold text-zinc-800 mt-0.5 truncate">
                        {metric.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card Footer */}
              <div className="px-6 py-3 bg-zinc-200/45 border-t border-zinc-200/80 flex items-center justify-between text-[11px] text-zinc-500 shrink-0">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Hand className="w-3.5 h-3.5" />
                  Drag or swipe to switch
                </span>
                <span className="font-mono font-semibold text-zinc-700">
                  {activeFileIndex + 1} / {FILES.length}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Controls: Mobile Arrows + Indicator Dots */}
          <div
            style={{
              top: `calc(50% + ${expandedH / 2}px + 22px)`,
              left: '50%',
              transform: 'translateX(-50%)',
            }}
            className={`fixed z-50 flex items-center gap-5 transition-all duration-300 ${
              isExpanded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={goToPrev}
              disabled={activeFileIndex === 0}
              aria-label="Previous file"
              className={`sm:hidden flex items-center justify-center w-9 h-9 rounded-full border transition-all cursor-pointer ${
                activeFileIndex === 0
                  ? 'opacity-25 border-white/10 text-zinc-500'
                  : 'bg-white/10 border-white/15 text-white active:scale-95'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2">
              {FILES.map((file, idx) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => {
                    if (idx === activeFileIndex) return;
                    setSlideDirection(idx > activeFileIndex ? 'left' : 'right');
                    setActiveFileIndex(idx);
                  }}
                  aria-label={`View ${file.shortTitle}`}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === activeFileIndex
                      ? 'w-7 bg-white'
                      : 'w-2 bg-white/30 hover:bg-white/55'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={goToNext}
              disabled={activeFileIndex === FILES.length - 1}
              aria-label="Next file"
              className={`sm:hidden flex items-center justify-center w-9 h-9 rounded-full border transition-all cursor-pointer ${
                activeFileIndex === FILES.length - 1
                  ? 'opacity-25 border-white/10 text-zinc-500'
                  : 'bg-white/10 border-white/15 text-white active:scale-95'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
