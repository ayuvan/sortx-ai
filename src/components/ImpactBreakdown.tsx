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
  ExternalLink,
  Info,
  Leaf,
  ListChecks,
  Recycle,
  Shield,
  Table2,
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
import { ImpactProfileSwitcher, type ImpactProfileMode } from './ImpactProfileSwitcher';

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
    <div data-unavailable-reason={reason.kind} className="mt-1 space-y-1">
      <p className="font-mono text-lg font-semibold text-[var(--color-lab-muted)] leading-tight">
        Unavailable
      </p>
      <p
        className="text-[10px] font-semibold uppercase tracking-wider leading-tight"
        style={{ color: REASON_ACCENT_CSS[reason.kind] }}
      >
        {reason.categoryLabel}
      </p>
      <p className="text-[11px] leading-snug text-[var(--color-lab-muted)]">
        {reason.explanation}
      </p>
    </div>
  );
}

function formatFactorCell(value: number | null, decimals: number, suffix = ''): string {
  if (value === null) return 'Unavailable';
  return `${value.toFixed(decimals)}${suffix}`;
}

function DeveloperCard({
  id,
  title,
  subtitle,
  icon,
  expanded,
  onToggle,
  testId,
  children,
}: {
  id: DevSectionId;
  title: string;
  subtitle: string;
  icon: ReactNode;
  expanded: boolean;
  onToggle: (id: DevSectionId) => void;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-testid={testId ?? `dev-card-${id}`}
      className="rounded-xl border border-[var(--color-lab-border)] bg-[var(--color-lab-surface)]/92 backdrop-blur-sm overflow-hidden"
    >
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={expanded}
        data-testid={`dev-card-toggle-${id}`}
        className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#15221c]/85 transition-colors cursor-pointer"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="text-[#52c790] shrink-0 mt-0.5">{icon}</span>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[var(--color-lab-ink)]">
              {title}
            </h3>
            <p className="text-xs text-[var(--color-lab-muted)] mt-0.5">{subtitle}</p>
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
          className="px-6 pb-6 pt-4 border-t border-[var(--color-lab-border)] text-xs text-[var(--color-lab-muted)]"
        >
          {children}
        </div>
      )}
    </div>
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

  return (
    <div data-testid="impact-developer-mode" className="sortx-profile-fade space-y-5">
      {/* Live Session Calculation Coverage Strip */}
      <div className="p-4 rounded-xl border border-[#244336] bg-[#0b1713]/88 backdrop-blur-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap items-center gap-x-5 gap-y-2.5 text-[11px] font-mono">
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">Items</span>
            <span className="text-[var(--color-lab-ink)] font-semibold tabular-nums">
              {summary.totalItems} recorded
            </span>
          </div>
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">Est. Mass</span>
            <span className="text-[var(--color-lab-ink)] font-semibold tabular-nums">
              ~{formatWeight(summary.totalWeightGrams)}
            </span>
          </div>
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">CO₂e Factor</span>
            <span className="text-[#7de0b1] font-semibold tabular-nums">
              {summary.co2AvoidedKg.modeledCount}/{summary.totalItems} modeled
            </span>
          </div>
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">Energy Factor</span>
            <span className="text-[#79bef0] font-semibold tabular-nums">
              {summary.energySavedKwh.modeledCount}/{summary.totalItems} modeled
            </span>
          </div>
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">Water Factor</span>
            <span className="text-[var(--color-lab-ink)] font-semibold tabular-nums">
              {summary.waterSavedLiters.modeledCount}/{summary.totalItems} modeled
            </span>
          </div>
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">Compost Factor</span>
            <span className="text-[#7de0b1] font-semibold tabular-nums">
              {summary.compostYieldGrams.modeledCount}/{summary.totalItems} modeled
            </span>
          </div>
          <div>
            <span className="text-[var(--color-lab-muted)] block font-sans">CH₄ Factor</span>
            <span className="text-[#e6c886] font-semibold tabular-nums">
              {summary.methanePreventedGrams.modeledCount}/{summary.totalItems} modeled
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="dev-toggle-all-btn"
          onClick={() => setAllSections(!allExpanded)}
          className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--color-lab-border)] bg-[var(--color-lab-surface-elevated)] text-[#9fe5c2] hover:text-white hover:border-[#4c7161] transition-colors whitespace-nowrap shrink-0 self-start lg:self-center cursor-pointer"
        >
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      {/* 1. Methodology Overview & Anti-Double Counting */}
      <DeveloperCard
        id="overview"
        title="How Environmental Impact Metrics Are Calculated"
        subtitle="Estimated vs. physically measured values, separate physical indicators, and anti-double-counting rules."
        icon={<BookOpen className="w-4 h-4" />}
        expanded={openSections.overview}
        onToggle={toggleSection}
        testId="impact-methodology-section"
      >
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1.5">
              <p className="font-semibold text-[var(--color-lab-ink)]">
                Estimated vs. Physically Measured Values
              </p>
              <p className="leading-relaxed">
                Only the <strong className="text-[var(--color-lab-ink)]">sorted item count</strong>{' '}
                is directly recorded during your session. Item masses use typical single-item
                reference weights (unless you provide custom weights via JSON upload), and all
                environmental savings are{' '}
                <strong className="text-[var(--color-lab-ink)]">modeled estimates</strong> based on
                published lifecycle factors — not physically weighed or metered recovery.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1.5">
              <p className="font-semibold text-[var(--color-lab-ink)]">
                Avoiding Double Counting &amp; Unavailable Factors
              </p>
              <p className="leading-relaxed">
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

          <p className="flex items-start gap-2 text-[11px] text-[var(--color-lab-muted)] px-1">
            <Info className="w-3.5 h-3.5 text-[#52c790] shrink-0 mt-0.5" />
            <span>
              Each metric is tracked separately to avoid double counting: avoided landfill methane
              (CH₄) and manufacturing energy savings are already reflected inside lifecycle CO₂e
              Avoided and should not be summed together.
            </span>
          </p>
        </div>
      </DeveloperCard>

      {/* 2. Calculation Formulas, Mass Estimation & Units */}
      <DeveloperCard
        id="formulas"
        title="Calculation Formulas, Mass Estimation & Methodologies"
        subtitle="Exact equations and conversion constants for CO₂e, energy, water, compost yield, mass, and landfill CH₄."
        icon={<Calculator className="w-4 h-4" />}
        expanded={openSections.formulas}
        onToggle={toggleSection}
      >
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)]">
            <p className="font-semibold text-[var(--color-lab-ink)] mb-1">
              CO₂e Avoided (kg CO₂e)
            </p>
            <p className="font-mono text-[11px] text-[#9bd6b9]">
              mass_kg × WARM_net × (1000 / {SHORT_TON_KG.toFixed(2)})
            </p>
            <p className="mt-1.5 leading-relaxed">
              Net lifecycle GHG reduction (Recycling or Composting minus Landfilling) converted
              from MTCO₂e/short ton to kg CO₂e/kg. Driving comparison uses{' '}
              {EPA_EQUIVALENCY_FACTORS.passengerVehicleKgCo2ePerKm} kg CO₂e/km.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)]">
            <p className="font-semibold text-[var(--color-lab-ink)] mb-1">
              Primary Energy Saved (kWh)
            </p>
            <p className="font-mono text-[11px] text-[#79bef0]">
              mass_kg × WARM_MMBtu × ({MMBTU_TO_KWH.toFixed(2)} / {SHORT_TON_KG.toFixed(2)})
            </p>
            <p className="mt-1.5 leading-relaxed">
              Primary thermal energy offset vs. virgin manufacturing (MMBtu/short ton → kWh/kg).
              Aerobic composting has no net energy saving. Phone comparison uses{' '}
              {EPA_EQUIVALENCY_FACTORS.smartphoneChargeKwh} kWh/charge (U.S. DOE).
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)]">
            <p className="font-semibold text-[var(--color-lab-ink)] mb-1">
              Water Preserved (L)
            </p>
            <p className="font-mono text-[11px] text-[var(--color-lab-ink)]">
              mass_kg × W_material (L/kg)
            </p>
            <p className="mt-1.5 leading-relaxed">
              Applied only where process-water LCA factors are documented: paper (26.5 L/kg),
              rigid plastics PET/HDPE/PP (5.7 L/kg), and glass (1.3 L/kg). Excludes household
              rinsing water; unavailable for metals, organics, sanitary, and special waste.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)]">
            <p className="font-semibold text-[var(--color-lab-ink)] mb-1">
              Compost Yield (g or kg)
            </p>
            <p className="font-mono text-[11px] text-[#9bd6b9]">wet_mass_g × yield_ratio</p>
            <p className="mt-1.5 leading-relaxed">
              Finished aerobic compost retains 30%–50% of wet feedstock mass after moisture
              evaporation and microbial CO₂ respiration (modeled conservatively at 35% for food
              organics and 40% for yard leaves).
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)]">
            <p className="font-semibold text-[var(--color-lab-ink)] mb-1">
              Mass Estimation Methodology (g / kg)
            </p>
            <p className="font-mono text-[11px] text-[#9bd6b9]">mass_kg = item_weight_g / 1000</p>
            <p className="mt-1.5 leading-relaxed">
              Catalog items use typical single-item reference weights in grams. Batch JSON uploads
              may override weights with custom gram values. No mass is extrapolated beyond recorded
              session items.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)]">
            <p className="font-semibold text-[var(--color-lab-ink)] mb-1">
              Landfill Methane Prevented (g CH₄)
            </p>
            <p className="font-mono text-[11px] text-[#e6c886]">
              mass_kg × 1000 × DOC × DOCf ({IPCC_CH4_DEFAULTS.docf}) × MCF ({IPCC_CH4_DEFAULTS.mcf}) × F ({IPCC_CH4_DEFAULTS.f}) × (16 / 12)
            </p>
            <p className="mt-1.5 leading-relaxed">
              IPCC 2006 Vol. 5 Tier 1 stoichiometric methane potential for diverting biodegradable
              waste from unmanaged deep municipal dumpsites (&gt;5 m, no landfill gas capture, OX =
              0). Uses wet-weight DOC defaults: 15% food waste, 20% yard waste, 40%
              paper/cardboard; 0% for inert plastics, metals, glass, and mineral eggshells. Reported
              separately — do not add to CO₂e Avoided.
            </p>
          </div>
        </div>
      </DeveloperCard>

      {/* 3. Emission & Material-Specific Factor Table */}
      <DeveloperCard
        id="factors"
        title="Emission Factors & Reference Values (Per 1 kg Segregated)"
        subtitle="Complete material profile matrix used directly by calculateItemImpact() and calculateImpactSummary()."
        icon={<Table2 className="w-4 h-4" />}
        expanded={openSections.factors}
        onToggle={toggleSection}
      >
        <div className="space-y-3">
          <p className="text-[11px] text-[var(--color-lab-muted)] leading-relaxed">
            Cells marked <strong className="text-[var(--color-lab-ink)]">Unavailable</strong> or{' '}
            <strong className="text-[var(--color-lab-ink)]">N/A</strong> reflect non-eligible waste
            streams, missing published material-specific factors, or insufficient material subtype
            detail—see each row&apos;s Basis &amp; Assumptions note.
          </p>
          <div className="overflow-x-auto rounded-lg border border-[var(--color-lab-border)]">
            <table className="w-full text-left border-collapse min-w-[880px]">
              <thead>
                <tr className="border-b border-[var(--color-lab-border)] bg-[#0b1310] text-[11px] font-medium text-[var(--color-lab-muted)]">
                  <th className="py-2.5 px-3.5 min-w-[170px]">Material Profile</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">CO₂e (kg/kg)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Energy (kWh/kg)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Water (L/kg)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Compost</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">CH₄ (g/kg)</th>
                  <th className="py-2.5 px-3.5 min-w-[300px]">Basis &amp; Assumptions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-lab-border)] text-[11px]">
                {METHODOLOGY_FACTOR_LIST.map((factor) => (
                  <tr key={factor.id} className="bg-[#0e1814]/60 align-top">
                    <td className="py-2.5 px-3.5 font-medium text-[var(--color-lab-ink)]">
                      {factor.label}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#7de0b1]">
                      {formatFactorCell(factor.co2AvoidedKgPerKg, 3)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#79bef0]">
                      {formatFactorCell(factor.energySavedKwhPerKg, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[var(--color-lab-ink)]">
                      {formatFactorCell(factor.waterSavedLitersPerKg, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#7de0b1]">
                      {factor.compostYieldRatio !== null
                        ? `${Math.round(factor.compostYieldRatio * 100)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#e6c886]">
                      {formatFactorCell(factor.methanePreventedGramsPerKg, 1)}
                    </td>
                    <td className="py-2.5 px-3.5 text-[var(--color-lab-muted)] leading-relaxed min-w-[300px]">
                      {factor.methodologyNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </DeveloperCard>

      {/* 4. Assumptions & Limitations */}
      <DeveloperCard
        id="assumptions"
        title="Assumptions, Limitations & Unavailable Categories"
        subtitle="System boundaries, modeling caveats, and why specific waste categories intentionally return null instead of guessed numbers."
        icon={<AlertCircle className="w-4 h-4" />}
        expanded={openSections.assumptions}
        onToggle={toggleSection}
      >
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1">
            <p className="font-semibold text-[#a3b8ad]">No Eligible Waste Data</p>
            <p className="leading-relaxed">
              Sanitary and special/hazardous waste streams are segregated for safety and
              contamination control, not recycled or composted. Compost yield also requires
              eligible wet organic feedstock.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1">
            <p className="font-semibold text-[#e0be78]">Missing Calculation Factor</p>
            <p className="leading-relaxed">
              Composite multi-layer cartons, LDPE film, and non-standardized aluminum smelter water
              savings omit verified factors in published datasets, so those metrics are kept null
              rather than approximated.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1">
            <p className="font-semibold text-[#79bef0]">Insufficient Information</p>
            <p className="leading-relaxed">
              Custom or unspecified items lacking a confirmed resin/material subtype do not receive
              generic proxy numbers until material details are known.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1">
            <p className="font-semibold text-[var(--color-lab-ink)]">Landfill CH₄ Boundary</p>
            <p className="leading-relaxed">
              Methane potential assumes unmanaged deep municipal dumpsites (&gt;5 m) with MCF ={' '}
              {IPCC_CH4_DEFAULTS.mcf}, DOCf = {IPCC_CH4_DEFAULTS.docf}, F = {IPCC_CH4_DEFAULTS.f},
              and OX = 0 (no landfill gas capture). Sites with gas capture yield lower actual CH₄.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1">
            <p className="font-semibold text-[var(--color-lab-ink)]">Process Water Scope</p>
            <p className="leading-relaxed">
              Water savings cover industrial virgin-vs-recycled process water for paper, rigid
              plastics (PET/HDPE/PP), and glass only; household rinsing water is excluded.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] space-y-1">
            <p className="font-semibold text-[var(--color-lab-ink)]">Composting Energy</p>
            <p className="leading-relaxed">
              Aerobic composting does not report a net manufacturing energy saving, and yard leaves
              are site-dependent for net CO₂e due to modeled lignin carbon storage.
            </p>
          </div>
        </div>
      </DeveloperCard>

      {/* 5. Data Sources & References */}
      <DeveloperCard
        id="sources"
        title="Credible Data Sources & References"
        subtitle="Published lifecycle inventories, IPCC guidelines, and DOE/EPA conversion references backing the factors."
        icon={<Database className="w-4 h-4" />}
        expanded={openSections.sources}
        onToggle={toggleSection}
      >
        <div className="grid md:grid-cols-2 gap-3">
          {SCIENTIFIC_SOURCES.map((source) => (
            <div
              key={source.id}
              className="p-3.5 rounded-lg bg-[#0d1713] border border-[var(--color-lab-border)] flex flex-col justify-between gap-2"
            >
              <div>
                <p className="font-semibold text-[var(--color-lab-ink)]">{source.title}</p>
                <p className="text-[11px] text-[#7de0b1] mt-0.5">{source.organization}</p>
                <p className="mt-1.5 leading-relaxed">{source.scope}</p>
              </div>
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#79bef0] hover:text-[#a6d4f7] transition-colors w-fit"
              >
                <span>{source.url.replace(/^https?:\/\//, '')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </DeveloperCard>

      {/* 6. Detailed Per-Item Environmental Ledger */}
      <DeveloperCard
        id="ledger"
        title="Detailed Item Segregation Ledger"
        subtitle="Per-item material factor profile, estimated mass, modeled CO₂e, unavailability reasons, and preparation tips."
        icon={<ListChecks className="w-4 h-4" />}
        expanded={openSections.ledger}
        onToggle={toggleSection}
      >
        {hasSortedItems ? (
          <div className="overflow-x-auto rounded-lg border border-[var(--color-lab-border)]">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[var(--color-lab-border)] bg-[#101915] text-[11px] font-medium text-[var(--color-lab-muted)]">
                  <th className="py-3 px-5">Item Name</th>
                  <th className="py-3 px-4">Bin Routed</th>
                  <th className="py-3 px-4">Stream &amp; Profile</th>
                  <th className="py-3 px-4 text-right">Est. Weight</th>
                  <th className="py-3 px-4 text-right">Est. CO₂e Avoided</th>
                  <th className="py-3 px-5">Recovery Pathway &amp; Tip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-lab-border)] text-xs">
                {summary.itemImpacts
                  .slice()
                  .reverse()
                  .map(({ item, impact }) => {
                    const meta = BIN_META[item.category];
                    const co2Reason = getItemCo2UnavailableReason(item, impact);
                    return (
                      <tr
                        key={`${item.id}-${item.name}`}
                        className="hover:bg-[#192721] transition-colors align-top"
                      >
                        <td className="py-3.5 px-5">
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
                              <p className="font-mono text-[var(--color-lab-muted)]">Unavailable</p>
                              {co2Reason && (
                                <p className="text-[11px] leading-snug text-[var(--color-lab-muted)]">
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
                        <td className="py-3.5 px-5 text-[var(--color-lab-muted)] max-w-sm">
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
          <div className="p-6 rounded-lg border border-dashed border-[var(--color-lab-border)] bg-[#0d1713] text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--color-lab-ink)]">
              No items recorded in this session yet
            </p>
            <p className="text-xs text-[var(--color-lab-muted)] max-w-md mx-auto">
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
  onProfileModeChange,
}: ImpactBreakdownProps) {
  const [internalProfileMode, setInternalProfileMode] = useState<ImpactProfileMode>('user');
  const profileMode = controlledProfileMode ?? internalProfileMode;
  const setProfileMode = (next: ImpactProfileMode) => {
    if (onProfileModeChange) onProfileModeChange(next);
    else setInternalProfileMode(next);
  };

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

  const mobileSwitcher = (
    <div className="sm:hidden">
      <ImpactProfileSwitcher
        value={profileMode}
        onChange={setProfileMode}
        compact
        testIdPrefix="profile-switcher-mobile"
      />
    </div>
  );

  if (sortedItems.length === 0) {
    return (
      <section
        id="impact"
        data-impact-profile={profileMode}
        className="scroll-mt-16 max-w-[1320px] mx-auto px-6 md:px-10 py-14 border-t border-[var(--color-lab-border)] space-y-6"
      >
        <div className="flex items-center justify-between gap-3 sm:hidden">
          <p className="text-xs font-medium tracking-wide text-[#52c790]">
            Environmental Impact Breakdown
          </p>
          {mobileSwitcher}
        </div>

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
            className="sortx-profile-fade rounded-xl border border-dashed border-[var(--color-lab-border)] bg-[var(--color-lab-surface)] px-8 py-14 text-center"
          >
            <p className="text-xs font-medium tracking-wide text-[#52c790] mb-2">
              Environmental Impact Breakdown
            </p>
            <h2 className="text-2xl font-bold text-[var(--color-lab-ink)] mb-3">
              No items sorted yet
            </h2>
            <p className="text-sm text-[var(--color-lab-muted)] max-w-md mx-auto mb-6">
              Search or select any item above to sort it into the Dry, Wet, Sanitary, or Special
              waste bin. Your estimated environmental impact breakdown will appear here.
            </p>
            <button
              type="button"
              onClick={onSortAllRemaining}
              className="px-5 py-2.5 text-sm font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4cc28c] transition-colors cursor-pointer"
            >
              Sort All Items Automatically
            </button>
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
      className="scroll-mt-16 max-w-[1320px] mx-auto px-6 md:px-10 py-14 border-t border-[var(--color-lab-border)] space-y-10"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#52c790] mb-2">
            {isDeveloperMode
              ? 'Developer Mode · Technical Breakdown'
              : 'Environmental Impact Breakdown'}
          </p>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-lab-ink)]">
            {isDeveloperMode
              ? `Technical Impact Methodology across ${summary.totalItems} ${
                  summary.totalItems === 1 ? 'sorted item' : 'sorted items'
                }`
              : `Estimated Environmental Impact across ${summary.totalItems} ${
                  summary.totalItems === 1 ? 'sorted item' : 'sorted items'
                }`}
          </h2>
          <p className="text-xs text-[var(--color-lab-muted)] mt-2 max-w-2xl">
            {isDeveloperMode
              ? 'Detailed calculation equations, emission factors, assumptions, verified sources, and per-item segregation ledger derived from the live session data.'
              : 'Simple visual summary based on typical single-item reference weights across your sorted session.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {mobileSwitcher}
          {hasRemaining && (
            <button
              type="button"
              onClick={onSortAllRemaining}
              className="px-4 py-2 text-xs font-semibold bg-[#1d2e27] border border-[var(--color-lab-border)] text-[var(--color-lab-ink)] rounded-lg hover:bg-[#273d34] transition-colors whitespace-nowrap cursor-pointer"
            >
              Sort Remaining
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 text-xs font-semibold bg-[var(--color-lab-surface-elevated)] border border-[var(--color-lab-border)] text-[var(--color-lab-ink)] rounded-lg hover:border-[#4c7161] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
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
        <div data-testid="impact-user-mode" className="sortx-profile-fade space-y-10">
          {/* Top 6 Separate KPIs (Estimated Mass + 5 Separate Environmental Metrics) */}
          <div
            data-testid="impact-kpi-grid"
            className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4"
          >
            {/* 1. Estimated Mass Segregated */}
            <div
              data-testid="kpi-mass"
              className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]"
            >
              <p className="text-xs text-[var(--color-lab-muted)] mb-1">Est. Mass Segregated</p>
              <p className="font-mono text-2xl font-semibold text-[var(--color-lab-ink)] tabular-nums">
                ~{formatWeight(summary.totalWeightGrams)}
              </p>
              <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
                {summary.totalItems} counted · ref. weights
              </p>
            </div>

            {/* 2. CO2e Avoided */}
            <div
              data-testid="kpi-co2"
              className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]"
            >
              <p className="text-xs text-[var(--color-lab-muted)] mb-1">Est. CO₂e Avoided</p>
              {summary.co2AvoidedKg.value !== null ? (
                <>
                  <p className="font-mono text-2xl font-semibold text-[#52c790] tabular-nums">
                    ~{summary.co2AvoidedKg.value.toFixed(2)} kg
                  </p>
                  <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
                    ≈ {summary.kmDrivingAvoided} km car · {summary.co2AvoidedKg.modeledCount}/
                    {summary.totalItems} modeled
                  </p>
                </>
              ) : (
                summary.co2AvoidedKg.unavailableReason && (
                  <UnavailableMetricBlock reason={summary.co2AvoidedKg.unavailableReason} />
                )
              )}
            </div>

            {/* 3. Primary Energy Saved */}
            <div
              data-testid="kpi-energy"
              className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]"
            >
              <p className="text-xs text-[var(--color-lab-muted)] mb-1">Est. Energy Saved</p>
              {summary.energySavedKwh.value !== null ? (
                <>
                  <p className="font-mono text-2xl font-semibold text-[#56a8e2] tabular-nums">
                    ~{summary.energySavedKwh.value.toFixed(2)} kWh
                  </p>
                  <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
                    ≈ {summary.smartphoneChargesEquivalent} phone charges ·{' '}
                    {summary.energySavedKwh.modeledCount}/{summary.totalItems} modeled
                  </p>
                </>
              ) : (
                summary.energySavedKwh.unavailableReason && (
                  <UnavailableMetricBlock reason={summary.energySavedKwh.unavailableReason} />
                )
              )}
            </div>

            {/* 4. Water Preserved */}
            <div
              data-testid="kpi-water"
              className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]"
            >
              <p className="text-xs text-[var(--color-lab-muted)] mb-1">Est. Water Preserved</p>
              {summary.waterSavedLiters.value !== null ? (
                <>
                  <p className="font-mono text-2xl font-semibold text-[var(--color-lab-ink)] tabular-nums">
                    ~{summary.waterSavedLiters.value.toFixed(1)} L
                  </p>
                  <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
                    vs. virgin mfg · {summary.waterSavedLiters.modeledCount}/{summary.totalItems}{' '}
                    modeled
                  </p>
                </>
              ) : (
                summary.waterSavedLiters.unavailableReason && (
                  <UnavailableMetricBlock reason={summary.waterSavedLiters.unavailableReason} />
                )
              )}
            </div>

            {/* 5. Compost Yield */}
            <div
              data-testid="kpi-compost"
              className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]"
            >
              <p className="text-xs text-[var(--color-lab-muted)] mb-1">Est. Compost Yield</p>
              {summary.compostYieldGrams.value !== null ? (
                <>
                  <p className="font-mono text-2xl font-semibold text-[#52c790] tabular-nums">
                    ~{formatWeight(summary.compostYieldGrams.value)}
                  </p>
                  <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
                    Soil humus · {summary.compostYieldGrams.modeledCount}/{summary.totalItems}{' '}
                    modeled
                  </p>
                </>
              ) : (
                summary.compostYieldGrams.unavailableReason && (
                  <UnavailableMetricBlock reason={summary.compostYieldGrams.unavailableReason} />
                )
              )}
            </div>

            {/* 6. Methane Prevented */}
            <div
              data-testid="kpi-methane"
              className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]"
            >
              <p className="text-xs text-[var(--color-lab-muted)] mb-1">Est. Methane Prevented</p>
              {summary.methanePreventedGrams.value !== null ? (
                <>
                  <p className="font-mono text-2xl font-semibold text-[#d9b56c] tabular-nums">
                    {summary.methanePreventedGrams.value > 0
                      ? `~${summary.methanePreventedGrams.value.toFixed(1)} g`
                      : '0.0 g'}
                  </p>
                  <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
                    {summary.methanePreventedGrams.value > 0
                      ? `CH₄ gas · reflected in CO₂e`
                      : `Non-biodegradable · 0 landfill CH₄`}
                  </p>
                </>
              ) : (
                summary.methanePreventedGrams.unavailableReason && (
                  <UnavailableMetricBlock reason={summary.methanePreventedGrams.unavailableReason} />
                )
              )}
            </div>
          </div>

          {/* 4-Bin Stream Balance + Material Sub-stream Breakdown */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-6 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)] flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--color-lab-ink)] mb-1">
                  4-Bin Stream Balance
                </h3>
                <p className="text-xs text-[var(--color-lab-muted)] mb-6">
                  Recorded item counts and estimated mass routed across Blue, Green, Red, and Black
                  bins.
                </p>

                {/* Stacked 4-Segment Accessible Split Bar */}
                <div className="w-full h-4 rounded-full overflow-hidden flex bg-[#0b1210] border border-[var(--color-lab-border)] mb-6">
                  <div
                    className="h-full bg-[#3f94d1] transition-all duration-500"
                    style={{ width: `${summary.drySharePercent}%` }}
                    aria-label={`Dry Waste ${summary.drySharePercent}%`}
                  />
                  <div
                    className="h-full bg-[#3ab87d] transition-all duration-500"
                    style={{ width: `${summary.wetSharePercent}%` }}
                    aria-label={`Wet Waste ${summary.wetSharePercent}%`}
                  />
                  <div
                    className="h-full bg-[#e35458] transition-all duration-500"
                    style={{ width: `${summary.sanitarySharePercent}%` }}
                    aria-label={`Sanitary Waste ${summary.sanitarySharePercent}%`}
                  />
                  <div
                    className="h-full bg-[#8f99a3] transition-all duration-500"
                    style={{ width: `${summary.specialSharePercent}%` }}
                    aria-label={`Special Waste ${summary.specialSharePercent}%`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="p-3.5 rounded-lg bg-[#10202b] border border-[#234861]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#79bef0] mb-1">
                      <Recycle className="w-3.5 h-3.5" />
                      <span>Dry (Blue)</span>
                    </div>
                    <p className="font-mono text-lg font-semibold text-white tabular-nums">
                      {summary.dryCount}{' '}
                      <span className="text-xs font-normal text-[#9bc3df]">
                        ({summary.drySharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#9bc3df] mt-0.5 tabular-nums">
                      Est. {formatWeight(summary.dryWeightGrams)}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-[#0f241b] border border-[#224f3c]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#6de0aa] mb-1">
                      <Leaf className="w-3.5 h-3.5" />
                      <span>Wet (Green)</span>
                    </div>
                    <p className="font-mono text-lg font-semibold text-white tabular-nums">
                      {summary.wetCount}{' '}
                      <span className="text-xs font-normal text-[#9bd6b9]">
                        ({summary.wetSharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#9bd6b9] mt-0.5 tabular-nums">
                      Est. {formatWeight(summary.wetWeightGrams)}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-[#291315] border border-[#5e2328]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#f28588] mb-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Sanitary (Red)</span>
                    </div>
                    <p className="font-mono text-lg font-semibold text-white tabular-nums">
                      {summary.sanitaryCount}{' '}
                      <span className="text-xs font-normal text-[#f2b8ba]">
                        ({summary.sanitarySharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#f2b8ba] mt-0.5 tabular-nums">
                      Est. {formatWeight(summary.sanitaryWeightGrams)}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-[#171a1d] border border-[#394047]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#cfd7df] mb-1">
                      <Shield className="w-3.5 h-3.5" />
                      <span>Special (Black)</span>
                    </div>
                    <p className="font-mono text-lg font-semibold text-white tabular-nums">
                      {summary.specialCount}{' '}
                      <span className="text-xs font-normal text-[#a8b4bf]">
                        ({summary.specialSharePercent}%)
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#a8b4bf] mt-0.5 tabular-nums">
                      Est. {formatWeight(summary.specialWeightGrams)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
              <h3 className="text-base font-bold text-[var(--color-lab-ink)] mb-1">
                Material Stream Weight Breakdown
              </h3>
              <p className="text-xs text-[var(--color-lab-muted)] mb-5">
                Sorted items grouped by material stream with estimated mass and modeled CO₂e where
                documented factors exist.
              </p>

              <div className="space-y-4">
                {summary.streams.map((row) => {
                  const pct = Math.max(4, Math.round((row.weightGrams / maxStreamWeight) * 100));
                  const meta = BIN_META[row.category];
                  const co2Label =
                    row.co2AvoidedKg !== null
                      ? row.co2ModeledCount < row.count
                        ? `~${row.co2AvoidedKg.toFixed(2)} kg CO₂e (${row.co2ModeledCount}/${row.count} modeled)`
                        : `~${row.co2AvoidedKg.toFixed(2)} kg CO₂e`
                      : 'CO₂e unavailable';

                  return (
                    <div key={row.stream}>
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-medium text-[var(--color-lab-ink)]">
                          {row.stream}{' '}
                          <span className="text-[var(--color-lab-muted)] font-normal">
                            · {row.count} {row.count === 1 ? 'item' : 'items'}
                          </span>
                        </span>
                        <span className="font-mono text-[var(--color-lab-muted)] tabular-nums text-right">
                          Est. {formatWeight(row.weightGrams)} · {co2Label}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#0b1210] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: meta.accentCss }}
                        />
                      </div>
                      {row.co2AvoidedKg === null && row.co2UnavailableReason && (
                        <p
                          data-unavailable-reason={row.co2UnavailableReason.kind}
                          className="text-[11px] text-[var(--color-lab-muted)] mt-1.5 leading-snug"
                        >
                          <span
                            className="font-semibold"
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
