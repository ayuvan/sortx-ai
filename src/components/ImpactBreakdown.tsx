import { AlertTriangle, Download, Leaf, Recycle, Shield } from 'lucide-react';
import { BIN_META, type WasteCategory, type WasteItem } from '../data/wasteCatalog';
import { calculateImpactSummary, formatWeight } from '../utils/impactMetrics';

interface ImpactBreakdownProps {
  sortedItems: WasteItem[];
  onSortAllRemaining: () => void;
  hasRemaining: boolean;
}

function renderBinIcon(category: WasteCategory, className = 'w-3.5 h-3.5') {
  if (category === 'dry') return <Recycle className={className} />;
  if (category === 'wet') return <Leaf className={className} />;
  if (category === 'sanitary') return <AlertTriangle className={className} />;
  return <Shield className={className} />;
}

export function ImpactBreakdown({
  sortedItems,
  onSortAllRemaining,
  hasRemaining,
}: ImpactBreakdownProps) {
  const summary = calculateImpactSummary(sortedItems);

  const handleExportCsv = () => {
    const header = [
      'Item',
      'Bin',
      'Material Stream',
      'Weight (g)',
      'Confidence (%)',
      'CO2 Saved (kg)',
      'Energy Saved (kWh)',
      'Water Saved (L)',
      'Compost Yield (g)',
      'Methane Prevented (g)',
      'Preparation Tip',
    ];
    const rows = sortedItems.map((i) => [
      `"${i.name.replace(/"/g, '""')}"`,
      BIN_META[i.category]?.label ?? i.category,
      `"${i.stream}"`,
      i.weightGrams,
      i.confidence,
      i.co2SavedKg,
      i.energySavedKwh,
      i.waterSavedLiters,
      i.compostYieldGrams,
      i.methanePreventedGrams,
      `"${i.preparationTip.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'data-dynamos-impact-breakdown.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (sortedItems.length === 0) {
    return (
      <section
        id="impact"
        className="max-w-[1320px] mx-auto px-6 md:px-10 py-14 border-t border-[var(--color-lab-border)]"
      >
        <div className="rounded-xl border border-dashed border-[var(--color-lab-border)] bg-[var(--color-lab-surface)] px-8 py-14 text-center">
          <p className="text-xs font-medium tracking-wide text-[#52c790] mb-2">
            Environmental Impact Breakdown
          </p>
          <h2 className="text-2xl font-bold text-[var(--color-lab-ink)] mb-3">
            No items sorted yet
          </h2>
          <p className="text-sm text-[var(--color-lab-muted)] max-w-md mx-auto mb-6">
            Search or select any item above to watch SORTX scan and throw it into the Dry, Wet, Sanitary, or Special waste bin. Your live recycling metrics and environmental breakdown will appear here.
          </p>
          <button
            type="button"
            onClick={onSortAllRemaining}
            className="px-5 py-2.5 text-sm font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4cc28c] transition-colors cursor-pointer"
          >
            Sort All Items Automatically
          </button>
        </div>
      </section>
    );
  }

  const maxStreamWeight = Math.max(1, ...summary.streams.map((s) => s.weightGrams));

  return (
    <section
      id="impact"
      className="max-w-[1320px] mx-auto px-6 md:px-10 py-14 border-t border-[var(--color-lab-border)] space-y-10"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#52c790] mb-2">
            Environmental Impact Breakdown
          </p>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-lab-ink)]">
            Measured recovery across {summary.totalItems}{' '}
            {summary.totalItems === 1 ? 'sorted item' : 'sorted items'}
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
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

      {/* Top 6 Aggregate KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
          <p className="text-xs text-[var(--color-lab-muted)] mb-1">Mass Diverted</p>
          <p className="font-mono text-2xl font-semibold text-[var(--color-lab-ink)] tabular-nums">
            {formatWeight(summary.totalWeightGrams)}
          </p>
          <p className="text-[11px] text-[var(--color-lab-muted)] mt-1">
            Segregated at source
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
          <p className="text-xs text-[var(--color-lab-muted)] mb-1">CO₂e Avoided</p>
          <p className="font-mono text-2xl font-semibold text-[#52c790] tabular-nums">
            {summary.totalCo2SavedKg.toFixed(2)} kg
          </p>
          <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
            ≈ {summary.kmDrivingAvoided} km car trip
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
          <p className="text-xs text-[var(--color-lab-muted)] mb-1">Energy Saved</p>
          <p className="font-mono text-2xl font-semibold text-[#56a8e2] tabular-nums">
            {summary.totalEnergySavedKwh.toFixed(2)} kWh
          </p>
          <p className="text-[11px] text-[var(--color-lab-muted)] mt-1 tabular-nums">
            ≈ {summary.smartphoneChargesEquivalent} phone charges
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
          <p className="text-xs text-[var(--color-lab-muted)] mb-1">Water Preserved</p>
          <p className="font-mono text-2xl font-semibold text-[var(--color-lab-ink)] tabular-nums">
            {summary.totalWaterSavedLiters.toFixed(1)} L
          </p>
          <p className="text-[11px] text-[var(--color-lab-muted)] mt-1">
            vs virgin manufacturing
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
          <p className="text-xs text-[var(--color-lab-muted)] mb-1">Compost Yield</p>
          <p className="font-mono text-2xl font-semibold text-[#52c790] tabular-nums">
            {formatWeight(summary.totalCompostYieldGrams)}
          </p>
          <p className="text-[11px] text-[var(--color-lab-muted)] mt-1">
            Nutrient-rich soil humus
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--color-lab-surface)] border border-[var(--color-lab-border)]">
          <p className="text-xs text-[var(--color-lab-muted)] mb-1">Methane Prevented</p>
          <p className="font-mono text-2xl font-semibold text-[#d9b56c] tabular-nums">
            {summary.totalMethanePreventedGrams.toFixed(1)} g
          </p>
          <p className="text-[11px] text-[var(--color-lab-muted)] mt-1">
            CH₄ kept from atmosphere
          </p>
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
              Distribution of items routed across Blue, Green, Red, and Black bins.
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
                  {formatWeight(summary.dryWeightGrams)}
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
                  {formatWeight(summary.wetWeightGrams)}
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
                  {formatWeight(summary.sanitaryWeightGrams)}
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
                  {formatWeight(summary.specialWeightGrams)}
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
            Sorted items grouped by material recovery category.
          </p>

          <div className="space-y-4">
            {summary.streams.map((row) => {
              const pct = Math.max(4, Math.round((row.weightGrams / maxStreamWeight) * 100));
              const meta = BIN_META[row.category];
              return (
                <div key={row.stream}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[var(--color-lab-ink)]">
                      {row.stream}{' '}
                      <span className="text-[var(--color-lab-muted)] font-normal">
                        · {row.count} {row.count === 1 ? 'item' : 'items'}
                      </span>
                    </span>
                    <span className="font-mono text-[var(--color-lab-muted)] tabular-nums">
                      {formatWeight(row.weightGrams)} · {row.co2SavedKg.toFixed(2)} kg CO₂e
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#0b1210] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: meta.accentCss }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detailed Per-Item Environmental Ledger */}
      <div className="rounded-xl border border-[var(--color-lab-border)] bg-[var(--color-lab-surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--color-lab-border)] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[var(--color-lab-ink)]">
              Detailed Item Segregation Ledger
            </h3>
            <p className="text-xs text-[var(--color-lab-muted)]">
              Classification, recovery outcomes, and preparation instructions for every sorted item.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[var(--color-lab-border)] bg-[#101915] text-[11px] font-medium text-[var(--color-lab-muted)]">
                <th className="py-3 px-5">Item Name</th>
                <th className="py-3 px-4">Bin Routed</th>
                <th className="py-3 px-4">Stream &amp; Confidence</th>
                <th className="py-3 px-4 text-right">Weight</th>
                <th className="py-3 px-4 text-right">CO₂e Saved</th>
                <th className="py-3 px-5">Recovery Pathway &amp; Tip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-lab-border)] text-xs">
              {sortedItems.slice().reverse().map((item) => {
                const meta = BIN_META[item.category];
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
                      <p className="text-[11px] text-[var(--color-lab-muted)] mt-0.5 font-mono">
                        {item.spectralSignature}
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
                      <p className="font-mono text-[11px] tabular-nums">{item.confidence}% match</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[var(--color-lab-ink)] whitespace-nowrap">
                      {item.weightGrams} g
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#5cd69d] whitespace-nowrap">
                      {item.co2SavedKg.toFixed(3)} kg
                    </td>
                    <td className="py-3.5 px-5 text-[var(--color-lab-muted)] max-w-sm">
                      <p className="text-[var(--color-lab-ink)]">{item.recoveryOutcome}</p>
                      <p className="mt-1">Tip: {item.preparationTip}</p>
                      {item.warning && (
                        <p className="mt-1 text-[#f2a65a] font-medium">Warning: {item.warning}</p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
