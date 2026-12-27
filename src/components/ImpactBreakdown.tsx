import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Droplets,
  ExternalLink,
  Info,
  Leaf,
  ListChecks,
  Recycle,
  Scale,
  Shield,
  Sprout,
  Table2,
  Wind,
  Zap,
} from 'lucide-react';
import {
  EPA_EQUIVALENCY_FACTORS,
  IPCC_CH4_DEFAULTS,
  MATERIAL_IMPACT_FACTORS,
  MMBTU_TO_KWH,
  SCIENTIFIC_SOURCES,
  SHORT_TON_KG,
  type MaterialImpactFactor,
} from '../data/impactFactors';
import { BIN_META, type WasteCategory, type WasteItem } from '../data/wasteCatalog';
import {
  calculateImpactSummary,
  formatWeight,
  getItemCo2UnavailableReason,
  type ImpactSummary,
  type MetricUnavailableReason,
  type UnavailableReasonKind,
} from '../utils/impactMetrics';
import type { ImpactProfileMode } from './ImpactProfileSwitcher';

interface ImpactBreakdownProps {
  sortedItems: WasteItem[];
  onSortAllRemaining: () => void;
  hasRemaining: boolean;
  profileMode?: ImpactProfileMode;
  onProfileModeChange?: (mode: ImpactProfileMode) => void;
}

const METHODOLOGY_FACTOR_LIST: MaterialImpactFactor[] = Object.values(MATERIAL_IMPACT_FACTORS);

type DevSectionId = 'overview' | 'formulas' | 'factors' | 'assumptions' | 'sources' | 'ledger';

const DEFAULT_OPEN_DEV_SECTIONS: Record<DevSectionId, boolean> = {
  overview: true,
  formulas: true,
  factors: true,
  assumptions: false,
  sources: false,
  ledger: true,
};

function renderBinIcon(category: WasteCategory, className = 'w-3.5 h-3.5') {
  if (category === 'dry') return <Recycle className={className} />;
  if (category === 'wet') return <Leaf className={className} />;
  if (category === 'sanitary') return <AlertTriangle className={className} />;
  return <Shield className={className} />;
}

const REASON_ACCENT_CSS: Record<UnavailableReasonKind, string> = {
  no_eligible_waste: '#a3b8ad',
  missing_factor: '#e0be78',
  insufficient_info: '#79bef0',
};

function UnavailableMetricBlock({ reason }: { reason: MetricUnavailableReason }) {
  return (
    <div data-unavailable-reason={reason.kind} className="mt-2 space-y-1.5">
      <p className="font-mono text-xl font-medium text-[#7b9488] leading-tight tracking-tight">
        Unavailable
      </p>
      <p
        className="text-[11px] font-medium leading-tight"
        style={{ color: REASON_ACCENT_CSS[reason.kind] }}
      >
        {reason.categoryLabel}
      </p>
      <p className="text-xs leading-relaxed text-[var(--color-lab-muted)]">
        {reason.explanation}
      </p>
    </div>
  );
}

function splitFormattedWeight(grams: number): { value: string; unit: string } {
  const formatted = formatWeight(grams).trim();
  const idx = formatted.indexOf(' ');
  if (idx === -1) return { value: formatted, unit: '' };
  return {
    value: formatted.slice(0, idx),
    unit: formatted.slice(idx + 1),
  };
}

function DeveloperCard({
  id,
  indexLabel,
  badge,
  title,
  subtitle,
  icon,
  expanded,
  onToggle,
  testId,
  children,
}: {
  id: DevSectionId;
  indexLabel: string;
  badge?: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  expanded: boolean;
  onToggle: (id: DevSectionId) => void;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={`dev-section-${id}`}
      data-testid={testId ?? `dev-card-${id}`}
      className="scroll-mt-24 rounded-2xl border border-white/[0.08] bg-[#0d1914]/82 backdrop-blur-sm overflow-hidden transition-colors hover:border-white/[0.15]"
    >
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={expanded}
        data-testid={`dev-card-toggle-${id}`}
        className="w-full px-5 sm:px-6 py-4.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.025] transition-colors cursor-pointer"
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex items-center gap-2 shrink-0 mt-0.5">
            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#5cd69d]/90 tabular-nums">
              {indexLabel}
            </span>
            <span className="text-[#5cd69d]">{icon}</span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[var(--color-lab-ink)] tracking-tight">
                {title}
              </h3>
              {badge && (
                <span className="font-mono text-[10px] font-medium text-[#8ea69b] bg-white/[0.04] border border-white/[0.08] rounded-md px-1.5 py-0.5 whitespace-nowrap">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--color-lab-muted)] mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7de0b1] shrink-0">
          <span className="hidden sm:inline">{expanded ? 'Collapse' : 'Expand'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div
          data-testid={`dev-card-body-${id}`}
          className="min-w-0 px-5 sm:px-6 pb-6 pt-5 border-t border-white/[0.06] text-xs text-[var(--color-lab-muted)]"
        >
          {children}
        </div>
      )}
    </section>
  );
}

function DeveloperDashboard({
  summary,
  hasSortedItems,
  onSortAllRemaining,
}: {
  summary: ImpactSummary;
  hasSortedItems: boolean;
  onSortAllRemaining: () => void;
}) {
  const [openSections, setOpenSections] = useState<Record<DevSectionId, boolean>>(
    DEFAULT_OPEN_DEV_SECTIONS
  );

  const toggleSection = (id: DevSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allExpanded = Object.values(openSections).every(Boolean);

  const setAllSections = (next: boolean) => {
    setOpenSections({
      overview: next,
      formulas: next,
      factors: next,
      assumptions: next,
      sources: next,
      ledger: next,
    });
  };

  const jumpToSection = (id: DevSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: true }));
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      document.getElementById(`dev-section-${id}`)?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'start',
      });
    });
  };

  const navItems: { id: DevSectionId; num: string; label: string }[] = [
    { id: 'overview', num: '01', label: 'Overview' },
    { id: 'formulas', num: '02', label: 'Formulas & Constants' },
    { id: 'factors', num: '03', label: 'Emission Factors' },
    { id: 'assumptions', num: '04', label: 'Assumptions' },
    { id: 'sources', num: '05', label: 'Sources' },
    { id: 'ledger', num: '06', label: 'Item Ledger' },
  ];

  const modelConstants = [
    {
      symbol: 'SHORT_TON_KG',
      value: `${SHORT_TON_KG.toFixed(5)} kg`,
      unit: 'kg / short ton',
      role: 'Converts U.S. EPA WARM v16 short-ton factors into metric per-kg basis.',
    },
    {
      symbol: 'MMBTU_TO_KWH',
      value: `${MMBTU_TO_KWH.toFixed(5)} kWh`,
      unit: 'kWh / MMBtu',
      role: 'Converts primary thermal energy savings from MMBtu into kilowatt-hours.',
    },
    {
      symbol: 'passengerVehicleKgCo2ePerKm',
      value: `${EPA_EQUIVALENCY_FACTORS.passengerVehicleKgCo2ePerKm}`,
      unit: 'kg CO₂e / km',
      role: 'EPA driving equivalency factor used for CO₂e avoided comparisons.',
    },
    {
      symbol: 'smartphoneChargeKwh',
      value: `${EPA_EQUIVALENCY_FACTORS.smartphoneChargeKwh}`,
      unit: 'kWh / charge',
      role: 'U.S. DOE daily smartphone charge cycle equivalency factor.',
    },
    {
      symbol: 'IPCC_CH4_DEFAULTS.docf',
      value: `${IPCC_CH4_DEFAULTS.docf}`,
      unit: 'fraction',
      role: 'Fraction of degradable organic carbon (DOC) decomposing anaerobically.',
    },
    {
      symbol: 'IPCC_CH4_DEFAULTS.mcf',
      value: `${IPCC_CH4_DEFAULTS.mcf}`,
      unit: 'factor',
      role: 'Methane Correction Factor for unmanaged deep disposal sites (>5 m).',
    },
    {
      symbol: 'IPCC_CH4_DEFAULTS.f',
      value: `${IPCC_CH4_DEFAULTS.f}`,
      unit: 'fraction',
      role: 'Volume fraction of CH₄ in generated landfill gas.',
    },
    {
      symbol: 'IPCC_CH4_DEFAULTS.ox',
      value: `${IPCC_CH4_DEFAULTS.ox}`,
      unit: 'factor',
      role: 'Oxidation factor assumed for unmanaged disposal sites (no gas capture).',
    },
    {
      symbol: 'IPCC_CH4_DEFAULTS.cToCh4Ratio',
      value: `${IPCC_CH4_DEFAULTS.cToCh4Ratio.toFixed(4)} (16/12)`,
      unit: 'mass ratio',
      role: 'Stoichiometric molecular weight ratio converting carbon to methane (CH₄).',
    },
  ];

  const renderFactorNum = (
    value: number | null,
    decimals: number,
    activeClass: string,
    suffix = ''
  ) => {
    if (value === null) {
      return <span className="text-[#698076] font-sans text-[10px]">Unavailable</span>;
    }
    return <span className={activeClass}>{`${value.toFixed(decimals)}${suffix}`}</span>;
  };

  return (
    <div data-testid="impact-developer-mode" className="sortx-profile-fade space-y-5">
      {/* Live Session Calculation Coverage Strip + Section Index */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b1713]/82 backdrop-blur-sm overflow-hidden">
        <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap items-center gap-x-6 gap-y-3 text-[11px] font-mono">
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">Items</span>
              <span className="text-[var(--color-lab-ink)] font-semibold tabular-nums">
                {summary.totalItems} recorded
              </span>
            </div>
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">Est. Mass</span>
              <span className="text-[var(--color-lab-ink)] font-semibold tabular-nums">
                ~{formatWeight(summary.totalWeightGrams)}
              </span>
            </div>
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">CO₂e Factor</span>
              <span className="text-[#7de0b1] font-semibold tabular-nums">
                {summary.co2AvoidedKg.modeledCount}/{summary.totalItems} modeled
              </span>
            </div>
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">Energy Factor</span>
              <span className="text-[#79bef0] font-semibold tabular-nums">
                {summary.energySavedKwh.modeledCount}/{summary.totalItems} modeled
              </span>
            </div>
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">Water Factor</span>
              <span className="text-[var(--color-lab-ink)] font-semibold tabular-nums">
                {summary.waterSavedLiters.modeledCount}/{summary.totalItems} modeled
              </span>
            </div>
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">Compost Factor</span>
              <span className="text-[#7de0b1] font-semibold tabular-nums">
                {summary.compostYieldGrams.modeledCount}/{summary.totalItems} modeled
              </span>
            </div>
            <div>
              <span className="text-[var(--color-lab-muted)] block font-sans mb-0.5">CH₄ Factor</span>
              <span className="text-[#e6c886] font-semibold tabular-nums">
                {summary.methanePreventedGrams.modeledCount}/{summary.totalItems} modeled
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="dev-toggle-all-btn"
            onClick={() => setAllSections(!allExpanded)}
            className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-white/[0.12] bg-white/[0.04] text-[#9fe5c2] hover:text-white hover:border-[#4c7161] hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0 self-start lg:self-center cursor-pointer"
          >
            {allExpanded ? 'Collapse all' : 'Expand all'}
          </button>
        </div>

        {/* Quick Technical Index Navigation */}
        <nav
          aria-label="Technical breakdown sections"
          className="px-5 py-2.5 border-t border-white/[0.06] bg-black/20 flex items-center gap-2 overflow-x-auto"
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#728c80] shrink-0 pr-1">
            Jump to
          </span>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => jumpToSection(item.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                openSections[item.id]
                  ? 'border-[#3a6b55] bg-[#143025]/70 text-[#b6ebd2] hover:text-white'
                  : 'border-white/[0.07] bg-transparent text-[#8ea69b] hover:text-white hover:border-white/[0.18]'
              }`}
            >
              <span className="font-mono text-[10px] text-[#5cd69d]/85 mr-1.5">{item.num}</span>
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {/* 01. Methodology Overview & Anti-Double Counting */}
      <DeveloperCard
        id="overview"
        indexLabel="01"
        badge="2 core rules"
        title="How Environmental Impact Metrics Are Calculated"
        subtitle="Estimated vs. physically measured values, separate physical indicators, and anti-double-counting rules."
        icon={<BookOpen className="w-4 h-4" />}
        expanded={openSections.overview}
        onToggle={toggleSection}
        testId="impact-methodology-section"
      >
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="relative overflow-hidden p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-2">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7de0b1]">
                01.A · Data Basis
              </p>
              <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                Estimated vs. Physically Measured Values
              </p>
              <p className="leading-relaxed text-[#9eb5aa]">
                Only the <strong className="text-[var(--color-lab-ink)]">sorted item count</strong>{' '}
                is directly recorded during your session. Item masses use typical single-item
                reference weights (unless you provide custom weights via JSON upload), and all
                environmental savings are{' '}
                <strong className="text-[var(--color-lab-ink)]">modeled estimates</strong> based on
                published lifecycle factors — not physically weighed or metered recovery.
              </p>
            </div>

            <div className="relative overflow-hidden p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-2">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#52c790]/45 to-transparent"
              />
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7de0b1]">
                01.B · Accounting Rule
              </p>
              <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                Avoiding Double Counting &amp; Unavailable Factors
              </p>
              <p className="leading-relaxed text-[#9eb5aa]">
                <strong className="text-[var(--color-lab-ink)]">CO₂e Avoided</strong>,{' '}
                <strong className="text-[var(--color-lab-ink)]">Energy Saved</strong>,{' '}
                <strong className="text-[var(--color-lab-ink)]">Water Preserved</strong>,{' '}
                <strong className="text-[var(--color-lab-ink)]">Compost Yield</strong>, and{' '}
                <strong className="text-[var(--color-lab-ink)]">Methane Prevented</strong> are
                reported as separate physical indicators. Avoided landfill CH₄ and manufacturing
                energy offsets are already accounted for inside U.S. EPA WARM CO₂e factors and are
                never added on top. Whenever a material lacks a reliable documented factor (such as
                sanitary waste, hazardous/special waste, LDPE film, multi-layer cartons, or aluminum
                water savings), that metric is marked{' '}
                <strong className="text-[var(--color-lab-ink)]">Unavailable</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#10241b]/65 border border-[#2c5944]/60 text-[11px] text-[#b4c9be] leading-relaxed">
            <Info className="w-4 h-4 text-[#52c790] shrink-0 mt-0.5" />
            <span>
              Each metric is tracked separately to avoid double counting: avoided landfill methane
              (CH₄) and manufacturing energy savings are already reflected inside lifecycle CO₂e
              Avoided and should not be summed together.
            </span>
          </div>
        </div>
      </DeveloperCard>

      {/* 02. Calculation Formulas, Mass Estimation & Model Constants */}
      <DeveloperCard
        id="formulas"
        indexLabel="02"
        badge="6 equations · 9 constants"
        title="Calculation Formulas, Mass Estimation & Methodologies"
        subtitle="Exact equations and conversion constants for CO₂e, energy, water, compost yield, mass, and landfill CH₄."
        icon={<Calculator className="w-4 h-4" />}
        expanded={openSections.formulas}
        onToggle={toggleSection}
      >
        <div className="space-y-7">
          {/* Subsection 02.A: Core Calculation Equations */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
              <h4 className="text-xs font-semibold text-[#edf5f1] tracking-wide uppercase">
                02.A · Core Calculation Equations
              </h4>
              <span className="text-[11px] text-[#7c958a]">Formulas separated from notes</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="min-w-0 p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                    CO₂e Avoided
                  </p>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#3bc283]/10 border border-[#3bc283]/25 text-[#7de0b1] shrink-0">
                    kg CO₂e
                  </span>
                </div>
                <div className="w-full min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050c09] border border-white/[0.07] border-l-2 border-l-[#52c790] overflow-x-auto">
                  <code className="font-mono text-[11px] text-[#9bd6b9] whitespace-nowrap">
                    mass_kg × WARM_net × (1000 / {SHORT_TON_KG.toFixed(2)})
                  </code>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6f897e] mb-1">
                    Explanation
                  </p>
                  <p className="leading-relaxed text-[#9eb5aa]">
                    Net lifecycle GHG reduction (Recycling or Composting minus Landfilling)
                    converted from MTCO₂e/short ton to kg CO₂e/kg. Driving comparison uses{' '}
                    {EPA_EQUIVALENCY_FACTORS.passengerVehicleKgCo2ePerKm} kg CO₂e/km.
                  </p>
                </div>
              </div>

              <div className="min-w-0 p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                    Primary Energy Saved
                  </p>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#56a8e2]/10 border border-[#56a8e2]/25 text-[#79bef0] shrink-0">
                    kWh
                  </span>
                </div>
                <div className="w-full min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050c09] border border-white/[0.07] border-l-2 border-l-[#56a8e2] overflow-x-auto">
                  <code className="font-mono text-[11px] text-[#79bef0] whitespace-nowrap">
                    mass_kg × WARM_MMBtu × ({MMBTU_TO_KWH.toFixed(2)} / {SHORT_TON_KG.toFixed(2)})
                  </code>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6f897e] mb-1">
                    Explanation
                  </p>
                  <p className="leading-relaxed text-[#9eb5aa]">
                    Primary thermal energy offset vs. virgin manufacturing (MMBtu/short ton →
                    kWh/kg). Aerobic composting has no net energy saving. Phone comparison uses{' '}
                    {EPA_EQUIVALENCY_FACTORS.smartphoneChargeKwh} kWh/charge (U.S. DOE).
                  </p>
                </div>
              </div>

              <div className="min-w-0 p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                    Water Preserved
                  </p>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#7cd4e8]/10 border border-[#7cd4e8]/25 text-[#9bd8e6] shrink-0">
                    L
                  </span>
                </div>
                <div className="w-full min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050c09] border border-white/[0.07] border-l-2 border-l-[#7cd4e8] overflow-x-auto">
                  <code className="font-mono text-[11px] text-[#dcebe4] whitespace-nowrap">
                    mass_kg × W_material (L/kg)
                  </code>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6f897e] mb-1">
                    Explanation
                  </p>
                  <p className="leading-relaxed text-[#9eb5aa]">
                    Applied only where process-water LCA factors are documented: paper (26.5 L/kg),
                    rigid plastics PET/HDPE/PP (5.7 L/kg), and glass (1.3 L/kg). Excludes household
                    rinsing water; unavailable for metals, organics, sanitary, and special waste.
                  </p>
                </div>
              </div>

              <div className="min-w-0 p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                    Compost Yield
                  </p>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#3bc283]/10 border border-[#3bc283]/25 text-[#7de0b1] shrink-0">
                    g or kg
                  </span>
                </div>
                <div className="w-full min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050c09] border border-white/[0.07] border-l-2 border-l-[#52c790] overflow-x-auto">
                  <code className="font-mono text-[11px] text-[#9bd6b9] whitespace-nowrap">
                    wet_mass_g × yield_ratio
                  </code>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6f897e] mb-1">
                    Explanation
                  </p>
                  <p className="leading-relaxed text-[#9eb5aa]">
                    Finished aerobic compost retains 30%–50% of wet feedstock mass after moisture
                    evaporation and microbial CO₂ respiration (modeled conservatively at 35% for
                    food organics and 40% for yard leaves).
                  </p>
                </div>
              </div>

              <div className="min-w-0 p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                    Mass Estimation Methodology
                  </p>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.12] text-[#dcebe4] shrink-0">
                    g / kg
                  </span>
                </div>
                <div className="w-full min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050c09] border border-white/[0.07] border-l-2 border-l-white/40 overflow-x-auto">
                  <code className="font-mono text-[11px] text-[#dcebe4] whitespace-nowrap">
                    mass_kg = item_weight_g / 1000
                  </code>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6f897e] mb-1">
                    Explanation
                  </p>
                  <p className="leading-relaxed text-[#9eb5aa]">
                    Catalog items use typical single-item reference weights in grams. Batch JSON
                    uploads may override weights with custom gram values. No mass is extrapolated
                    beyond recorded session items.
                  </p>
                </div>
              </div>

              <div className="min-w-0 p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                    Landfill Methane Prevented
                  </p>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#e6b84c]/10 border border-[#e6b84c]/25 text-[#edd18a] shrink-0">
                    g CH₄
                  </span>
                </div>
                <div className="w-full min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050c09] border border-white/[0.07] border-l-2 border-l-[#e6b84c] overflow-x-auto">
                  <code className="font-mono text-[11px] text-[#e6c886] whitespace-nowrap">
                    mass_kg × 1000 × DOC × DOCf ({IPCC_CH4_DEFAULTS.docf}) × MCF ({IPCC_CH4_DEFAULTS.mcf}) × F ({IPCC_CH4_DEFAULTS.f}) × (16 / 12)
                  </code>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6f897e] mb-1">
                    Explanation
                  </p>
                  <p className="leading-relaxed text-[#9eb5aa]">
                    IPCC 2006 Vol. 5 Tier 1 stoichiometric methane potential for diverting
                    biodegradable waste from unmanaged deep municipal dumpsites (&gt;5 m, no
                    landfill gas capture, OX = 0). Uses wet-weight DOC defaults: 15% food waste,
                    20% yard waste, 40% paper/cardboard; 0% for inert plastics, metals, glass, and
                    mineral eggshells. Reported separately — do not add to CO₂e Avoided.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Subsection 02.B: Conversion Constants & Model Parameters */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
              <h4 className="text-xs font-semibold text-[#edf5f1] tracking-wide uppercase">
                02.B · Conversion Constants &amp; Model Parameters
              </h4>
              <span className="font-mono text-[10px] text-[#7c958a]">impactFactors.ts</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#08120d] text-[10px] uppercase tracking-wider font-semibold text-[#8ea69b]">
                    <th className="py-2.5 px-4">Constant / Parameter</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Value</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Unit</th>
                    <th className="py-2.5 px-4">Role in Calculation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-[11px]">
                  {modelConstants.map((c, idx) => (
                    <tr
                      key={c.symbol}
                      className={idx % 2 === 0 ? 'bg-[#0b1612]/65' : 'bg-[#09130f]/45'}
                    >
                      <td className="py-2.5 px-4 font-mono text-[#d8ebe2] whitespace-nowrap">
                        {c.symbol}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#7de0b1] whitespace-nowrap">
                        {c.value}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#8ea69b] whitespace-nowrap">
                        {c.unit}
                      </td>
                      <td className="py-2.5 px-4 text-[#9eb5aa] leading-relaxed">{c.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </DeveloperCard>

      {/* 03. Emission & Material-Specific Factor Table */}
      <DeveloperCard
        id="factors"
        indexLabel="03"
        badge={`${METHODOLOGY_FACTOR_LIST.length} profiles`}
        title="Emission Factors & Reference Values (Per 1 kg Segregated)"
        subtitle="Complete material profile matrix used directly by calculateItemImpact() and calculateImpactSummary()."
        icon={<Table2 className="w-4 h-4" />}
        expanded={openSections.factors}
        onToggle={toggleSection}
      >
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#9eb5aa]">
            <p className="leading-relaxed">
              Cells marked <strong className="text-[var(--color-lab-ink)]">Unavailable</strong> or{' '}
              <strong className="text-[var(--color-lab-ink)]">N/A</strong> reflect non-eligible
              waste streams, missing published material-specific factors, or insufficient material
              subtype detail—see each row&apos;s Basis &amp; Assumptions note.
            </p>
            <span className="lg:hidden font-mono text-[10px] text-[#7c958a] shrink-0 sm:pl-4">
              Scroll horizontally on small screens →
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#08120d] text-[10px] uppercase tracking-wider font-semibold text-[#8ea69b]">
                  <th className="sticky left-0 z-10 bg-[#08120d] py-3 px-4 min-w-[190px] border-r border-white/[0.06]">
                    Material Profile
                  </th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">CO₂e (kg/kg)</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Energy (kWh/kg)</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Water (L/kg)</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Compost</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">CH₄ (g/kg)</th>
                  <th className="py-3 px-4 min-w-[320px]">Basis &amp; Assumptions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[11px]">
                {METHODOLOGY_FACTOR_LIST.map((factor, idx) => {
                  const rowBg = idx % 2 === 0 ? 'bg-[#0b1612]/80' : 'bg-[#09130f]/80';
                  return (
                    <tr
                      key={factor.id}
                      className={`${rowBg} hover:bg-[#14261f]/80 transition-colors align-top`}
                    >
                      <td
                        className={`sticky left-0 z-[1] ${rowBg} py-3 px-4 font-medium text-[var(--color-lab-ink)] border-r border-white/[0.06]`}
                      >
                        {factor.label}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {renderFactorNum(factor.co2AvoidedKgPerKg, 3, 'text-[#7de0b1]')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {renderFactorNum(factor.energySavedKwhPerKg, 2, 'text-[#79bef0]')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {renderFactorNum(factor.waterSavedLitersPerKg, 1, 'text-[#dcebe4]')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {factor.compostYieldRatio !== null ? (
                          <span className="text-[#7de0b1]">
                            {Math.round(factor.compostYieldRatio * 100)}%
                          </span>
                        ) : (
                          <span className="text-[#698076] font-sans text-[10px]">N/A</span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {renderFactorNum(factor.methanePreventedGramsPerKg, 1, 'text-[#e6c886]')}
                      </td>
                      <td className="py-3 px-4 text-[#9eb5aa] leading-relaxed min-w-[320px]">
                        {factor.methodologyNote}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </DeveloperCard>

      {/* 04. Assumptions & Limitations */}
      <DeveloperCard
        id="assumptions"
        indexLabel="04"
        badge="6 caveats"
        title="Assumptions, Limitations & Unavailable Categories"
        subtitle="System boundaries, modeling caveats, and why specific waste categories intentionally return null instead of guessed numbers."
        icon={<AlertCircle className="w-4 h-4" />}
        expanded={openSections.assumptions}
        onToggle={toggleSection}
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#edf5f1] tracking-wide uppercase pb-2 border-b border-white/[0.06]">
              04.A · Null &amp; Unavailable Metric Classifications
            </h4>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="relative overflow-hidden p-4 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#a3b8ad]/50 to-transparent"
                />
                <p className="text-[13px] font-semibold text-[#a3b8ad]">No Eligible Waste Data</p>
                <p className="leading-relaxed text-[#9eb5aa]">
                  Sanitary and special/hazardous waste streams are segregated for safety and
                  contamination control, not recycled or composted. Compost yield also requires
                  eligible wet organic feedstock.
                </p>
              </div>

              <div className="relative overflow-hidden p-4 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#e0be78]/55 to-transparent"
                />
                <p className="text-[13px] font-semibold text-[#e0be78]">
                  Missing Calculation Factor
                </p>
                <p className="leading-relaxed text-[#9eb5aa]">
                  Composite multi-layer cartons, LDPE film, and non-standardized aluminum smelter
                  water savings omit verified factors in published datasets, so those metrics are
                  kept null rather than approximated.
                </p>
              </div>

              <div className="relative overflow-hidden p-4 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#79bef0]/55 to-transparent"
                />
                <p className="text-[13px] font-semibold text-[#79bef0]">Insufficient Information</p>
                <p className="leading-relaxed text-[#9eb5aa]">
                  Custom or unspecified items lacking a confirmed resin/material subtype do not
                  receive generic proxy numbers until material details are known.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#edf5f1] tracking-wide uppercase pb-2 border-b border-white/[0.06]">
              04.B · System Boundaries &amp; Modeling Scope
            </h4>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-1.5">
                <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                  Landfill CH₄ Boundary
                </p>
                <p className="leading-relaxed text-[#9eb5aa]">
                  Methane potential assumes unmanaged deep municipal dumpsites (&gt;5 m) with MCF ={' '}
                  {IPCC_CH4_DEFAULTS.mcf}, DOCf = {IPCC_CH4_DEFAULTS.docf}, F ={' '}
                  {IPCC_CH4_DEFAULTS.f}, and OX = 0 (no landfill gas capture). Sites with gas
                  capture yield lower actual CH₄.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-1.5">
                <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                  Process Water Scope
                </p>
                <p className="leading-relaxed text-[#9eb5aa]">
                  Water savings cover industrial virgin-vs-recycled process water for paper, rigid
                  plastics (PET/HDPE/PP), and glass only; household rinsing water is excluded.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#08120e]/90 border border-white/[0.07] space-y-1.5">
                <p className="text-[13px] font-semibold text-[var(--color-lab-ink)]">
                  Composting Energy
                </p>
                <p className="leading-relaxed text-[#9eb5aa]">
                  Aerobic composting does not report a net manufacturing energy saving, and yard
                  leaves are site-dependent for net CO₂e due to modeled lignin carbon storage.
                </p>
              </div>
            </div>
          </div>
        </div>
      </DeveloperCard>

      {/* 05. Data Sources & References */}
      <DeveloperCard
        id="sources"
        indexLabel="05"
        badge={`${SCIENTIFIC_SOURCES.length} sources`}
        title="Credible Data Sources & References"
        subtitle="Published lifecycle inventories, IPCC guidelines, and DOE/EPA conversion references backing the factors."
        icon={<Database className="w-4 h-4" />}
        expanded={openSections.sources}
        onToggle={toggleSection}
      >
        <div className="grid md:grid-cols-2 gap-4">
          {SCIENTIFIC_SOURCES.map((source, idx) => (
            <div
              key={source.id}
              className="p-4 sm:p-5 rounded-xl bg-[#08120e]/90 border border-white/[0.07] flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="shrink-0 whitespace-nowrap font-mono text-[10px] uppercase tracking-wider text-[#5cd69d] pt-0.5">
                    Ref {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[10px] text-[#7c958a] text-right leading-snug">
                    {source.organization}
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-[var(--color-lab-ink)] leading-snug">
                  {source.title}
                </p>
                <p className="leading-relaxed text-[#9eb5aa] pt-0.5">{source.scope}</p>
              </div>
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#79bef0] hover:text-[#a6d4f7] transition-colors pt-2 border-t border-white/[0.05] w-full min-w-0"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{source.url.replace(/^https?:\/\//, '')}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          ))}
        </div>
      </DeveloperCard>

      {/* 06. Detailed Per-Item Environmental Ledger */}
      <DeveloperCard
        id="ledger"
        indexLabel="06"
        badge={`${summary.totalItems} ${summary.totalItems === 1 ? 'row' : 'rows'}`}
        title="Detailed Item Segregation Ledger"
        subtitle="Per-item material factor profile, estimated mass, modeled CO₂e, unavailability reasons, and preparation tips."
        icon={<ListChecks className="w-4 h-4" />}
        expanded={openSections.ledger}
        onToggle={toggleSection}
      >
        {hasSortedItems ? (
          <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#08120d] text-[10px] uppercase tracking-wider font-semibold text-[#8ea69b]">
                  <th className="sticky left-0 z-10 bg-[#08120d] py-3 px-4 border-r border-white/[0.06]">
                    Item Name
                  </th>
                  <th className="py-3 px-4">Bin Routed</th>
                  <th className="py-3 px-4">Stream &amp; Profile</th>
                  <th className="py-3 px-4 text-right">Est. Weight</th>
                  <th className="py-3 px-4 text-right">Est. CO₂e Avoided</th>
                  <th className="py-3 px-5">Recovery Pathway &amp; Tip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {summary.itemImpacts
                  .slice()
                  .reverse()
                  .map(({ item, impact }, idx) => {
                    const meta = BIN_META[item.category];
                    const co2Reason = getItemCo2UnavailableReason(item, impact);
                    const rowBg = idx % 2 === 0 ? 'bg-[#0b1612]/80' : 'bg-[#09130f]/80';
                    return (
                      <tr
                        key={`${item.id}-${item.name}`}
                        className={`${rowBg} hover:bg-[#14261f]/80 transition-colors align-top`}
                      >
                        <td
                          className={`sticky left-0 z-[1] ${rowBg} py-3.5 px-4 border-r border-white/[0.06]`}
                        >
                          <p className="font-semibold text-[var(--color-lab-ink)]">
                            {item.name}
                            {item.isCustom ? ' · Estimate, not checked' : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1.5 font-semibold"
                            style={{ color: meta.textCss }}
                          >
                            {renderBinIcon(item.category)}
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[var(--color-lab-muted)]">
                          <p className="text-[var(--color-lab-ink)]">{item.stream}</p>
                          <p className="text-[11px] text-[var(--color-lab-muted)] mt-0.5">
                            {impact.profile.label}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[var(--color-lab-ink)] whitespace-nowrap">
                          ~{item.weightGrams} g
                        </td>
                        <td className="py-3.5 px-4 text-right align-top">
                          {impact.co2AvoidedKg !== null ? (
                            <span className="font-mono tabular-nums whitespace-nowrap text-[#5cd69d]">
                              ~{impact.co2AvoidedKg.toFixed(3)} kg
                            </span>
                          ) : (
                            <div
                              data-unavailable-reason={co2Reason?.kind}
                              className="ml-auto max-w-[220px] space-y-0.5"
                            >
                              <p className="font-mono text-[#698076]">Unavailable</p>
                              {co2Reason && (
                                <p className="text-[11px] leading-snug text-[#9eb5aa]">
                                  <span
                                    className="font-semibold"
                                    style={{ color: REASON_ACCENT_CSS[co2Reason.kind] }}
                                  >
                                    {co2Reason.categoryLabel}:
                                  </span>{' '}
                                  {co2Reason.explanation}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-[#9eb5aa] max-w-sm">
                          <p className="text-[var(--color-lab-ink)]">{item.recoveryOutcome}</p>
                          <p className="mt-1">Tip: {item.preparationTip}</p>
                          {item.warning && (
                            <p className="mt-1 text-[#f2a65a] font-medium">
                              Warning: {item.warning}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 rounded-xl border border-dashed border-white/[0.12] bg-[#08120e]/75 text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--color-lab-ink)]">
              No items recorded in this session yet
            </p>
            <p className="text-xs text-[#9eb5aa] max-w-md mx-auto leading-relaxed">
              Sort any item above to populate per-item CO₂e, mass, material profile, and
              unavailability trace rows here.
            </p>
            <button
              type="button"
              onClick={onSortAllRemaining}
              className="px-4 py-2 text-xs font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4cc28c] transition-colors cursor-pointer"
            >
              Sort All Items Automatically
            </button>
          </div>
        )}
      </DeveloperCard>
    </div>
  );
}

export function ImpactBreakdown({
  sortedItems,
  onSortAllRemaining,
  hasRemaining,
  profileMode: controlledProfileMode,
}: ImpactBreakdownProps) {
  const profileMode = controlledProfileMode ?? 'user';

  // Single shared calculation pipeline for both User Mode and Developer Mode
  const summary = calculateImpactSummary(sortedItems);
  const isDeveloperMode = profileMode === 'developer';

  const handleExportCsv = () => {
    const header = [
      'Item',
      'Bin',
      'Material Stream',
      'Material Profile',
      'Estimated Weight (g)',
      'Estimated CO2e Avoided (kg)',
      'Estimated Energy Saved (kWh)',
      'Estimated Water Preserved (L)',
      'Estimated Compost Yield (g)',
      'Estimated Methane Prevented (g)',
      'Preparation Tip',
    ];
    const rows = summary.itemImpacts.map(({ item, impact }) => [
      `"${item.name.replace(/"/g, '""')}"`,
      BIN_META[item.category]?.label ?? item.category,
      `"${item.stream}"`,
      `"${impact.profile.label}"`,
      item.weightGrams,
      impact.co2AvoidedKg !== null ? impact.co2AvoidedKg : 'Unavailable',
      impact.energySavedKwh !== null ? impact.energySavedKwh : 'Unavailable',
      impact.waterSavedLiters !== null ? impact.waterSavedLiters : 'Unavailable',
      impact.compostYieldGrams !== null ? impact.compostYieldGrams : 'Unavailable',
      impact.methanePreventedGrams !== null ? impact.methanePreventedGrams : 'Unavailable',
      `"${item.preparationTip.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'data-dynamos-estimated-impact-breakdown.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (sortedItems.length === 0) {
    return (
      <section
        id="impact"
        data-impact-profile={profileMode}
        className="scroll-mt-32 sm:scroll-mt-20 max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 py-14 border-t border-[var(--color-lab-border)] space-y-6"
      >

        {isDeveloperMode ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#52c790] mb-2">
                  Developer Mode · Technical Documentation
                </p>
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-lab-ink)]">
                  Calculation Methodology &amp; Emission Factors
                </h2>
                <p className="text-xs text-[var(--color-lab-muted)] mt-2 max-w-2xl">
                  Explore formulas, emission factors, assumptions, and documented sources powering
                  SortX estimates. Sort items above to populate the live segregation ledger.
                </p>
              </div>
              <button
                type="button"
                onClick={onSortAllRemaining}
                className="px-4 py-2 text-xs font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4cc28c] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
              >
                Sort All Items Automatically
              </button>
            </div>
            <DeveloperDashboard
              summary={summary}
              hasSortedItems={false}
              onSortAllRemaining={onSortAllRemaining}
            />
          </>
        ) : (
          <div
            data-testid="impact-user-mode"
            className="sortx-profile-fade relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#0f1f18]/88 via-[#0b1611]/82 to-[#09120e]/88 backdrop-blur-sm px-6 sm:px-10 py-14 sm:py-16 text-center shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-48 w-[420px] rounded-full bg-[#3bc283]/[0.12] blur-3xl"
            />
            <div className="relative z-10 max-w-lg mx-auto">
              <div className="flex items-center justify-center gap-2.5 mb-5" aria-hidden="true">
                <span className="w-2 h-2 rounded-full bg-[#4ca2df] shadow-[0_0_8px_rgba(76,162,223,0.65)]" />
                <span className="w-2 h-2 rounded-full bg-[#3bc283] shadow-[0_0_8px_rgba(59,194,131,0.65)]" />
                <span className="w-2 h-2 rounded-full bg-[#e35458] shadow-[0_0_8px_rgba(227,84,88,0.65)]" />
                <span className="w-2 h-2 rounded-full bg-[#e6b84c] shadow-[0_0_8px_rgba(230,184,76,0.65)]" />
              </div>
              <p className="text-xs font-medium tracking-wider uppercase text-[#5cd69d] mb-2.5">
                Environmental Impact Breakdown
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white mb-3 [text-wrap:balance]">
                No items sorted yet
              </h2>
              <p className="text-sm text-[#9eb5aa] leading-relaxed max-w-md mx-auto mb-7 [text-wrap:balance]">
                Search or open any waste bin folder above to sort items into Dry, Wet, Sanitary, or
                Special streams. Your estimated environmental impact summary will appear here.
              </p>
              <button
                type="button"
                onClick={onSortAllRemaining}
                className="px-6 py-2.5 text-sm font-semibold bg-[#3ba976] text-[#07130d] rounded-xl hover:bg-[#4ec48d] transition-colors shadow-[0_8px_24px_-8px_rgba(59,169,118,0.6)] cursor-pointer"
              >
                Sort All Items Automatically
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  const maxStreamWeight = Math.max(1, ...summary.streams.map((s) => s.weightGrams));

  return (
    <section
      id="impact"
      data-impact-profile={profileMode}
      className="scroll-mt-32 sm:scroll-mt-20 max-w-[1320px] mx-auto px-4 sm:px-6 md:px-10 py-14 border-t border-[var(--color-lab-border)] space-y-10"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-2 border-b border-white/[0.06]">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-[#5cd69d] mb-2">
            {isDeveloperMode
              ? 'Developer Mode · Technical Breakdown'
              : 'Environmental Impact Breakdown'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
            {isDeveloperMode
              ? `Technical Impact Methodology across ${summary.totalItems} ${
                  summary.totalItems === 1 ? 'sorted item' : 'sorted items'
                }`
              : `Estimated Impact across ${summary.totalItems} ${
                  summary.totalItems === 1 ? 'sorted item' : 'sorted items'
                }`}
          </h2>
          <p className="text-sm text-[#9eb5aa] mt-1.5 max-w-2xl leading-relaxed">
            {isDeveloperMode
              ? 'Detailed calculation equations, emission factors, assumptions, verified sources, and per-item segregation ledger derived from the live session data.'
              : 'Estimated lifecycle savings based on typical single-item reference weights from your session.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 pb-1">
          {hasRemaining && (
            <button
              type="button"
              onClick={onSortAllRemaining}
              className="px-4 py-2 text-xs font-semibold bg-[#3ba976]/15 border border-[#4ec48d]/35 text-[#8de8bd] rounded-xl hover:bg-[#3ba976]/25 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Sort Remaining
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 text-xs font-medium bg-white/[0.04] border border-white/[0.12] text-[#dcebe4] rounded-xl hover:bg-white/[0.08] hover:border-white/[0.22] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#7de0b1]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {isDeveloperMode ? (
        <DeveloperDashboard
          summary={summary}
          hasSortedItems
          onSortAllRemaining={onSortAllRemaining}
        />
      ) : (
        <div data-testid="impact-user-mode" className="sortx-profile-fade space-y-8">
          {/* Balanced 3x2 Editorial KPI Summary Grid */}
          <div
            data-testid="impact-kpi-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5"
          >
            {/* 1. Estimated Mass Segregated */}
            <div
              data-testid="kpi-mass"
              className="relative overflow-hidden p-6 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] hover:border-white/[0.18] transition-colors flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium text-[#a3bab0]">Est. Mass Segregated</p>
                  <Scale className="w-4 h-4 text-[#b7cbc2] shrink-0" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl sm:text-[28px] font-semibold text-white tracking-tight tabular-nums leading-none">
                  {(() => {
                    const mass = splitFormattedWeight(summary.totalWeightGrams);
                    return (
                      <>
                        ~{mass.value}
                        {mass.unit && (
                          <span className="text-sm font-normal text-[#9fb5ab] ml-1.5">
                            {mass.unit}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-[#8ea69b] tabular-nums">
                <span>{summary.totalItems} {summary.totalItems === 1 ? 'item' : 'items'} counted</span>
                <span>ref. weights</span>
              </div>
            </div>

            {/* 2. CO2e Avoided */}
            <div
              data-testid="kpi-co2"
              className="relative overflow-hidden p-6 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] hover:border-[#4ec48d]/35 transition-colors flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#52c790]/55 to-transparent"
              />
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium text-[#a3bab0]">Est. CO₂e Avoided</p>
                  <Leaf className="w-4 h-4 text-[#5cd69d] shrink-0" aria-hidden="true" />
                </div>
                {summary.co2AvoidedKg.value !== null ? (
                  <p className="font-mono text-2xl sm:text-[28px] font-semibold text-[#6de0aa] tracking-tight tabular-nums leading-none">
                    ~{summary.co2AvoidedKg.value.toFixed(2)}
                    <span className="text-sm font-normal text-[#8ec9ad] ml-1.5">kg</span>
                  </p>
                ) : (
                  summary.co2AvoidedKg.unavailableReason && (
                    <UnavailableMetricBlock reason={summary.co2AvoidedKg.unavailableReason} />
                  )
                )}
              </div>
              {summary.co2AvoidedKg.value !== null && (
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-[#8ea69b] tabular-nums">
                  <span>≈ {summary.kmDrivingAvoided} km car avoided</span>
                  <span>
                    {summary.co2AvoidedKg.modeledCount}/{summary.totalItems} modeled
                  </span>
                </div>
              )}
            </div>

            {/* 3. Primary Energy Saved */}
            <div
              data-testid="kpi-energy"
              className="relative overflow-hidden p-6 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] hover:border-[#56a8e2]/35 transition-colors flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#56a8e2]/55 to-transparent"
              />
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium text-[#a3bab0]">Est. Energy Saved</p>
                  <Zap className="w-4 h-4 text-[#69bfff] shrink-0" aria-hidden="true" />
                </div>
                {summary.energySavedKwh.value !== null ? (
                  <p className="font-mono text-2xl sm:text-[28px] font-semibold text-[#79bef0] tracking-tight tabular-nums leading-none">
                    ~{summary.energySavedKwh.value.toFixed(2)}
                    <span className="text-sm font-normal text-[#9bc3df] ml-1.5">kWh</span>
                  </p>
                ) : (
                  summary.energySavedKwh.unavailableReason && (
                    <UnavailableMetricBlock reason={summary.energySavedKwh.unavailableReason} />
                  )
                )}
              </div>
              {summary.energySavedKwh.value !== null && (
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-[#8ea69b] tabular-nums">
                  <span>≈ {summary.smartphoneChargesEquivalent} phone charges</span>
                  <span>
                    {summary.energySavedKwh.modeledCount}/{summary.totalItems} modeled
                  </span>
                </div>
              )}
            </div>

            {/* 4. Water Preserved */}
            <div
              data-testid="kpi-water"
              className="relative overflow-hidden p-6 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] hover:border-[#7cd4e8]/35 transition-colors flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#7cd4e8]/50 to-transparent"
              />
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium text-[#a3bab0]">Est. Water Preserved</p>
                  <Droplets className="w-4 h-4 text-[#8ad8eb] shrink-0" aria-hidden="true" />
                </div>
                {summary.waterSavedLiters.value !== null ? (
                  <p className="font-mono text-2xl sm:text-[28px] font-semibold text-[#e6f5f8] tracking-tight tabular-nums leading-none">
                    ~{summary.waterSavedLiters.value.toFixed(1)}
                    <span className="text-sm font-normal text-[#9bc2c9] ml-1.5">L</span>
                  </p>
                ) : (
                  summary.waterSavedLiters.unavailableReason && (
                    <UnavailableMetricBlock reason={summary.waterSavedLiters.unavailableReason} />
                  )
                )}
              </div>
              {summary.waterSavedLiters.value !== null && (
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-[#8ea69b] tabular-nums">
                  <span>vs. virgin manufacturing</span>
                  <span>
                    {summary.waterSavedLiters.modeledCount}/{summary.totalItems} modeled
                  </span>
                </div>
              )}
            </div>

            {/* 5. Compost Yield */}
            <div
              data-testid="kpi-compost"
              className="relative overflow-hidden p-6 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] hover:border-[#52c790]/35 transition-colors flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#3bc283]/50 to-transparent"
              />
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium text-[#a3bab0]">Est. Compost Yield</p>
                  <Sprout className="w-4 h-4 text-[#5cd69d] shrink-0" aria-hidden="true" />
                </div>
                {summary.compostYieldGrams.value !== null ? (
                  <p className="font-mono text-2xl sm:text-[28px] font-semibold text-[#6de0aa] tracking-tight tabular-nums leading-none">
                    {(() => {
                      const compost = splitFormattedWeight(summary.compostYieldGrams.value);
                      return (
                        <>
                          ~{compost.value}
                          {compost.unit && (
                            <span className="text-sm font-normal text-[#8ec9ad] ml-1.5">
                              {compost.unit}
                            </span>
                          )}
                        </>
                      );
                    })()}
                  </p>
                ) : (
                  summary.compostYieldGrams.unavailableReason && (
                    <UnavailableMetricBlock reason={summary.compostYieldGrams.unavailableReason} />
                  )
                )}
              </div>
              {summary.compostYieldGrams.value !== null && (
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-[#8ea69b] tabular-nums">
                  <span>Nutrient-rich soil humus</span>
                  <span>
                    {summary.compostYieldGrams.modeledCount}/{summary.totalItems} modeled
                  </span>
                </div>
              )}
            </div>

            {/* 6. Methane Prevented */}
            <div
              data-testid="kpi-methane"
              className="relative overflow-hidden p-6 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] hover:border-[#e6b84c]/35 transition-colors flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#e6b84c]/55 to-transparent"
              />
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium text-[#a3bab0]">Est. Methane Prevented</p>
                  <Wind className="w-4 h-4 text-[#ebd084] shrink-0" aria-hidden="true" />
                </div>
                {summary.methanePreventedGrams.value !== null ? (
                  <p className="font-mono text-2xl sm:text-[28px] font-semibold text-[#edd18a] tracking-tight tabular-nums leading-none">
                    {summary.methanePreventedGrams.value > 0 ? (
                      <>
                        ~{summary.methanePreventedGrams.value.toFixed(1)}
                        <span className="text-sm font-normal text-[#c8b683] ml-1.5">g</span>
                      </>
                    ) : (
                      '0.0 g'
                    )}
                  </p>
                ) : (
                  summary.methanePreventedGrams.unavailableReason && (
                    <UnavailableMetricBlock reason={summary.methanePreventedGrams.unavailableReason} />
                  )
                )}
              </div>
              {summary.methanePreventedGrams.value !== null && (
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-[#8ea69b] tabular-nums">
                  <span>
                    {summary.methanePreventedGrams.value > 0
                      ? 'Reflected inside CO₂e'
                      : 'Non-biodegradable'}
                  </span>
                  <span>
                    {summary.methanePreventedGrams.value > 0 ? 'CH₄ potential' : '0 landfill CH₄'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 4-Bin Stream Balance + Material Sub-stream Breakdown */}
          <div className="grid lg:grid-cols-12 lg:items-start gap-5 lg:gap-6">
            <div className="lg:col-span-5 p-6 sm:p-7 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08] flex flex-col">
              <div>
                <h3 className="font-display text-lg font-semibold text-white tracking-tight mb-1">
                  4-Bin Stream Balance
                </h3>
                <p className="text-xs text-[#8ea69b] leading-relaxed mb-6">
                  Items and estimated mass routed across Blue, Green, Red, and Black bins.
                </p>

                {/* Refined Segmented Split Bar */}
                <div className="w-full h-3 rounded-full overflow-hidden flex gap-0.5 bg-[#08100c] p-0.5 border border-white/[0.07] mb-7">
                  {summary.drySharePercent > 0 && (
                    <div
                      className="h-full rounded-full bg-[#3f94d1] transition-all duration-500"
                      style={{ width: `${summary.drySharePercent}%` }}
                      aria-label={`Dry Waste ${summary.drySharePercent}%`}
                    />
                  )}
                  {summary.wetSharePercent > 0 && (
                    <div
                      className="h-full rounded-full bg-[#3ab87d] transition-all duration-500"
                      style={{ width: `${summary.wetSharePercent}%` }}
                      aria-label={`Wet Waste ${summary.wetSharePercent}%`}
                    />
                  )}
                  {summary.sanitarySharePercent > 0 && (
                    <div
                      className="h-full rounded-full bg-[#e35458] transition-all duration-500"
                      style={{ width: `${summary.sanitarySharePercent}%` }}
                      aria-label={`Sanitary Waste ${summary.sanitarySharePercent}%`}
                    />
                  )}
                  {summary.specialSharePercent > 0 && (
                    <div
                      className="h-full rounded-full bg-[#e6b84c] transition-all duration-500"
                      style={{ width: `${summary.specialSharePercent}%` }}
                      aria-label={`Special Waste ${summary.specialSharePercent}%`}
                    />
                  )}
                </div>

                {/* Clean hairline-divided 2x2 summary grid */}
                <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.07] rounded-xl border border-white/[0.07] overflow-hidden bg-black/15">
                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#82c6f5] mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#3f94d1]" aria-hidden="true" />
                      <span>Dry (Blue)</span>
                    </div>
                    <p className="font-mono text-xl font-semibold text-white tabular-nums">
                      {summary.dryCount}{' '}
                      <span className="text-xs font-normal text-[#8ea69b]">
                        ({summary.drySharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#8ea69b] mt-1 tabular-nums">
                      Est. {formatWeight(summary.dryWeightGrams)}
                    </p>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#6de0aa] mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#3ab87d]" aria-hidden="true" />
                      <span>Wet (Green)</span>
                    </div>
                    <p className="font-mono text-xl font-semibold text-white tabular-nums">
                      {summary.wetCount}{' '}
                      <span className="text-xs font-normal text-[#8ea69b]">
                        ({summary.wetSharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#8ea69b] mt-1 tabular-nums">
                      Est. {formatWeight(summary.wetWeightGrams)}
                    </p>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#f29194] mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#e35458]" aria-hidden="true" />
                      <span>Sanitary (Red)</span>
                    </div>
                    <p className="font-mono text-xl font-semibold text-white tabular-nums">
                      {summary.sanitaryCount}{' '}
                      <span className="text-xs font-normal text-[#8ea69b]">
                        ({summary.sanitarySharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#8ea69b] mt-1 tabular-nums">
                      Est. {formatWeight(summary.sanitaryWeightGrams)}
                    </p>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#ebd084] mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#e6b84c]" aria-hidden="true" />
                      <span>Special (Black)</span>
                    </div>
                    <p className="font-mono text-xl font-semibold text-white tabular-nums">
                      {summary.specialCount}{' '}
                      <span className="text-xs font-normal text-[#8ea69b]">
                        ({summary.specialSharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#8ea69b] mt-1 tabular-nums">
                      Est. {formatWeight(summary.specialWeightGrams)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8ea69b] tabular-nums">
                  <span>
                    Total routed:{' '}
                    <span className="text-[#dcebe4] font-medium font-mono">
                      {summary.totalItems} {summary.totalItems === 1 ? 'item' : 'items'}
                    </span>
                  </span>
                  <span>
                    Est. mass:{' '}
                    <span className="text-[#dcebe4] font-medium font-mono">
                      ~{formatWeight(summary.totalWeightGrams)}
                    </span>
                  </span>
                </div>
                <p className="mt-2.5 text-[11px] text-[#738c81] leading-relaxed">
                  Segmented bar reflects item-count share across bins; weights are estimated from
                  typical single-item reference masses.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-7 rounded-2xl bg-[#0d1914]/82 backdrop-blur-sm border border-white/[0.08]">
              <h3 className="font-display text-lg font-semibold text-white tracking-tight mb-1">
                Material Stream Weight Breakdown
              </h3>
              <p className="text-xs text-[#8ea69b] leading-relaxed mb-6">
                Sorted items grouped by material stream with estimated mass and modeled CO₂e where
                documented factors exist.
              </p>

              <div className="divide-y divide-white/[0.06]">
                {summary.streams.map((row) => {
                  const pct = Math.max(4, Math.round((row.weightGrams / maxStreamWeight) * 100));
                  const meta = BIN_META[row.category];
                  const barColor = row.category === 'special' ? '#e6b84c' : meta.accentCss;
                  const co2Label =
                    row.co2AvoidedKg !== null
                      ? row.co2ModeledCount < row.count
                        ? `~${row.co2AvoidedKg.toFixed(2)} kg CO₂e (${row.co2ModeledCount}/${row.count})`
                        : `~${row.co2AvoidedKg.toFixed(2)} kg CO₂e`
                      : 'CO₂e unavailable';

                  return (
                    <div key={row.stream} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4 gap-y-0.5 text-xs mb-2">
                        <span className="font-medium text-[#edf5f1]">
                          {row.stream}
                          <span className="text-[#7c958a] font-normal ml-1.5">
                            · {row.count} {row.count === 1 ? 'item' : 'items'}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums sm:text-right text-[#9eb5aa]">
                          <span className="text-[#dcebe4] font-medium">
                            {formatWeight(row.weightGrams)}
                          </span>
                          <span className="mx-1.5 text-white/25">·</span>
                          <span>{co2Label}</span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                      {row.co2AvoidedKg === null && row.co2UnavailableReason && (
                        <p
                          data-unavailable-reason={row.co2UnavailableReason.kind}
                          className="text-[11px] text-[#8ea69b] mt-1.5 leading-snug"
                        >
                          <span
                            className="font-medium"
                            style={{ color: REASON_ACCENT_CSS[row.co2UnavailableReason.kind] }}
                          >
                            {row.co2UnavailableReason.categoryLabel}:
                          </span>{' '}
                          {row.co2UnavailableReason.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
