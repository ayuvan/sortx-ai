import test from 'node:test';
import assert from 'node:assert/strict';
import { computeImpactBarMetrics, computeScrollProgress } from './landingMetrics';

test('computeScrollProgress clamps cleanly between 0 and 1', () => {
  assert.equal(computeScrollProgress(0, 3000, 900), 0);
  assert.equal(computeScrollProgress(-50, 3000, 900), 0);
  assert.equal(computeScrollProgress(1050, 3000, 900), 0.5);
  assert.equal(computeScrollProgress(2100, 3000, 900), 1);
  assert.equal(computeScrollProgress(2500, 3000, 900), 1);
  assert.equal(computeScrollProgress(100, 800, 900), 0);
});

test('computeImpactBarMetrics preserves landfill-vs-recovery contrast and CO2 ordering', () => {
  const rows = [
    { landfillDays: 450 * 365, recoveryDays: 42, co2SavedKgPerKg: 1.17 },
    { landfillDays: 200 * 365, recoveryDays: 60, co2SavedKgPerKg: 9.5 },
    { landfillDays: 60, recoveryDays: 28, co2SavedKgPerKg: 3.0 },
    { landfillDays: 120, recoveryDays: 35, co2SavedKgPerKg: 0.8 },
  ];

  const metrics = computeImpactBarMetrics(rows);
  assert.equal(metrics.length, 4);

  // 450 years is the maximum landfill persistence (100%)
  assert.equal(metrics[0].landfillBarPct, 100);
  // Every row's closed-loop recovery bar is clearly shorter than its landfill bar
  for (const m of metrics) {
    assert.ok(
      m.recoveryBarPct < m.landfillBarPct,
      `Expected recovery (${m.recoveryBarPct}) < landfill (${m.landfillBarPct})`
    );
  }
  // Aluminum cans lead CO2 savings at 100%
  assert.equal(metrics[1].co2BarPct, 100);
  assert.ok(metrics[2].co2BarPct > metrics[0].co2BarPct);
  assert.ok(metrics[0].co2BarPct >= metrics[3].co2BarPct);
});
