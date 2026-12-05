import { describe, expect, it } from 'vitest';
import {
  MAX_PARALLEL,
  MAX_SERIES,
  PackInputError,
  compareResults,
  computePack,
  formatNumber,
  roundTo,
  suggestConfig,
  tryComputePack,
  validateCell,
  validateConfig,
  type Cell,
  type PackConfig,
} from './pack';
import { CELL_PRESETS, getPreset } from './presets';

const pouch = getPreset('pouch-nmc')!.cell;
const lfp = getPreset('prismatic-lfp')!.cell;
const cyl = getPreset('cyl-21700-nmc')!.cell;

const cfg = (series: number, parallel: number, extra: Partial<PackConfig> = {}): PackConfig => ({
  series,
  parallel,
  socWindowPct: 90,
  cellToPackRatio: 0.65,
  ...extra,
});

describe('presets', () => {
  it('has the three generic cells with valid values', () => {
    expect(CELL_PRESETS).toHaveLength(3);
    for (const p of CELL_PRESETS) expect(validateCell(p.cell)).toEqual([]);
  });
});

describe('Pouch NMC 96S 2P', () => {
  const r = computePack(pouch, cfg(96, 2));

  it('voltages', () => {
    expect(roundTo(r.nominalV, 1)).toBe(350.4);
    expect(roundTo(r.maxV, 1)).toBe(403.2);
    expect(roundTo(r.minV, 1)).toBe(268.8);
  });
  it('capacity and energy', () => {
    expect(roundTo(r.capacityAh, 1)).toBe(120);
    expect(roundTo(r.totalEnergyKWh, 2)).toBe(42.05);
    expect(r.usableEnergyKWh).toBeCloseTo(42.048 * 0.9, 9);
  });
  it('resistance, current and cell count', () => {
    expect(roundTo(r.resistanceMilliOhm, 1)).toBe(57.6);
    expect(r.maxContinuousCurrentA).toBe(240);
    expect(r.cellCount).toBe(192);
  });
  it('load defaults to max continuous current', () => {
    expect(r.loadCurrentA).toBe(240);
    expect(r.voltageSagV).toBeCloseTo(240 * 0.0576, 9); // 13.824 V
    expect(r.terminalV).toBeCloseTo(350.4 - 13.824, 9);
    expect(r.powerKW).toBeCloseTo(((350.4 - 13.824) * 240) / 1000, 9);
    expect(r.heatLossKW).toBeCloseTo((240 * 240 * 0.0576) / 1000, 9);
    expect(r.warnings).toEqual([]);
  });
  it('mass and energy density', () => {
    expect(r.cellMassKg).toBeCloseTo(163.2, 9);
    expect(r.packMassKg).toBeCloseTo(163.2 / 0.65, 9);
    expect(r.energyDensityWhPerKg).toBeCloseTo(42048 / (163.2 / 0.65), 9);
  });
});

describe('Prismatic LFP 110S 1P', () => {
  const r = computePack(lfp, cfg(110, 1));
  it('matches the expected figures', () => {
    expect(roundTo(r.nominalV, 1)).toBe(352);
    expect(roundTo(r.capacityAh, 1)).toBe(100);
    expect(roundTo(r.totalEnergyKWh, 2)).toBe(35.2);
    expect(r.cellCount).toBe(110);
  });
});

describe('custom load current', () => {
  it('uses the given load and computes sag, power and heat', () => {
    const r = computePack(pouch, cfg(96, 2, { loadCurrentA: 100 }));
    expect(r.loadCurrentA).toBe(100);
    expect(r.voltageSagV).toBeCloseTo(5.76, 9);
    expect(r.heatLossKW).toBeCloseTo(0.576, 9);
  });
  it('zero load gives zero sag and power', () => {
    const r = computePack(pouch, cfg(96, 2, { loadCurrentA: 0 }));
    expect(r.voltageSagV).toBe(0);
    expect(r.powerKW).toBe(0);
    expect(r.terminalV).toBeCloseTo(350.4, 9);
  });
  it('warns when load is above max continuous current', () => {
    const r = computePack(pouch, cfg(96, 2, { loadCurrentA: 500 }));
    expect(r.warnings.some((w) => w.includes('max continuous'))).toBe(true);
  });
  it('warns when the voltage would collapse', () => {
    const r = computePack(cyl, cfg(1, 1, { loadCurrentA: 1000 }));
    expect(r.terminalV).toBeLessThanOrEqual(0);
    expect(r.warnings.some((w) => w.includes('collapse'))).toBe(true);
  });
});

describe('weak cell', () => {
  it('80% capacity in 96S 2P pouch pack limits capacity to 108 Ah', () => {
    const r = computePack(pouch, cfg(96, 2), { capacityPct: 80, resistancePct: 100 });
    expect(roundTo(r.capacityAh, 1)).toBe(108);
    expect(roundTo(r.resistanceMilliOhm, 6)).toBe(57.6);
  });
  it('raised resistance adds to the pack resistance as a parallel combination', () => {
    const r = computePack(pouch, cfg(96, 2), { capacityPct: 80, resistancePct: 150 });
    // weak group: 1 / (1/1.2 + 1/1.8) = 0.72 mOhm ; normal group 0.6 mOhm
    expect(r.resistanceMilliOhm).toBeCloseTo(95 * 0.6 + 0.72, 9);
    expect(r.totalEnergyKWh).toBeCloseTo((350.4 * 108) / 1000, 9);
  });
  it('in a 1P pack the weak cell is the whole group', () => {
    const r = computePack(pouch, cfg(10, 1), { capacityPct: 50, resistancePct: 200 });
    expect(r.capacityAh).toBeCloseTo(30, 9);
    expect(r.resistanceMilliOhm).toBeCloseTo(9 * 1.2 + 2.4, 9);
  });
  it('100% / 100% is the same as no weak cell', () => {
    const a = computePack(pouch, cfg(96, 2));
    const b = computePack(pouch, cfg(96, 2), { capacityPct: 100, resistancePct: 100 });
    expect(b.capacityAh).toBeCloseTo(a.capacityAh, 9);
    expect(b.resistanceMilliOhm).toBeCloseTo(a.resistanceMilliOhm, 9);
  });
  it('rejects bad weak-cell inputs', () => {
    const res = tryComputePack(pouch, cfg(4, 2), { capacityPct: 0, resistancePct: 150, group: 9 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.map((e) => e.field)).toEqual(
        expect.arrayContaining(['weakCapacityPct', 'weakGroup']),
      );
    }
  });
});

describe('edge cases', () => {
  it('S = 1 and P = 1 works', () => {
    const r = computePack(cyl, cfg(1, 1));
    expect(r.nominalV).toBe(3.6);
    expect(r.capacityAh).toBe(5);
    expect(r.resistanceMilliOhm).toBe(25);
    expect(r.cellCount).toBe(1);
  });

  it.each([
    ['series', 0],
    ['series', -3],
    ['series', 2.5],
    ['parallel', 0],
    ['parallel', -1],
    ['socWindowPct', 0],
    ['socWindowPct', 120],
    ['cellToPackRatio', 0],
    ['cellToPackRatio', -0.5],
    ['loadCurrentA', -10],
  ] as const)('rejects %s = %s with a clear message', (field, value) => {
    const errors = validateConfig({ ...cfg(10, 2), [field]: value });
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe(field);
    expect(errors[0].message).toMatch(/must|at most/);
  });

  it.each(['nominalV', 'maxV', 'minV', 'capacityAh', 'massKg', 'resistanceMilliOhm', 'maxCurrentA'] as const)(
    'rejects zero or negative cell %s',
    (field) => {
      for (const v of [0, -1]) {
        const errors = validateCell({ ...pouch, [field]: v } as Cell);
        expect(errors.some((e) => e.field === field && /greater than 0/.test(e.message))).toBe(true);
      }
    },
  );

  it('rejects NaN with a clear message', () => {
    const errors = validateCell({ ...pouch, capacityAh: Number.NaN });
    expect(errors[0].message).toBe('Capacity must be a number.');
  });

  it('rejects inconsistent voltages', () => {
    expect(validateCell({ ...pouch, maxV: 3 })[0].field).toBe('maxV');
    expect(validateCell({ ...pouch, minV: 3.9 })[0].field).toBe('minV');
  });

  it('computePack throws PackInputError with the messages', () => {
    expect(() => computePack(pouch, cfg(0, 2))).toThrow(PackInputError);
    expect(() => computePack(pouch, cfg(0, 2))).toThrow('Cells in series (S) must be at least 1.');
  });

  it('rejects S and P above the limits', () => {
    expect(validateConfig(cfg(MAX_SERIES + 1, 1))[0].message).toMatch(/at most/);
    expect(validateConfig(cfg(1, MAX_PARALLEL + 1))[0].message).toMatch(/at most/);
  });

  it('very large packs compute instantly', () => {
    const t0 = performance.now();
    for (let i = 0; i < 10_000; i++) {
      computePack(cyl, cfg(MAX_SERIES, MAX_PARALLEL), { capacityPct: 80, resistancePct: 150, group: 500, row: 500 });
    }
    const r = computePack(cyl, cfg(MAX_SERIES, MAX_PARALLEL));
    expect(r.cellCount).toBe(1_000_000);
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});

describe('target mode', () => {
  it('suggests 96S for 350 V with pouch cells', () => {
    const res = suggestConfig(pouch, 350, 42);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.suggestion.series).toBe(96);
      expect(res.suggestion.parallel).toBe(2);
    }
  });

  it('is always within one cell step of the target', () => {
    // Deterministic pseudo-random targets across all presets.
    let seed = 12345;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (const { cell } of CELL_PRESETS) {
      for (let i = 0; i < 500; i++) {
        const v = 10 + rand() * 900;
        const e = 0.5 + rand() * 150;
        const res = suggestConfig(cell, v, e);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        const s = res.suggestion;
        if (s.clamped) {
          // Only when the target needs more than MAX_SERIES / MAX_PARALLEL.
          expect(s.series === MAX_SERIES || s.parallel === MAX_PARALLEL).toBe(true);
          continue;
        }
        expect(Math.abs(s.voltageDiffV)).toBeLessThanOrEqual(s.voltageStepV + 1e-9);
        expect(Math.abs(s.energyDiffKWh)).toBeLessThanOrEqual(s.energyStepKWh + 1e-9);
        // The figures match a full computePack.
        const r = computePack(cell, cfg(s.series, s.parallel));
        expect(r.nominalV).toBeCloseTo(s.nominalV, 9);
        expect(r.totalEnergyKWh).toBeCloseTo(s.totalEnergyKWh, 9);
      }
    }
  });

  it('reports clamping when the target needs more than the allowed P', () => {
    const res = suggestConfig(cyl, 10, 150);
    expect(res.ok && res.suggestion.clamped && res.suggestion.parallel === MAX_PARALLEL).toBe(true);
  });

  it('clamps tiny targets to 1S 1P', () => {
    const res = suggestConfig(lfp, 1, 0.01);
    expect(res.ok && res.suggestion.series === 1 && res.suggestion.parallel === 1).toBe(true);
  });

  it('rejects zero or negative targets', () => {
    const res = suggestConfig(lfp, 0, -5);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.map((e) => e.field)).toEqual(['targetV', 'targetKWh']);
  });
});

describe('compare', () => {
  it('marks the better value per row', () => {
    const a = computePack(pouch, cfg(96, 2));
    const b = computePack(lfp, cfg(110, 1));
    const rows = compareResults(a, b);
    const row = (k: string) => rows.find((r) => r.key === k)!;
    expect(row('totalEnergyKWh').better).toBe('a');
    expect(row('packMassKg').better).toBe('a'); // 163.2 kg of cells vs 220 kg
    expect(row('resistanceMilliOhm').better).toBe('b'); // 55.0 mOhm vs 57.6 mOhm
    expect(row('nominalV').better).toBe('none');
  });
  it('ties when equal', () => {
    const a = computePack(pouch, cfg(96, 2));
    expect(compareResults(a, a).every((r) => r.better === 'tie' || r.better === 'none')).toBe(true);
  });
});

describe('formatting', () => {
  it('rounds and adds separators', () => {
    expect(formatNumber(42.048, 2)).toBe('42.05');
    expect(formatNumber(4416, 0)).toBe('4,416');
    expect(formatNumber(-0.0001, 2)).toBe('0.00');
    expect(formatNumber(Number.NaN, 1)).toBe('–');
  });
  it('roundTo handles halves', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(350.4, 1)).toBe(350.4);
  });
});
