import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Droplets,
  Layers,
  LayoutGrid,
  Leaf,
  Menu,
  Recycle,
  RotateCw,
  ScanLine,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { TiltSurface, useScrollAndPointerParallax } from './ParallaxLayer';
import { WelcomeIntro } from './WelcomeIntro';
import { SortxLogo } from './SortxLogo';
import { AutumnLeavesOverlay } from './AutumnLeavesOverlay';
import { AutumnParkRobotScene } from './AutumnParkRobotScene';
import { RevealOnScroll } from './RevealOnScroll';
import {
  FlashcardGestureWalkthrough,
  hasCompletedFlashcardWalkthrough,
  markFlashcardWalkthroughCompleted,
  type WalkthroughStep,
} from './FlashcardGestureWalkthrough';
import {
  computeImpactBarMetrics,
  computeScrollProgress,
} from '../utils/landingMetrics';

interface HomePageProps {
  onLaunchAiLab: () => void;
  skipWelcome?: boolean;
  hasVisitedSortx?: boolean;
}

type GuideCategory = 'dry' | 'wet' | 'sanitary' | 'special';

const HERO_IMG = '/src/assets/images/hero_recycling_pavilion_1798120572839.jpg';
const DRY_IMG = '/src/assets/images/edu_dry_materials_1798120573755.jpg';
const WET_IMG = '/src/assets/images/edu_wet_organics_1798120574648.jpg';
const SANITARY_IMG = '/src/assets/images/edu_sanitary_waste_1798290033423.jpg';
const SPECIAL_IMG = '/src/assets/images/edu_special_waste_1798290035121.jpg';
const SCANNER_IMG = '/src/assets/images/ai_optical_four_lane_gantry_1798292337457.jpg';
const HABITS_IMG = '/src/assets/images/household_four_bin_habits_1798292337452.jpg';

const DASHBOARD_CARDS = [
  {
    id: 'practice-items',
    title: '20 Practice Items Tested',
    desc: 'Sort a curated set of everyday plastics, cartons, cans, and food scraps step by step.',
    icon: ClipboardCheck,
    accentClass: 'bg-[var(--color-wet-soft)] text-[var(--color-wet)]',
  },
  {
    id: 'waste-categories',
    title: '4 Waste Categories',
    desc: 'Color-coded streams for Dry, Wet, Sanitary, and Special waste to stop cross-contamination.',
    icon: LayoutGrid,
    accentClass: 'bg-[var(--color-dry-soft)] text-[var(--color-dry)]',
  },
  {
    id: 'ai-recognition',
    title: 'AI Object Recognition',
    desc: 'Fast rule-based lookup and material classification that routes every item to its right bin.',
    icon: ScanLine,
    accentClass: 'bg-[#fdf2e6] text-[#9b5a14]',
  },
  {
    id: '3d-models',
    title: '3D Interactive Models',
    desc: 'Watch realistic 3D waste shapes launch in parabolic arcs inside live animated garden scenes.',
    icon: Box,
    accentClass: 'bg-[#f1effa] text-[#4b3b8c]',
  },
] as const;

interface RuleFlashcard {
  id: GuideCategory;
  label: string;
  binBadge: string;
  streamTag: string;
  image: string;
  imageAlt: string;
  summary: string;
  includesText: string;
  goldenRule: string;
  doRule: string;
  dontRule: string;
  prepSteps: string[];
  acceptedItems: string[];
  mistakeNote: string;
  accentColor: string;
  softBg: string;
  borderColor: string;
  activeBtnClass: string;
}

const GUIDE_ORDER: GuideCategory[] = ['dry', 'wet', 'sanitary', 'special'];

const RULE_CARDS: Record<GuideCategory, RuleFlashcard> = {
  dry: {
    id: 'dry',
    label: 'Dry Waste',
    binBadge: 'Blue Bin · Dry',
    streamTag: 'Recyclable Stream',
    image: DRY_IMG,
    imageAlt:
      'Cleanly rinsed dry recyclable materials including glass jar, aluminum can, PET bottle, cardboard, and newspaper',
    summary:
      'Clean, moisture-free inorganic and fiber materials that can be pulped, remelted, or reprocessed into new manufactured goods without degrading quality.',
    includesText:
      'PET & HDPE plastics · Corrugated cardboard · Aluminum & steel cans · Glass jars · Newspapers · Beverage cartons',
    goldenRule: 'Keep every recyclable empty, clean, and completely dry before binning.',
    doRule: 'Rinse bottles and tins quickly, then flatten cardboard boxes.',
    dontRule: 'Never mix wet food scraps or oil-soaked paper into Dry waste.',
    prepSteps: [
      'Empty remaining liquids or crumbs and give containers a quick rinse.',
      'Shake dry so paper and cardboard bales never grow mold.',
      'Flatten cartons and corrugated boxes to save collection space.',
    ],
    acceptedItems: [
      'PET & HDPE plastic bottles',
      'Corrugated cardboard & clean paper',
      'Aluminum soda cans & steel soup tins',
      'Clear glass jars & newspapers',
    ],
    mistakeNote:
      'Greasy pizza boxes and food-soaked napkins spoil whole paper bales—tear off clean lids and keep soiled parts out.',
    accentColor: '#1e547a',
    softBg: '#e8f1f7',
    borderColor: '#b7d0e2',
    activeBtnClass: 'bg-[var(--color-dry)] text-white border-[var(--color-dry)]',
  },
  wet: {
    id: 'wet',
    label: 'Wet Waste',
    binBadge: 'Green Bin · Wet',
    streamTag: 'Biodegradable Stream',
    image: WET_IMG,
    imageAlt:
      'Fresh organic wet waste including banana peel, coffee grounds, orange rind, apple core, eggshells, and leaf clippings next to compost',
    summary:
      'Moisture-rich organic food scraps and garden trimmings that rapidly break down through aerobic composting or anaerobic digestion into rich soil and biogas.',
    includesText:
      'Fruit & vegetable peels · Coffee grounds & filters · Eggshells · Cooked grains · Tea leaves · Yard clippings',
    goldenRule: 'If it grew from soil and breaks down naturally, place it in the Green bin.',
    doRule: 'Drain excess broth and remove plastic produce stickers first.',
    dontRule: 'Never line or seal wet waste inside non-biodegradable plastic bags.',
    prepSteps: [
      'Peel adhesive fruit labels and rubber bands off vegetable bundles.',
      'Strain extra water from tea leaves, cooked rice, and coffee grounds.',
      'Drop scraps loose or in a certified compostable paper liner.',
    ],
    acceptedItems: [
      'Fruit & vegetable peels and cores',
      'Coffee grounds, paper filters & tea leaves',
      'Crushed eggshells & stale bread',
      'Garden leaf clippings & plant trimmings',
    ],
    mistakeNote:
      'Mixing wet waste into landfills traps moisture without oxygen and releases methane—28× more potent than CO₂.',
    accentColor: '#1b6b4a',
    softBg: '#e6f2ec',
    borderColor: '#b7dbc9',
    activeBtnClass: 'bg-[var(--color-wet)] text-white border-[var(--color-wet)]',
  },
  sanitary: {
    id: 'sanitary',
    label: 'Sanitary Waste',
    binBadge: 'Red Bin · Sanitary',
    streamTag: 'Hygiene Stream',
    image: SANITARY_IMG,
    imageAlt:
      'Neatly wrapped sanitary waste parcel in brown paper with red seal, white hygiene wrap pouch, sealed disposal bag, and clean folded hygiene pad',
    summary:
      'Personal hygiene and absorbent items wrapped securely in newspaper or a marked disposal pouch—kept isolated from recyclable dry and wet food streams.',
    includesText:
      'Wrapped sanitary napkins · Used diapers · Contaminated cotton & gauze · Disposable masks & tissues',
    goldenRule: 'Wrap tightly in newspaper or a pouch and mark before putting in Red.',
    doRule: 'Seal every item discreetly to protect sanitation workers.',
    dontRule: 'Never flush sanitary pads or throw them loose into Wet or Dry bins.',
    prepSteps: [
      'Fold used hygiene items compactly so they stay contained.',
      'Wrap firmly inside newspaper or a biodegradable paper pouch.',
      'Add a small red dot or label and place in the closed Red bin.',
    ],
    acceptedItems: [
      'Wrapped sanitary pads & liners',
      'Used baby or adult diapers',
      'Blood- or fluid-soiled cotton & gauze',
      'Used single-use hygiene tissues',
    ],
    mistakeNote:
      'Loose sanitary waste creates serious health risks for sorting crews and contaminates entire recycling trucks.',
    accentColor: '#8f252a',
    softBg: '#fdf2f2',
    borderColor: '#e3b8ba',
    activeBtnClass: 'bg-[#8f252a] text-white border-[#8f252a]',
  },
  special: {
    id: 'special',
    label: 'Special Waste',
    binBadge: 'Black Bin · Special',
    streamTag: 'Hazardous & E-Waste',
    image: SPECIAL_IMG,
    imageAlt:
      'Household special and hazardous waste items arranged neatly on dark slate: batteries, coiled black USB charging cable, paint tin, medicine blister strip, and compact fluorescent light bulb',
    summary:
      'Batteries, bulbs, tube lights, e-waste, expired medicines, paint tins, and sharps—handled separately from ordinary glass and household waste.',
    includesText:
      'Used batteries · CFL bulbs & tube lights · Phone chargers & e-waste · Expired tablets · Paint tins · Sharps',
    goldenRule: 'Keep hazardous, chemical, sharp, and electronic items strictly isolated.',
    doRule: 'Keep dry, tape battery terminals, and protect fragile bulbs from breaking.',
    dontRule: 'Never crush, burn, or mix bulbs and batteries with ordinary glass.',
    prepSteps: [
      'Tape the metal ends of damaged or lithium batteries before binning.',
      'Wrap broken glass or tube lights inside thick cardboard and label clearly.',
      'Keep expired medicines inside their original strips away from water.',
    ],
    acceptedItems: [
      'Household alkaline & lithium batteries',
      'Tube lights, CFL bulbs & broken glass sharps',
      'Old chargers, cables & small e-waste',
      'Expired tablets, aerosol cans & paint tins',
    ],
    mistakeNote:
      'Crushed batteries can spark fires in collection trucks, and fluorescent bulbs release hazardous mercury vapor.',
    accentColor: '#1d2226',
    softBg: '#eef1f3',
    borderColor: '#c3cbd2',
    activeBtnClass: 'bg-[#1d2226] text-white border-[#1d2226]',
  },
};

function renderGuideIcon(id: GuideCategory, className = 'w-5 h-5') {
  if (id === 'dry') return <Recycle className={className} />;
  if (id === 'wet') return <Leaf className={className} />;
  if (id === 'sanitary') return <AlertTriangle className={className} />;
  return <Shield className={className} />;
}

const PREP_STEPS = [
  {
    num: '01.',
    title: 'Empty & Lightly Rinse',
    desc: 'Empty containers and lightly rinse them when needed. Allow them to dry before placing them in the dry-waste bin.',
  },
  {
    num: '02.',
    title: 'Flatten Cardboard',
    desc: 'Flatten corrugated cardboard boxes to save storage and transportation space and make handling easier.',
  },
  {
    num: '03.',
    title: 'Remove Produce Stickers',
    desc: 'Remove stickers from fruits before disposal. Place stickers in dry waste and fruit scraps in wet waste, following local rules.',
  },
  {
    num: '04.',
    title: 'Keep Waste Streams Separate',
    desc: 'Separate wet, dry, sanitary and special-care waste at the source to support safer handling and appropriate processing.',
  },
];

const OUTCOME_ROWS = [
  {
    material: 'PET Plastic Bottles',
    stream: 'Dry Waste',
    landfill: '450 years',
    landfillDays: 450 * 365,
    recovered: '6 weeks → polyester fiber & bottle flakes',
    recoveryTime: '6 weeks',
    recoveryPath: 'polyester fiber & bottle flakes',
    recoveryDays: 42,
    savings: '1.17 kg CO₂e per kg',
    co2SavedKgPerKg: 1.17,
  },
  {
    material: 'Aluminum Cans',
    stream: 'Dry Waste',
    landfill: '200 years',
    landfillDays: 200 * 365,
    recovered: '60 days → infinitely remelted cans',
    recoveryTime: '60 days',
    recoveryPath: 'infinitely remelted cans',
    recoveryDays: 60,
    savings: '9.5 kg CO₂e per kg',
    co2SavedKgPerKg: 9.5,
  },
  {
    material: 'Corrugated Cardboard',
    stream: 'Dry Waste',
    landfill: '2 months (gas)',
    landfillDays: 60,
    recovered: '4 weeks → kraft linerboard pulp',
    recoveryTime: '4 weeks',
    recoveryPath: 'kraft linerboard pulp',
    recoveryDays: 28,
    savings: '3.0 kg CO₂e per kg',
    co2SavedKgPerKg: 3.0,
  },
  {
    material: 'Kitchen Food Scraps',
    stream: 'Wet Waste',
    landfill: '2–6 months (CH₄)',
    landfillDays: 120,
    recovered: '5 weeks → nutrient compost & biogas',
    recoveryTime: '5 weeks',
    recoveryPath: 'nutrient compost & biogas',
    recoveryDays: 35,
    savings: '0.8 kg CO₂e per kg',
    co2SavedKgPerKg: 0.8,
  },
];

const OUTCOME_BARS = computeImpactBarMetrics(OUTCOME_ROWS);

const NAV_ITEMS = [
  { href: '#education', label: 'Recycling Guide' },
  { href: '#outcomes', label: 'Material Impact' },
  { href: '#ai-tech', label: 'SORTX' },
  { href: '#preparation', label: 'How To Prep' },
] as const;

export function shouldShowBackToTop(
  currentY: number,
  lastY: number,
  maxScroll: number,
  currentlyVisible: boolean
): boolean {
  if (maxScroll <= 0 || currentY < maxScroll * 0.5) return false;
  const delta = currentY - lastY;
  if (delta < -2) return true;
  if (delta > 4) return false;
  return currentlyVisible;
}

export function HomePage({
  onLaunchAiLab,
  skipWelcome = false,
  hasVisitedSortx = false,
}: HomePageProps) {
  const { scrollY, pointer } = useScrollAndPointerParallax();
  const [introStage, setIntroStage] = useState<'waiting' | 'revealing' | 'done'>(() => {
    if (skipWelcome) return 'done';
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'done';
    }
    return 'waiting';
  });
  const handleStartReveal = useCallback(() => setIntroStage('revealing'), []);
  const handleIntroComplete = useCallback(() => setIntroStage('done'), []);
  const [ctaSpotlight, setCtaSpotlight] = useState(false);
  const [activeGuide, setActiveGuide] = useState<GuideCategory>('dry');
  const [flashcardOpen, setFlashcardOpen] = useState(false);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [swipeTransition, setSwipeTransition] = useState(false);
  const [swipePhase, setSwipePhase] = useState<'idle' | 'exiting' | 'entering'>('idle');
  const [swipeEnterFrom, setSwipeEnterFrom] = useState<1 | -1>(1);
  const [walkthroughStep, setWalkthroughStep] = useState<WalkthroughStep>('done');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopNavOpen, setDesktopNavOpen] = useState(false);
  const [mobileHeaderHidden, setMobileHeaderHidden] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const lastScrollYRef = useRef(0);
  const scrollProgressBarRef = useRef<HTMLDivElement | null>(null);
  const closeNavTimerRef = useRef<number | null>(null);
  const swipeDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    currentX: number;
    axis: 'none' | 'x' | 'y';
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const flashcardTimersRef = useRef<number[]>([]);

  const openDesktopNav = () => {
    if (closeNavTimerRef.current !== null) {
      window.clearTimeout(closeNavTimerRef.current);
      closeNavTimerRef.current = null;
    }
    setDesktopNavOpen(true);
  };

  const scheduleCloseDesktopNav = () => {
    if (closeNavTimerRef.current !== null) {
      window.clearTimeout(closeNavTimerRef.current);
    }
    closeNavTimerRef.current = window.setTimeout(() => {
      setDesktopNavOpen(false);
      closeNavTimerRef.current = null;
    }, 180);
  };

  useEffect(() => {
    return () => {
      if (closeNavTimerRef.current !== null) {
        window.clearTimeout(closeNavTimerRef.current);
      }
    };
  }, []);

  // Repeat pop-up + beaming spotlight on "Try SORTX AI" until the user clicks it or has visited SORTX from Home
  useEffect(() => {
    if (hasVisitedSortx || skipWelcome) {
      setCtaSpotlight(false);
      return;
    }
    if (introStage !== 'done') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const startTimer = window.setTimeout(() => {
      setCtaSpotlight(true);
    }, 100);

    return () => {
      window.clearTimeout(startTimer);
    };
  }, [introStage, skipWelcome, hasVisitedSortx]);

  const handleLaunchFromHeader = () => {
    setCtaSpotlight(false);
    onLaunchAiLab();
  };

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const prevY = lastScrollYRef.current;
      lastScrollYRef.current = currentY;
      const delta = currentY - prevY;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (scrollProgressBarRef.current) {
        const ratio = computeScrollProgress(
          currentY,
          document.documentElement.scrollHeight,
          window.innerHeight
        );
        scrollProgressBarRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      setShowBackToTop((prev) =>
        shouldShowBackToTop(currentY, prevY, maxScroll, prev)
      );

      // On mobile / portrait tablet (< lg): hide sticky header when scrolling down, show when scrolling up
      if (currentY <= 48) {
        setMobileHeaderHidden(false);
      } else if (delta > 4 && currentY > 64) {
        setMobileHeaderHidden(true);
        setMobileMenuOpen(false);
      } else if (delta < -2) {
        setMobileHeaderHidden(false);
      }
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  const handleBackToTop = () => {
    setShowBackToTop(false);
    setMobileHeaderHidden(false);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const clearFlashcardTimers = useCallback(() => {
    flashcardTimersRef.current.forEach((id) => window.clearTimeout(id));
    flashcardTimersRef.current = [];
  }, []);

  const scheduleFlashcardTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      flashcardTimersRef.current = flashcardTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    flashcardTimersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearFlashcardTimers();
  }, [clearFlashcardTimers]);

  const closeRulesFlashcard = useCallback(() => {
    clearFlashcardTimers();
    swipeDragRef.current = null;
    suppressNextClickRef.current = false;
    setSwipeOffsetX(0);
    setSwipeTransition(false);
    setSwipePhase('idle');
    setFlashcardOpen(false);
  }, [clearFlashcardTimers]);

  const openRulesFlashcard = (category: GuideCategory) => {
    clearFlashcardTimers();
    swipeDragRef.current = null;
    suppressNextClickRef.current = false;
    setSwipeOffsetX(0);
    setSwipeTransition(false);
    setSwipePhase('idle');
    setActiveGuide(category);
    setFlashcardFlipped(false);
    setFlashcardOpen(true);

    const isMobileOrTablet = typeof window !== 'undefined' && window.innerWidth < 1024;
    if (isMobileOrTablet && !hasCompletedFlashcardWalkthrough()) {
      setWalkthroughStep('tap');
    } else {
      setWalkthroughStep('done');
    }
  };

  const skipWalkthrough = useCallback(() => {
    markFlashcardWalkthroughCompleted();
    setWalkthroughStep('done');
  }, []);

  const stepFlashcard = (delta: -1 | 1) => {
    const idx = GUIDE_ORDER.indexOf(activeGuide);
    const nextIdx = (idx + delta + GUIDE_ORDER.length) % GUIDE_ORDER.length;
    setActiveGuide(GUIDE_ORDER[nextIdx]);
    setFlashcardFlipped(false);
  };

  const triggerSwipeFlashcard = (direction: -1 | 1) => {
    // direction = 1 means swiped left (next bin), -1 means swiped right (previous bin)
    if (swipePhase !== 'idle') return;
    setSwipePhase('exiting');
    setSwipeTransition(true);
    setSwipeOffsetX(direction === 1 ? -340 : 340);

    if (walkthroughStep === 'swipe') {
      markFlashcardWalkthroughCompleted();
      setWalkthroughStep('swipe_done');
      scheduleFlashcardTimer(() => {
        setWalkthroughStep('done');
      }, 850);
    }

    scheduleFlashcardTimer(() => {
      setActiveGuide((prev) => {
        const idx = GUIDE_ORDER.indexOf(prev);
        const nextIdx = (idx + direction + GUIDE_ORDER.length) % GUIDE_ORDER.length;
        return GUIDE_ORDER[nextIdx];
      });
      setFlashcardFlipped(false);
      setSwipeEnterFrom(direction);
      setSwipeTransition(false);
      setSwipeOffsetX(direction === 1 ? 220 : -220);
      setSwipePhase('entering');

      scheduleFlashcardTimer(() => {
        setSwipeTransition(true);
        setSwipeOffsetX(0);
        scheduleFlashcardTimer(() => {
          setSwipeTransition(false);
          setSwipePhase('idle');
        }, 300);
      }, 24);
    }, 190);
  };

  const handleFlashcardTapFlip = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (swipePhase !== 'idle') return;
    setFlashcardFlipped((f) => !f);

    if (walkthroughStep === 'tap') {
      setWalkthroughStep('tap_done');
      scheduleFlashcardTimer(() => {
        setWalkthroughStep('swipe');
      }, 650);
    }
  };

  const handleFlashcardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) return;
    if (swipePhase !== 'idle') return;
    if ((e.target as HTMLElement).closest('button')) return;

    swipeDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      axis: 'none',
      moved: false,
    };
    setSwipeTransition(false);
  };

  const handleFlashcardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    drag.currentX = e.clientX;

    if (drag.axis === 'none') {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        drag.axis = 'x';
        drag.moved = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic pointer events may not support capture
        }
      } else if (Math.abs(dy) > 12) {
        drag.axis = 'y';
      }
    }

    if (drag.axis === 'x') {
      const clamped = Math.max(-220, Math.min(220, dx));
      setSwipeOffsetX(clamped);
    }
  };

  const finishFlashcardDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    swipeDragRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const finalX = Number.isFinite(e.clientX) ? e.clientX : drag.currentX;
    const dx = finalX - drag.startX;
    const dy = (Number.isFinite(e.clientY) ? e.clientY : drag.startY) - drag.startY;
    const isHorizontalFlick =
      (drag.axis === 'x' && drag.moved) ||
      (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.15);

    if (isHorizontalFlick) {
      suppressNextClickRef.current = true;
      scheduleFlashcardTimer(() => {
        suppressNextClickRef.current = false;
      }, 120);

      if (Math.abs(dx) >= 48) {
        triggerSwipeFlashcard(dx < 0 ? 1 : -1);
      } else {
        setSwipeTransition(true);
        setSwipeOffsetX(0);
        scheduleFlashcardTimer(() => setSwipeTransition(false), 240);
      }
    }
  };

  useEffect(() => {
    if (!flashcardOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRulesFlashcard();
      } else if (e.key === 'ArrowRight') {
        stepFlashcard(1);
      } else if (e.key === 'ArrowLeft') {
        stepFlashcard(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const activeRuleCard = RULE_CARDS[activeGuide];
  const activeCardIndex = GUIDE_ORDER.indexOf(activeGuide);

  // Clamped inner-image parallax offsets (bounded inside overflow-hidden frame so cards never overlap)
  const clampedScroll = Math.min(scrollY, 600);
  const imgParallaxY = (clampedScroll / 600) * 26 - 13;
  const imgParallaxX = pointer.x * -10;
  const heroTiltX = pointer.y * -2.0;
  const heroTiltY = pointer.x * 2.4;

  return (
    <>
      {introStage !== 'done' && (
        <WelcomeIntro
          onStartReveal={handleStartReveal}
          onComplete={handleIntroComplete}
        />
      )}
      {introStage !== 'waiting' && <AutumnLeavesOverlay />}
      {introStage !== 'waiting' && (
        <div
          aria-hidden="true"
          className="fixed top-0 inset-x-0 z-50 h-[2.5px] bg-[var(--color-wet)]/10 pointer-events-none"
        >
          <div
            ref={scrollProgressBarRef}
            data-testid="scroll-progress-hairline"
            className="scroll-progress-hairline h-full w-full"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      )}
      <div
        data-testid="home-page-shell"
        data-intro-state={introStage}
        className={
          introStage === 'waiting'
            ? 'min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] overflow-x-clip opacity-0 translate-y-4 scale-[0.985]'
            : introStage === 'revealing'
              ? 'min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] overflow-x-clip opacity-100 translate-y-0 scale-100 transition-[opacity,transform,translate,scale] duration-[1500ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,translate,scale]'
              : 'min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] overflow-x-clip'
        }
      >
      {/* ── Top Bar: auto-hides on mobile scroll down; 3-lines button reveals nav links one by one on desktop hover ── */}
      <header
        data-testid="home-header"
        data-mobile-hidden={mobileHeaderHidden ? 'true' : 'false'}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
        className={`sticky top-0 z-40 bg-[var(--color-canvas)]/95 backdrop-blur-md border-b border-[var(--color-line)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:translate-y-0 lg:pointer-events-auto ${
          mobileHeaderHidden
            ? '-translate-y-full pointer-events-none'
            : 'translate-y-0 pointer-events-auto'
        }`}
      >
        <div className="max-w-[1240px] mx-auto px-3 min-[380px]:px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-2 sm:gap-3 lg:gap-6">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0"
          >
            <SortxLogo size={26} />
            <span>Data Dynamos</span>
          </a>

          <div
            className="flex items-center gap-2 sm:gap-3 shrink-0"
            onMouseLeave={scheduleCloseDesktopNav}
          >
            {/* Desktop staggered hover navigation bar (reveals leftward one by one on 3-lines hover) */}
            <nav
              aria-label="Primary navigation"
              data-testid="desktop-hover-nav"
              data-open={desktopNavOpen ? 'true' : 'false'}
              onMouseEnter={openDesktopNav}
              className="hidden lg:flex items-center gap-6 pr-2"
            >
              {NAV_ITEMS.map((item, idx) => {
                // Reveal closest-to-button item first (reverse index order), or smoothly left-to-right?
                // Revealing sequentially left-to-right (0ms, 65ms, 130ms, 195ms) reads cleanly as one-by-one!
                const openDelayMs = idx * 65;
                const closeDelayMs = (NAV_ITEMS.length - 1 - idx) * 30;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    tabIndex={desktopNavOpen ? 0 : -1}
                    aria-hidden={!desktopNavOpen}
                    style={{
                      transitionDelay: `${desktopNavOpen ? openDelayMs : closeDelayMs}ms`,
                    }}
                    className={`text-sm font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 ${
                      desktopNavOpen
                        ? 'opacity-100 translate-x-0 pointer-events-auto'
                        : 'opacity-0 translate-x-3 pointer-events-none'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <button
              type="button"
              data-testid="try-sortx-btn"
              data-spotlight={ctaSpotlight ? 'active' : 'idle'}
              onClick={handleLaunchFromHeader}
              className={`group relative px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium bg-[var(--color-ink)] text-white rounded-lg hover:bg-[var(--color-wet)] transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                ctaSpotlight ? 'sortx-cta-popup' : ''
              }`}
            >
              {/* Outer beaming emerald halo rings (first-open spotlight) */}
              {ctaSpotlight && (
                <>
                  <span
                    aria-hidden="true"
                    data-testid="try-sortx-beam-ring"
                    className="sortx-cta-beam-ring-1 pointer-events-none absolute -inset-[2px] rounded-[10px] border-2 border-[#34d399] shadow-[0_0_18px_rgba(52,211,153,0.65)]"
                  />
                  <span
                    aria-hidden="true"
                    className="sortx-cta-beam-ring-2 pointer-events-none absolute -inset-[2px] rounded-[10px] border-2 border-[#6ee7b7] shadow-[0_0_16px_rgba(110,231,183,0.55)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-lg overflow-hidden"
                  >
                    <span
                      data-testid="try-sortx-beam-sweep"
                      className="sortx-cta-beam-sweep absolute inset-y-0 left-0 w-1/2"
                    />
                  </span>
                </>
              )}

              <span className="relative z-10">Try SORTX AI</span>

              {/* Dual-arrow clip box: primary arrow launches up-right on hover while replacement slides in from bottom-left */}
              <span
                aria-hidden="true"
                className="relative z-10 inline-flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4 overflow-hidden shrink-0"
              >
                <ArrowUpRight
                  data-testid="try-sortx-arrow-primary"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-[translate,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[135%] group-hover:-translate-y-[135%] group-hover:opacity-0 group-focus-visible:translate-x-[135%] group-focus-visible:-translate-y-[135%] group-focus-visible:opacity-0"
                />
                <ArrowUpRight
                  data-testid="try-sortx-arrow-replacement"
                  className="absolute inset-0 w-3.5 h-3.5 sm:w-4 sm:h-4 -translate-x-[135%] translate-y-[135%] opacity-0 transition-[translate,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
                />
              </span>
            </button>

            {/* Three-lines menu trigger: hovers on desktop to reveal nav links one by one; taps on mobile/tablet to toggle drawer */}
            <button
              type="button"
              data-testid="menu-trigger-btn"
              aria-label={mobileMenuOpen || desktopNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen || desktopNavOpen}
              onMouseEnter={openDesktopNav}
              onClick={() => {
                if (window.innerWidth >= 1024) {
                  setDesktopNavOpen((open) => !open);
                } else {
                  setMobileMenuOpen((open) => !open);
                }
              }}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                desktopNavOpen || mobileMenuOpen
                  ? 'border-[var(--color-ink)]/30 bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile / Tablet Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-[var(--color-line)] bg-[var(--color-canvas)] px-4 sm:px-6 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] rounded-lg transition-colors whitespace-nowrap sm:text-center"
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main id="top">
        {/* ── 01. Hero with Bounded 3D Perspective Parallax (zero overlap on scroll) ── */}
        <section className="relative max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10 pt-8 pb-14 sm:pt-10 sm:pb-16 md:pt-14 md:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[var(--color-wet)] mb-3 sm:mb-4">
                Circular Recovery · Optical Segregation
              </p>
              <h1 className="text-[clamp(2.1rem,4.4vw,3.9rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[var(--color-ink)] mb-4 sm:mb-6">
                Sort once. Recover everything.
              </h1>
              <p className="text-sm sm:text-base md:text-lg leading-relaxed text-[var(--color-ink-muted)] max-w-[46ch] mb-6 sm:mb-8">
                A single wrong item contaminates an entire recycling batch. Data Dynamos pairs practical household recycling education with optical AI sorting to keep dry materials pure and organic waste turning into living soil.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={onLaunchAiLab}
                  className="px-6 py-3.5 text-sm font-semibold bg-[var(--color-wet)] text-white rounded-lg hover:bg-[#15573c] transition-colors inline-flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open 3D AI Sorting Lab</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#education"
                  data-testid="hero-rules-link"
                  className="px-4 py-3 text-sm font-medium text-center sm:text-left text-[var(--color-ink)] border-b border-[var(--color-ink)]/30 hover:border-[var(--color-ink)] transition-colors whitespace-nowrap shrink-0 self-center sm:self-auto"
                >
                  Rules
                </a>
              </div>
            </div>

            {/* Bounded 3D Parallax Architectural Showcase — strictly clipped so it never overlaps dashboard cards */}
            <div className="lg:col-span-7 perspective-stage flex items-stretch">
              <div
                className="relative w-full h-[260px] sm:h-[360px] md:h-[420px] lg:h-full lg:min-h-[440px] rounded-xl overflow-hidden border border-[var(--color-line)] bg-[var(--color-surface-muted)] transition-transform duration-200 ease-out will-change-transform"
                style={{
                  transform: `rotateX(${heroTiltX.toFixed(2)}deg) rotateY(${heroTiltY.toFixed(2)}deg)`,
                }}
              >
                <img
                  src={HERO_IMG}
                  alt="Sunlit Data Dynamos circular-economy recycling pavilion surrounded by trees"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 ease-out will-change-transform"
                  style={{
                    transform: `scale(1.1) translate3d(${imgParallaxX.toFixed(1)}px, ${imgParallaxY.toFixed(1)}px, 0)`,
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#0d1914]/70 via-[#0d1914]/10 to-[#0d1914]/52 pointer-events-none" />
                <div
                  aria-hidden="true"
                  className="editorial-photo-vignette absolute inset-0 rounded-xl pointer-events-none"
                />
                <div className="absolute top-4 left-4 right-4 sm:top-6 sm:left-6 sm:right-6 text-white">
                  <p className="text-xs text-white/85 mb-0.5">Data Dynamos Recovery Pavilion</p>
                  <p className="font-display text-base sm:text-lg font-semibold leading-snug">
                    Zero-landfill sorting architecture
                  </p>
                </div>

                {/* Grounded bottom-left callout safely inside frame bounds */}
                <div className="absolute left-3 right-3 sm:right-auto sm:left-5 bottom-3 sm:bottom-5 inline-flex items-center gap-3 bg-[var(--color-surface)]/95 backdrop-blur-sm border border-[var(--color-line)] rounded-lg px-3.5 py-2.5 sm:px-4 sm:py-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--color-dry-soft)] flex items-center justify-center text-[var(--color-dry)] shrink-0">
                    <Recycle className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs text-[var(--color-ink-muted)] leading-tight">
                      4-Stream Separation
                    </p>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-[var(--color-ink)] tabular-nums truncate">
                      20 Practice Items Ready
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive 4-Card Platform Dashboard cleanly separated below hero split */}
          <div
            data-testid="home-dashboard"
            className="relative z-10 mt-10 sm:mt-14 pt-8 border-t border-[var(--color-line)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch"
          >
            {DASHBOARD_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <RevealOnScroll key={card.id} delayMs={idx * 60} className="h-full">
                  <div
                    data-testid={`dashboard-card-${card.id}`}
                    className="h-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 sm:p-6 hover:border-[var(--color-wet)]/45 transition-colors"
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3.5 ${card.accentClass}`}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <h2 className="font-display text-base font-bold text-[var(--color-ink)] leading-snug">
                      {card.title}
                    </h2>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--color-ink-muted)] mt-1.5">
                      {card.desc}
                    </p>
                  </div>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* ── 02. Recycling Education: 4 Waste Streams & Rules Flashcards ── */}
        <section id="education" className="bg-[var(--color-surface)] border-y border-[var(--color-line)] py-14 sm:py-20 md:py-24">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10">
            <RevealOnScroll className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
              <div className="max-w-2xl">
                <p className="text-xs font-medium tracking-wide text-[var(--color-wet)] mb-3">
                  01. Recycling Fundamentals
                </p>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
                  Four distinct streams keep materials safe and circular.
                </h2>
                <p className="text-sm text-[var(--color-ink-muted)] mt-3">
                  Select any category button or card below to open its interactive Rules flashcard.
                </p>
              </div>

              {/* 2×2 Interactive Stream Buttons: Sanitary & Special directly beneath Dry & Wet */}
              <div
                className="grid grid-cols-2 gap-2 sm:gap-2.5 p-1.5 bg-[var(--color-surface-muted)] rounded-xl border border-[var(--color-line)] self-start w-full sm:w-auto sm:min-w-[330px]"
                role="tablist"
                aria-label="Waste stream rules flashcards"
              >
                {GUIDE_ORDER.map((id) => {
                  const card = RULE_CARDS[id];
                  const selected = activeGuide === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`rule-btn-${id}`}
                      onClick={() => openRulesFlashcard(id)}
                      className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        selected
                          ? card.activeBtnClass
                          : 'bg-[var(--color-surface)] text-[var(--color-ink-muted)] border-[var(--color-line)] hover:text-[var(--color-ink)] hover:border-[var(--color-ink)]/30'
                      }`}
                    >
                      {renderGuideIcon(id, 'w-4 h-4 shrink-0')}
                      <span>{card.label}</span>
                    </button>
                  );
                })}
              </div>
            </RevealOnScroll>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10">
              {GUIDE_ORDER.map((id, idx) => {
                const card = RULE_CARDS[id];
                const isActive = activeGuide === id;
                return (
                  <RevealOnScroll key={id} delayMs={idx * 70} className="h-full">
                    <TiltSurface maxTilt={5}>
                      <article
                        data-testid={`rule-card-${id}`}
                        onClick={() => openRulesFlashcard(id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openRulesFlashcard(id);
                          }
                        }}
                        className="h-full rounded-xl overflow-hidden border transition-colors cursor-pointer bg-[var(--color-canvas)] hover:bg-[var(--color-surface)]"
                        style={{
                          borderColor: isActive ? card.accentColor : 'var(--color-line)',
                          boxShadow: isActive ? `0 0 0 1px ${card.accentColor}2e` : undefined,
                        }}
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-[var(--color-surface-muted)] border-b border-[var(--color-line)]">
                          <img
                            src={card.image}
                            alt={card.imageAlt}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                          />
                          <div
                            aria-hidden="true"
                            className="editorial-photo-vignette absolute inset-0 pointer-events-none"
                          />
                        </div>
                        <div className="p-5 sm:p-7">
                          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-3">
                            <h3 className="text-xl sm:text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
                              <span style={{ color: card.accentColor }}>
                                {renderGuideIcon(id, 'w-5 h-5')}
                              </span>
                              <span>{card.label}</span>
                            </h3>
                            <span
                              className="text-xs font-medium whitespace-nowrap"
                              style={{ color: card.accentColor }}
                            >
                              {card.streamTag}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] mb-5">
                            {card.summary}
                          </p>
                          <div className="border-t border-[var(--color-line)] pt-4 flex flex-col gap-3">
                            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
                              <strong className="text-[var(--color-ink)]">Includes:</strong>{' '}
                              {card.includesText}
                            </p>
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-semibold"
                              style={{ color: card.accentColor }}
                            >
                              <span>View rules flashcard</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </article>
                    </TiltSurface>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 03. Material Outcomes Comparative Table ── */}
        <section id="outcomes" className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10 py-14 sm:py-20 md:py-24">
          <RevealOnScroll className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8 sm:mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-wide text-[var(--color-wet)] mb-3">
                02. Why Accuracy Matters
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[var(--color-ink)] mb-4">
                Landfill timelines versus closed-loop recovery.
              </h2>
              <p className="text-sm sm:text-base text-[var(--color-ink-muted)] leading-relaxed">
                When wet food mixes with dry paper, anaerobic decay creates methane—a greenhouse gas 28 times stronger than carbon dioxide—and ruins clean fibers for recycling mills.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--color-ink-muted)] shrink-0">
              <span className="inline-flex items-center gap-2">
                <span className="inline-block w-5 h-1.5 rounded-full bg-[#b25f32]" aria-hidden="true" />
                <span>Landfill persistence</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="inline-block w-5 h-1.5 rounded-full bg-[var(--color-wet)]" aria-hidden="true" />
                <span>Closed-loop recovery &amp; CO₂e avoided</span>
              </span>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={70}>
            <div
              data-testid="material-impact-card"
              className="border border-[var(--color-line)] rounded-xl bg-[var(--color-surface)] overflow-hidden"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="border-b border-[var(--color-line)] text-xs font-medium text-[var(--color-ink-muted)] bg-[var(--color-canvas)]">
                      <th className="py-3.5 px-6">Material Type</th>
                      <th className="py-3.5 px-6">Target Bin</th>
                      <th className="py-3.5 px-6">Landfill Timeline (Approx.)</th>
                      <th className="py-3.5 px-6">Recovered Pathway</th>
                      <th className="py-3.5 px-6 text-right">Carbon Avoided (Approx.)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-line)] text-sm">
                    {OUTCOME_ROWS.map((row, idx) => {
                      const bar = OUTCOME_BARS[idx];
                      const isDry = row.stream === 'Dry Waste';
                      return (
                        <tr
                          key={row.material}
                          data-testid={`impact-row-${idx}`}
                          className="hover:bg-[var(--color-canvas)]/65 transition-colors align-top"
                        >
                          <td className="py-4 px-6 font-medium text-[var(--color-ink)]">
                            {row.material}
                          </td>
                          <td className="py-4 px-6">
                            <span
                              className={`text-xs font-semibold whitespace-nowrap ${
                                isDry ? 'text-[var(--color-dry)]' : 'text-[var(--color-wet)]'
                              }`}
                            >
                              {row.stream}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="font-mono text-xs font-medium text-[var(--color-ink)] tabular-nums">
                              {row.landfill}
                            </div>
                            <div
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-full max-w-[164px] rounded-full bg-[var(--color-surface-muted)] overflow-hidden"
                            >
                              <div
                                className="h-full rounded-full bg-[#b25f32]"
                                style={{ width: `${bar.landfillBarPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <div className="text-sm text-[var(--color-ink-muted)]">
                              <span className="font-mono text-xs font-semibold text-[var(--color-ink)] tabular-nums">
                                {row.recoveryTime}
                              </span>
                              <span className="mx-1.5 text-[var(--color-ink-muted)]/70">→</span>
                              <span>{row.recoveryPath}</span>
                            </div>
                            <div
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-full max-w-[164px] rounded-full bg-[var(--color-surface-muted)] overflow-hidden"
                            >
                              <div
                                className="h-full rounded-full bg-[var(--color-wet)]"
                                style={{ width: `${bar.recoveryBarPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="font-mono text-xs font-semibold text-[var(--color-ink)] tabular-nums whitespace-nowrap">
                              {row.savings}
                            </div>
                            <div
                              aria-hidden="true"
                              className="mt-2 ml-auto h-1.5 w-full max-w-[136px] rounded-full bg-[var(--color-surface-muted)] overflow-hidden"
                            >
                              <div
                                className="h-full ml-auto rounded-full bg-[var(--color-wet)]"
                                style={{ width: `${bar.co2BarPct}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--color-line)] bg-[var(--color-canvas)]/70 text-[11px] leading-relaxed text-[var(--color-ink-muted)]">
                <strong className="text-[var(--color-ink)]">Source:</strong> U.S. EPA (Environmental Protection Agency — Waste Reduction Model / Sustainable Materials Management). Values shown are approximate benchmarks and may vary depending on material composition, contamination levels, moisture content, regional recycling infrastructure, and local disposal conditions.
              </div>
            </div>
          </RevealOnScroll>
        </section>

        {/* ── 04. SORTX Technology Showcase ── */}
        <section id="ai-tech" className="bg-[#101a16] text-[#edf2ee] py-14 sm:py-20 md:py-28 overflow-hidden">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <RevealOnScroll className="lg:col-span-5">
                <p className="text-xs font-medium tracking-wide text-[#52c790] mb-3 sm:mb-4">
                  03. Meet SORTX
                </p>
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight leading-[1.12] mb-5">
                  Meet SortX and Its Future Plans
                </h2>
                <p className="text-[15px] leading-relaxed text-[#a8bab0] mb-8">
                  In the near future, SORTX plans to combine high-speed RGB imaging with near-infrared spectral analysis to classify resins, fibers, metals, glass, and organic moisture content—before directing each item cleanly into dry recovery, wet composting, sanitary, or special care.
                </p>

                <div className="border-t border-[#263830] pt-6">
                  <p className="text-xs font-semibold tracking-wide text-[#52c790] mb-5">
                    In the near future
                  </p>
                  <div className="space-y-5">
                    <div className="flex items-start gap-4">
                      <ScanLine className="w-5 h-5 text-[#56a8e2] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="text-base font-semibold text-white">Multi-Spectral Material Fingerprinting</h3>
                        <p className="text-sm text-[#98aba0] mt-1 leading-relaxed">
                          Distinguishes PET, HDPE, LDPE, and paper fibers even when labels are scuffed or crushed.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <Droplets className="w-5 h-5 text-[#52c790] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="text-base font-semibold text-white">Moisture &amp; Organic Detection</h3>
                        <p className="text-sm text-[#98aba0] mt-1 leading-relaxed">
                          Flags greasy food-soiled containers and wet biomass so dry recycling bales stay dry and valuable.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <Layers className="w-5 h-5 text-[#d4a35a] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="text-base font-semibold text-white">Continuous Impact Accounting</h3>
                        <p className="text-sm text-[#98aba0] mt-1 leading-relaxed">
                          Tracks per-item weight, CO₂ emissions avoided, water preserved, and finished compost yield in real time.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-9">
                  <button
                    type="button"
                    onClick={onLaunchAiLab}
                    className="px-6 py-3.5 text-sm font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4cc28c] transition-colors inline-flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
                  >
                    <span>Launch Interactive AI Sorter</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </RevealOnScroll>

              <RevealOnScroll delayMs={80} className="lg:col-span-7 perspective-stage">
                <TiltSurface maxTilt={5}>
                  <div className="relative rounded-xl overflow-hidden border border-[#2a3f35] bg-[#0b1310]">
                    <div className="aspect-[16/9] w-full overflow-hidden">
                      <img
                        src={SCANNER_IMG}
                        alt="SORTX optical sorting gantry suspended above four parallel conveyor lanes sorting dry, wet, sanitary, and special waste streams"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d1612]/88 via-[#0d1612]/20 to-transparent pointer-events-none" />
                    <div
                      aria-hidden="true"
                      className="editorial-photo-vignette-dark absolute inset-0 rounded-xl pointer-events-none"
                    />
                    <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4">
                      <div>
                        <p className="text-[11px] sm:text-xs text-[#a8bab0] mb-1">
                          Live Optical Inspection Gantry
                        </p>
                        <p className="font-display text-base sm:text-lg font-semibold text-white leading-snug">
                          Four-lane dry, wet, sanitary &amp; special routing
                        </p>
                      </div>
                      <span className="font-mono text-[11px] sm:text-xs text-[#56a8e2] tabular-nums whitespace-nowrap">
                        RGB + NIR Spectral Array
                      </span>
                    </div>
                  </div>
                </TiltSurface>
              </RevealOnScroll>
            </div>
          </div>
        </section>

        {/* ── 05. Preparation Guide & Final Transition CTA ── */}
        <section id="preparation" className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10 pt-14 pb-10 sm:pt-20 sm:pb-14 md:pt-24 md:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <RevealOnScroll className="lg:col-span-5">
              <p className="text-xs font-medium tracking-wide text-[var(--color-wet)] mb-3">
                04. Daily Sorting Habits
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[var(--color-ink)] mb-4">
                Four steps before anything hits the bin.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] mb-6 sm:mb-8">
                Simple household habits can improve waste segregation and make recycling and composting more effective.
              </p>
              <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-[var(--color-line)] bg-[var(--color-surface-muted)]">
                <img
                  src={HABITS_IMG}
                  alt="Modern home kitchen corner featuring neatly aligned blue, green, red, and black four-stream recycling bins under a warm oak counter with rinsed glass jar, flattened cardboard, and fruit scraps"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="editorial-photo-vignette absolute inset-0 rounded-xl pointer-events-none"
                />
              </div>
            </RevealOnScroll>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {PREP_STEPS.map((step, idx) => (
                <RevealOnScroll key={step.num} delayMs={idx * 60} className="h-full">
                  <div className="h-full p-5 sm:p-6 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] hover:border-[var(--color-wet)]/40 transition-colors">
                    <p className="font-mono text-xs font-medium text-[var(--color-wet)] mb-2 tabular-nums">
                      {step.num}
                    </p>
                    <h3 className="text-lg font-bold text-[var(--color-ink)] mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
                      {step.desc}
                    </p>
                  </div>
                </RevealOnScroll>
              ))}

              {/* Practice Banner spanning 2 cols */}
              <RevealOnScroll delayMs={180} className="sm:col-span-2">
                <div className="p-6 sm:p-7 rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-wet)] mb-2">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Interactive 3D Practice Site</span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-[var(--color-ink)]">
                      Test SORTX on 20 real waste items.
                    </h3>
                    <p className="text-sm text-[var(--color-ink-muted)] mt-1">
                      Watch each item get scanned, thrown into animated 3D Dry, Wet, Sanitary, or Special bins, and tallied with full environmental metrics.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLaunchAiLab}
                    className="w-full sm:w-auto justify-center px-6 py-3.5 text-sm font-semibold bg-[var(--color-ink)] text-white rounded-lg hover:bg-[var(--color-wet)] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Enter AI Sorting Lab</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </RevealOnScroll>
            </div>
          </div>
        </section>

        {/* ── Smooth Editorial-to-Park Horizon Transition & Closing CTA Band ── */}
        <section
          aria-label="Put sorting into practice"
          data-testid="editorial-park-transition"
          className="editorial-park-horizon pt-6 sm:pt-10 pb-6 sm:pb-8"
        >
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10">
            <RevealOnScroll>
              <div
                data-testid="editorial-park-cta"
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]/92 backdrop-blur-sm px-6 py-6 sm:px-8 sm:py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
              >
                <div className="max-w-xl">
                  <p className="text-xs font-medium tracking-wide text-[var(--color-wet)] mb-1.5">
                    Put it into practice
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-ink)]">
                    Every correctly sorted item keeps parks cleaner and streams pure.
                  </h2>
                </div>
                <button
                  type="button"
                  data-testid="closing-launch-sortx-btn"
                  onClick={onLaunchAiLab}
                  className="group w-full sm:w-auto justify-center px-6 py-3.5 text-sm font-semibold bg-[var(--color-wet)] text-white rounded-lg hover:bg-[#15573c] transition-colors inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Launch SORTX AI</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-out group-hover:translate-x-1" />
                </button>
              </div>
            </RevealOnScroll>
          </div>
        </section>
      </main>

      {/* ── End-of-Page Interactive Autumn Park & Leaf-Sweeping Robot ── */}
      <AutumnParkRobotScene />

      {/* ── Quiet Editorial Footer ── */}
      <footer className="border-t border-[var(--color-line)] bg-[var(--color-surface)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 text-sm text-[var(--color-ink-muted)]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-6">
            <span className="font-display font-bold text-[var(--color-ink)]">Data Dynamos</span>
            <span>Circular Recovery &amp; Optical Segregation</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <a href="#education" className="hover:text-[var(--color-ink)] transition-colors">
              Recycling Guide
            </a>
            <a href="#ai-tech" className="hover:text-[var(--color-ink)] transition-colors">
              SORTX
            </a>
            <button
              type="button"
              onClick={onLaunchAiLab}
              className="hover:text-[var(--color-ink)] font-medium text-[var(--color-wet)] transition-colors cursor-pointer"
            >
              AI Sorting Lab
            </button>
          </div>
        </div>
      </footer>

      {/* ── Interactive Back-to-Top Button (appears >= 50% down while scrolling up) ── */}
      {(() => {
        const visible = showBackToTop && !flashcardOpen;
        return (
          <button
            type="button"
            data-testid="back-to-top-btn"
            aria-label="Back to top"
            aria-hidden={!visible}
            tabIndex={visible ? 0 : -1}
            onClick={handleBackToTop}
            className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[max(1.75rem,env(safe-area-inset-bottom))] sm:right-[max(1.75rem,env(safe-area-inset-right))] z-40 inline-flex items-center justify-center gap-1.5 h-11 min-w-[44px] px-3.5 sm:px-4 rounded-full bg-[var(--color-ink)] text-white text-xs sm:text-sm font-semibold border border-white/15 shadow-[0_14px_32px_-8px_rgba(18,32,25,0.44)] hover:bg-[var(--color-wet)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-wet)] focus-visible:ring-offset-2 transition-all duration-200 cursor-pointer ${
              visible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-3 pointer-events-none'
            }`}
          >
            <ArrowUp className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Top</span>
          </button>
        );
      })()}

      {/* ── Interactive Rules Flashcard Modal ── */}
      {flashcardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0d1612]/65 backdrop-blur-sm overflow-y-auto"
          onClick={closeRulesFlashcard}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rules-flashcard-title"
            data-testid="rules-flashcard"
            data-active-guide={activeGuide}
            data-flipped={flashcardFlipped ? 'true' : 'false'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg my-auto"
          >
            {/* Flashcard top controls */}
            <div className="flex items-center justify-between mb-3 px-1 text-white">
              <p className="text-xs font-medium tracking-wide text-white/85 tabular-nums">
                Rules Flashcard · {activeCardIndex + 1} of {GUIDE_ORDER.length}
              </p>
              <button
                type="button"
                aria-label="Close rules flashcard"
                onClick={closeRulesFlashcard}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3D Flip + Mobile/Tablet Swipe Container */}
            <div
              data-testid="flashcard-swipe-surface"
              onPointerDown={handleFlashcardPointerDown}
              onPointerMove={handleFlashcardPointerMove}
              onPointerUp={finishFlashcardDrag}
              onPointerCancel={finishFlashcardDrag}
              className="relative perspective-stage touch-pan-y select-none"
            >
              {/* Directional swipe preview hints on mobile/tablet while dragging */}
              {swipePhase === 'idle' && Math.abs(swipeOffsetX) > 22 && (
                <div
                  aria-hidden="true"
                  className={`lg:hidden pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 px-3 py-1.5 rounded-full bg-[#0a1611]/90 border border-white/25 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 ${
                    swipeOffsetX < 0 ? 'right-3' : 'left-3'
                  }`}
                >
                  {swipeOffsetX < 0 ? (
                    <>
                      <span>
                        {RULE_CARDS[GUIDE_ORDER[(activeCardIndex + 1) % GUIDE_ORDER.length]].label}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-emerald-300" />
                    </>
                  ) : (
                    <>
                      <ChevronLeft className="w-3.5 h-3.5 text-emerald-300" />
                      <span>
                        {
                          RULE_CARDS[
                            GUIDE_ORDER[
                              (activeCardIndex - 1 + GUIDE_ORDER.length) % GUIDE_ORDER.length
                            ]
                          ].label
                        }
                      </span>
                    </>
                  )}
                </div>
              )}

              {/* Smooth horizontal swipe translation shell */}
              <div
                style={{
                  transform: `translate3d(${swipeOffsetX}px, 0, 0) rotate(${(swipeOffsetX * 0.035).toFixed(2)}deg)`,
                  opacity:
                    swipePhase === 'exiting'
                      ? 0
                      : swipePhase === 'entering' && Math.abs(swipeOffsetX) > 10
                        ? 0.2
                        : Math.max(0.55, 1 - Math.abs(swipeOffsetX) / 420),
                  transition: swipeTransition
                    ? swipePhase === 'exiting'
                      ? 'transform 190ms cubic-bezier(0.4, 0, 0.2, 1), opacity 175ms ease-out'
                      : 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease-out'
                    : 'none',
                }}
                data-swipe-enter={swipeEnterFrom}
                className="relative will-change-transform"
              >
                <div
                  data-testid="flashcard-flip-card"
                  onClick={handleFlashcardTapFlip}
                  className="relative w-full h-[500px] sm:h-[440px] preserve-3d transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                  style={{
                    transform: flashcardFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {/* FRONT FACE: Golden Rule, Do & Don't */}
                  <div
                    className="absolute inset-0 backface-hidden rounded-2xl bg-[var(--color-surface)] border-2 shadow-[0_28px_64px_-16px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col justify-between"
                    style={{
                      borderColor: activeRuleCard.borderColor,
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div>
                      <div
                        className="px-6 py-4 flex items-center justify-between text-white"
                        style={{ backgroundColor: activeRuleCard.accentColor }}
                      >
                        <div className="flex items-center gap-2.5">
                          {renderGuideIcon(activeRuleCard.id, 'w-5 h-5')}
                          <span
                            id="rules-flashcard-title"
                            className="font-display text-lg font-bold tracking-tight"
                          >
                            {activeRuleCard.label}
                          </span>
                        </div>
                        <span className="text-xs font-mono bg-white/18 px-2.5 py-1 rounded-md">
                          {activeRuleCard.binBadge}
                        </span>
                      </div>

                      <div className="p-6 space-y-5">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] mb-1.5">
                            Golden Rule
                          </p>
                          <p className="font-display text-xl sm:text-2xl font-bold leading-snug text-[var(--color-ink)]">
                            {activeRuleCard.goldenRule}
                          </p>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div className="rounded-xl p-3.5 bg-[#ecf6f0] border border-[#cde6d7]">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1b6b4a] flex items-center gap-1.5 mb-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>Do</span>
                            </p>
                            <p className="text-xs leading-relaxed text-[#1d3428]">
                              {activeRuleCard.doRule}
                            </p>
                          </div>
                          <div className="rounded-xl p-3.5 bg-[#fdf2f2] border border-[#edd0d2]">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8f252a] flex items-center gap-1.5 mb-1">
                              <X className="w-3.5 h-3.5" />
                              <span>Avoid</span>
                            </p>
                            <p className="text-xs leading-relaxed text-[#3f1f21]">
                              {activeRuleCard.dontRule}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-6 py-3.5 border-t border-[var(--color-line)] bg-[var(--color-canvas)] flex items-center justify-between text-xs">
                      <span className="text-[var(--color-ink-muted)] lg:hidden">
                        Tap to flip · Swipe to switch bin
                      </span>
                      <span className="hidden lg:inline text-[var(--color-ink-muted)]">
                        Tap card to flip for prep steps
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: activeRuleCard.accentColor }}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Flip</span>
                      </span>
                    </div>
                  </div>

                  {/* BACK FACE: Prep Steps, Accepted Items & Common Mistake */}
                  <div
                    className="absolute inset-0 backface-hidden rounded-2xl bg-[var(--color-surface)] border-2 shadow-[0_28px_64px_-16px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col justify-between"
                    style={{
                      transform: 'rotateY(180deg)',
                      borderColor: activeRuleCard.borderColor,
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div>
                      <div
                        className="px-6 py-4 flex items-center justify-between text-white"
                        style={{ backgroundColor: activeRuleCard.accentColor }}
                      >
                        <span className="font-display text-base font-bold">
                          {activeRuleCard.label} · Prep &amp; Examples
                        </span>
                        <span className="text-xs font-mono bg-white/18 px-2.5 py-1 rounded-md">
                          Back
                        </span>
                      </div>

                      <div className="p-5 sm:p-6 space-y-3.5">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] mb-2">
                            How to Prepare
                          </p>
                          <ul className="space-y-1.5 text-xs text-[var(--color-ink)] leading-relaxed">
                            {activeRuleCard.prepSteps.map((step) => (
                              <li key={step} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 mt-0.5 shrink-0"
                                  style={{ color: activeRuleCard.accentColor }}
                                />
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] mb-1.5">
                            Accepted Items
                          </p>
                          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
                            {activeRuleCard.acceptedItems.join(' · ')}
                          </p>
                        </div>

                        <div
                          className="rounded-xl p-3 text-xs leading-relaxed border"
                          style={{
                            backgroundColor: activeRuleCard.softBg,
                            borderColor: activeRuleCard.borderColor,
                            color: 'var(--color-ink)',
                          }}
                        >
                          <strong>Watch out:</strong> {activeRuleCard.mistakeNote}
                        </div>
                      </div>
                    </div>

                    <div className="px-6 py-3.5 border-t border-[var(--color-line)] bg-[var(--color-canvas)] flex items-center justify-between text-xs">
                      <span className="text-[var(--color-ink-muted)] lg:hidden">
                        Tap to flip · Swipe to switch bin
                      </span>
                      <span className="hidden lg:inline text-[var(--color-ink-muted)]">
                        Tap card to flip back
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: activeRuleCard.accentColor }}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Front</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* First-Visit Interactive Gesture Walkthrough (Mobile & Tablet only) */}
                <FlashcardGestureWalkthrough
                  step={walkthroughStep}
                  onSkip={skipWalkthrough}
                />
              </div>
            </div>

            {/* Bottom Flashcard Controls: Desktop shows Prev/Next/Flip buttons; Mobile & Tablet replace them with swipe/tap + dot indicator */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div
                data-testid="flashcard-desktop-nav"
                className="hidden lg:flex items-center gap-2"
              >
                <button
                  type="button"
                  data-testid="flashcard-prev-btn"
                  onClick={() => stepFlashcard(-1)}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/12 text-white hover:bg-white/22 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  data-testid="flashcard-next-btn"
                  onClick={() => stepFlashcard(1)}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/12 text-white hover:bg-white/22 transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                data-testid="flashcard-flip-btn"
                onClick={() => setFlashcardFlipped((f) => !f)}
                className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/16 text-white hover:bg-white/26 transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{flashcardFlipped ? 'Show Golden Rule' : 'Flip Card'}</span>
              </button>

              {/* Mobile & Tablet visual waste-stream progress dots */}
              <div
                aria-hidden="true"
                className="flex lg:hidden items-center gap-2 pl-1"
              >
                {GUIDE_ORDER.map((id, idx) => (
                  <span
                    key={id}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === activeCardIndex
                        ? 'w-6 bg-white'
                        : 'w-2 bg-white/35'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  closeRulesFlashcard();
                  onLaunchAiLab();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#3ba976] text-[#0b1410] hover:bg-[#4ec48d] transition-colors cursor-pointer"
              >
                <span>Practice in 3D</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
