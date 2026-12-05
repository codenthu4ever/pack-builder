/**
 * Battery pack calculations.
 *
 * Pure functions only: no UI, no DOM, no storage. Everything here is a
 * simplified model for learning and is not suitable for design decisions.
 *
 * Units used throughout:
 *   voltage V, capacity Ah, energy kWh, resistance milliohm (mOhm),
 *   current A, power kW, mass kg, energy density Wh/kg.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Cell {
  name: string;
  chemistry: string;
  /** Nominal voltage, V */
  nominalV: number;
  /** Maximum (fully charged) voltage, V */
  maxV: number;
  /** Minimum (fully discharged) voltage, V */
  minV: number;
  /** Capacity, Ah */
  capacityAh: number;
  /** Mass, kg */
  massKg: number;
  /** Internal resistance, milliohm */
  resistanceMilliOhm: number;
  /** Maximum continuous current, A */
  maxCurrentA: number;
}

export interface PackConfig {
  /** Cells in series (number of series groups), S */
  series: number;
  /** Cells in parallel in each group, P */
  parallel: number;
  /** Usable state-of-charge window, percent (0-100] */
  socWindowPct: number;
  /** Cell mass as a fraction of pack mass (0-1] */
  cellToPackRatio: number;
  /**
   * Load current, A. Leave undefined or null to use the pack's maximum
   * continuous current.
   */
  loadCurrentA?: number | null;
}

/** One cell whose capacity and resistance differ from the others. */
export interface WeakCell {
  /** Capacity as a percent of a normal cell, e.g. 80 */
  capacityPct: number;
  /** Resistance as a percent of a normal cell, e.g. 150 */
  resistancePct: number;
  /** Series group the cell sits in, 1-based (1..S). Defaults to 1. */
  group?: number;
  /** Position inside the parallel group, 1-based (1..P). Defaults to 1. */
  row?: number;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface PackResult {
  series: number;
  parallel: number;

  nominalV: number;
  maxV: number;
  minV: number;

  capacityAh: number;
  totalEnergyKWh: number;
  usableEnergyKWh: number;

  resistanceMilliOhm: number;
  maxContinuousCurrentA: number;

  /** The load current actually used for the figures below, A */
  loadCurrentA: number;
  /** Voltage drop across the pack resistance at the load current, V */
  voltageSagV: number;
  /** Nominal voltage minus sag, V */
  terminalV: number;
  /** Power delivered to the load, kW */
  powerKW: number;
  /** Heat lost in the pack resistance, kW */
  heatLossKW: number;

  cellCount: number;
  cellMassKg: number;
  packMassKg: number;
  /** Pack-level energy density, Wh/kg (total energy / pack mass) */
  energyDensityWhPerKg: number;

  /** Plain-English notes about the load point (empty when all is fine). */
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

/** Largest S accepted. Keeps inputs sane; the maths itself is O(1). */
export const MAX_SERIES = 1000;
/** Largest P accepted. */
export const MAX_PARALLEL = 1000;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class PackInputError extends Error {
  readonly errors: ValidationError[];
  constructor(errors: ValidationError[]) {
    super(errors.map((e) => e.message).join(' '));
    this.name = 'PackInputError';
    this.errors = errors;
  }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isNum(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function positive(errors: ValidationError[], field: string, label: string, value: unknown) {
  if (!isNum(value)) errors.push({ field, message: `${label} must be a number.` });
  else if (value <= 0) errors.push({ field, message: `${label} must be greater than 0.` });
}

function wholeInRange(
  errors: ValidationError[],
  field: string,
  label: string,
  value: unknown,
  max: number,
) {
  if (!isNum(value)) errors.push({ field, message: `${label} must be a number.` });
  else if (!Number.isInteger(value)) errors.push({ field, message: `${label} must be a whole number.` });
  else if (value < 1) errors.push({ field, message: `${label} must be at least 1.` });
  else if (value > max) errors.push({ field, message: `${label} can be at most ${max}.` });
}

/** Check a cell's fields. Returns an empty list when the cell is valid. */
export function validateCell(cell: Cell): ValidationError[] {
  const errors: ValidationError[] = [];
  positive(errors, 'nominalV', 'Nominal voltage', cell.nominalV);
  positive(errors, 'maxV', 'Max voltage', cell.maxV);
  positive(errors, 'minV', 'Min voltage', cell.minV);
  positive(errors, 'capacityAh', 'Capacity', cell.capacityAh);
  positive(errors, 'massKg', 'Mass', cell.massKg);
  positive(errors, 'resistanceMilliOhm', 'Internal resistance', cell.resistanceMilliOhm);
  positive(errors, 'maxCurrentA', 'Max continuous current', cell.maxCurrentA);

  if (errors.length === 0) {
    if (cell.maxV < cell.nominalV)
      errors.push({ field: 'maxV', message: 'Max voltage must not be below nominal voltage.' });
    if (cell.minV > cell.nominalV)
      errors.push({ field: 'minV', message: 'Min voltage must not be above nominal voltage.' });
  }
  return errors;
}

/** Check the pack configuration. Returns an empty list when valid. */
export function validateConfig(config: PackConfig): ValidationError[] {
  const errors: ValidationError[] = [];
  wholeInRange(errors, 'series', 'Cells in series (S)', config.series, MAX_SERIES);
  wholeInRange(errors, 'parallel', 'Cells in parallel (P)', config.parallel, MAX_PARALLEL);

  if (!isNum(config.socWindowPct)) {
    errors.push({ field: 'socWindowPct', message: 'Usable SOC window must be a number.' });
  } else if (config.socWindowPct <= 0 || config.socWindowPct > 100) {
    errors.push({
      field: 'socWindowPct',
      message: 'Usable SOC window must be more than 0% and at most 100%.',
    });
  }

  if (!isNum(config.cellToPackRatio)) {
    errors.push({ field: 'cellToPackRatio', message: 'Cell-to-pack mass ratio must be a number.' });
  } else if (config.cellToPackRatio <= 0 || config.cellToPackRatio > 1) {
    errors.push({
      field: 'cellToPackRatio',
      message: 'Cell-to-pack mass ratio must be more than 0 and at most 1.',
    });
  }

  const load = config.loadCurrentA;
  if (load !== undefined && load !== null) {
    if (!isNum(load)) errors.push({ field: 'loadCurrentA', message: 'Load current must be a number.' });
    else if (load < 0) errors.push({ field: 'loadCurrentA', message: 'Load current must not be negative.' });
  }
  return errors;
}

/** Check a weak cell against the pack configuration. */
export function validateWeakCell(weak: WeakCell, config: Pick<PackConfig, 'series' | 'parallel'>) {
  const errors: ValidationError[] = [];
  positive(errors, 'weakCapacityPct', 'Weak cell capacity', weak.capacityPct);
  positive(errors, 'weakResistancePct', 'Weak cell resistance', weak.resistancePct);
  if (isNum(weak.capacityPct) && weak.capacityPct > 100)
    errors.push({ field: 'weakCapacityPct', message: 'Weak cell capacity can be at most 100%.' });
  if (isNum(weak.resistancePct) && weak.resistancePct > 0 && weak.resistancePct < 100)
    errors.push({ field: 'weakResistancePct', message: 'Weak cell resistance must be at least 100%.' });
  if (weak.group !== undefined) wholeInRange(errors, 'weakGroup', 'Weak cell group', weak.group, config.series);
  if (weak.row !== undefined) wholeInRange(errors, 'weakRow', 'Weak cell position', weak.row, config.parallel);
  return errors;
}

/** All validation for one calculation, combined. */
export function validateInputs(cell: Cell, config: PackConfig, weak?: WeakCell | null) {
  const errors = [...validateCell(cell), ...validateConfig(config)];
  if (weak && errors.length === 0) errors.push(...validateWeakCell(weak, config));
  return errors;
}

// ---------------------------------------------------------------------------
// Core calculation
// ---------------------------------------------------------------------------

/**
 * Per-group figures. All groups are identical except (optionally) the one
 * holding the weak cell, so this is O(1) no matter how many cells there are.
 */
export interface GroupFigures {
  /** Capacity of a normal parallel group, Ah */
  normalCapacityAh: number;
  /** Resistance of a normal parallel group, mOhm */
  normalResistanceMilliOhm: number;
  /** Capacity of the group with the weak cell, Ah (same as normal when none) */
  weakCapacityAh: number;
  /** Resistance of the group with the weak cell, mOhm */
  weakResistanceMilliOhm: number;
}

export function groupFigures(cell: Cell, parallel: number, weak?: WeakCell | null): GroupFigures {
  const c = cell.capacityAh;
  const r = cell.resistanceMilliOhm;
  const normalCapacityAh = parallel * c;
  const normalResistanceMilliOhm = r / parallel;
  if (!weak) {
    return {
      normalCapacityAh,
      normalResistanceMilliOhm,
      weakCapacityAh: normalCapacityAh,
      weakResistanceMilliOhm: normalResistanceMilliOhm,
    };
  }
  const weakC = (c * weak.capacityPct) / 100;
  const weakR = (r * weak.resistancePct) / 100;
  // Capacities in parallel add up.
  const weakCapacityAh = (parallel - 1) * c + weakC;
  // Resistances in parallel: 1/R = sum of 1/Ri.
  const conductance = (parallel - 1) / r + 1 / weakR;
  return {
    normalCapacityAh,
    normalResistanceMilliOhm,
    weakCapacityAh,
    weakResistanceMilliOhm: 1 / conductance,
  };
}

/**
 * Work out every pack figure.
 *
 * With a weak cell, the pack capacity is the smallest group capacity in the
 * series string and the pack resistance is the sum of all group resistances.
 *
 * Throws PackInputError if any input is invalid. Use validateInputs() first
 * to show messages without catching.
 */
export function computePack(cell: Cell, config: PackConfig, weak?: WeakCell | null): PackResult {
  const errors = validateInputs(cell, config, weak);
  if (errors.length > 0) throw new PackInputError(errors);

  const S = config.series;
  const P = config.parallel;

  const nominalV = S * cell.nominalV;
  const maxV = S * cell.maxV;
  const minV = S * cell.minV;

  const g = groupFigures(cell, P, weak);
  const capacityAh = Math.min(g.normalCapacityAh, g.weakCapacityAh);
  const resistanceMilliOhm = weak
    ? (S - 1) * g.normalResistanceMilliOhm + g.weakResistanceMilliOhm
    : S * g.normalResistanceMilliOhm;

  const totalEnergyKWh = (nominalV * capacityAh) / 1000;
  const usableEnergyKWh = totalEnergyKWh * (config.socWindowPct / 100);
  const maxContinuousCurrentA = P * cell.maxCurrentA;

  const loadCurrentA =
    config.loadCurrentA === undefined || config.loadCurrentA === null
      ? maxContinuousCurrentA
      : config.loadCurrentA;

  const rOhm = resistanceMilliOhm / 1000;
  const voltageSagV = loadCurrentA * rOhm;
  const terminalV = nominalV - voltageSagV;
  const powerKW = (terminalV * loadCurrentA) / 1000;
  const heatLossKW = (loadCurrentA * loadCurrentA * rOhm) / 1000;

  const cellCount = S * P;
  const cellMassKg = cellCount * cell.massKg;
  const packMassKg = cellMassKg / config.cellToPackRatio;
  const energyDensityWhPerKg = (totalEnergyKWh * 1000) / packMassKg;

  const warnings: string[] = [];
  if (loadCurrentA > maxContinuousCurrentA * (1 + 1e-9)) {
    warnings.push('The load current is above the pack’s max continuous current.');
  }
  if (terminalV <= 0) {
    warnings.push('The load current is so high that the voltage would collapse to zero. The figures at this load are not meaningful.');
  } else if (terminalV < minV) {
    warnings.push('At this load the terminal voltage falls below the pack’s minimum voltage.');
  }

  return {
    series: S,
    parallel: P,
    nominalV,
    maxV,
    minV,
    capacityAh,
    totalEnergyKWh,
    usableEnergyKWh,
    resistanceMilliOhm,
    maxContinuousCurrentA,
    loadCurrentA,
    voltageSagV,
    terminalV,
    powerKW,
    heatLossKW,
    cellCount,
    cellMassKg,
    packMassKg,
    energyDensityWhPerKg,
    warnings,
  };
}

/** Same as computePack, but returns errors instead of throwing. */
export function tryComputePack(
  cell: Cell,
  config: PackConfig,
  weak?: WeakCell | null,
): { ok: true; result: PackResult } | { ok: false; errors: ValidationError[] } {
  const errors = validateInputs(cell, config, weak);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, result: computePack(cell, config, weak) };
}

/** One plain sentence explaining why one weak cell limits the whole pack. */
export const WEAK_CELL_EXPLANATION =
  'All groups in a series string carry the same current, so the whole pack must stop when the weakest group is empty, and its extra resistance adds heat and voltage drop for everyone.';

// ---------------------------------------------------------------------------
// Target mode
// ---------------------------------------------------------------------------

export interface TargetSuggestion {
  series: number;
  parallel: number;
  nominalV: number;
  totalEnergyKWh: number;
  /** Result minus target, V */
  voltageDiffV: number;
  /** Result minus target, kWh */
  energyDiffKWh: number;
  /** One series step: the voltage of one cell, V */
  voltageStepV: number;
  /** One parallel step: the energy of one more parallel string, kWh */
  energyStepKWh: number;
  /** True if the target needs more than MAX_SERIES or MAX_PARALLEL */
  clamped: boolean;
}

/**
 * Suggest S and P for a target nominal voltage and total energy.
 *
 * S is the whole number that brings the voltage closest to the target, and
 * P is then the whole number that brings the energy closest. Because each is
 * rounded to the nearest step, the result is within half a step of the
 * target, or within one step when the target is below one cell or one
 * string (S or P is then raised to 1). Targets that need more than MAX_SERIES
 * or MAX_PARALLEL are capped and flagged as `clamped`.
 */
export function suggestConfig(
  cell: Cell,
  targetNominalV: number,
  targetEnergyKWh: number,
): { ok: true; suggestion: TargetSuggestion } | { ok: false; errors: ValidationError[] } {
  const errors = validateCell(cell);
  positive(errors, 'targetV', 'Target voltage', targetNominalV);
  positive(errors, 'targetKWh', 'Target energy', targetEnergyKWh);
  if (errors.length > 0) return { ok: false, errors };

  const rawS = Math.round(targetNominalV / cell.nominalV);
  const series = clampInt(rawS, 1, MAX_SERIES);
  const nominalV = series * cell.nominalV;

  const stringKWh = (nominalV * cell.capacityAh) / 1000;
  const rawP = Math.round(targetEnergyKWh / stringKWh);
  const parallel = clampInt(rawP, 1, MAX_PARALLEL);
  const totalEnergyKWh = parallel * stringKWh;

  return {
    ok: true,
    suggestion: {
      series,
      parallel,
      nominalV,
      totalEnergyKWh,
      voltageDiffV: nominalV - targetNominalV,
      energyDiffKWh: totalEnergyKWh - targetEnergyKWh,
      voltageStepV: cell.nominalV,
      energyStepKWh: stringKWh,
      clamped: rawS > MAX_SERIES || rawP > MAX_PARALLEL,
    },
  };
}

function clampInt(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, Math.round(x)));
}

// ---------------------------------------------------------------------------
// Compare
// ---------------------------------------------------------------------------

export type Better = 'a' | 'b' | 'tie' | 'none';

export interface CompareRow {
  key: keyof PackResult;
  label: string;
  unit: string;
  decimals: number;
  a: number;
  b: number;
  better: Better;
}

interface MetricDef {
  key: keyof PackResult;
  label: string;
  unit: string;
  decimals: number;
  /** Which direction is better, or 'none' when neither is. */
  prefer: 'higher' | 'lower' | 'none';
}

export const COMPARE_METRICS: readonly MetricDef[] = [
  { key: 'nominalV', label: 'Nominal voltage', unit: 'V', decimals: 1, prefer: 'none' },
  { key: 'capacityAh', label: 'Capacity', unit: 'Ah', decimals: 1, prefer: 'higher' },
  { key: 'totalEnergyKWh', label: 'Total energy', unit: 'kWh', decimals: 2, prefer: 'higher' },
  { key: 'usableEnergyKWh', label: 'Usable energy', unit: 'kWh', decimals: 2, prefer: 'higher' },
  { key: 'resistanceMilliOhm', label: 'Pack resistance', unit: 'mΩ', decimals: 2, prefer: 'lower' },
  { key: 'maxContinuousCurrentA', label: 'Max continuous current', unit: 'A', decimals: 0, prefer: 'higher' },
  { key: 'loadCurrentA', label: 'Load current', unit: 'A', decimals: 0, prefer: 'none' },
  { key: 'voltageSagV', label: 'Voltage sag at load', unit: 'V', decimals: 1, prefer: 'lower' },
  { key: 'powerKW', label: 'Power at load', unit: 'kW', decimals: 1, prefer: 'higher' },
  { key: 'heatLossKW', label: 'Heat loss at load', unit: 'kW', decimals: 2, prefer: 'lower' },
  { key: 'cellCount', label: 'Cell count', unit: 'cells', decimals: 0, prefer: 'lower' },
  { key: 'packMassKg', label: 'Pack mass', unit: 'kg', decimals: 1, prefer: 'lower' },
  { key: 'energyDensityWhPerKg', label: 'Energy density', unit: 'Wh/kg', decimals: 0, prefer: 'higher' },
];

/** Build compare rows. Values that are equal after display rounding tie. */
export function compareResults(a: PackResult, b: PackResult): CompareRow[] {
  return COMPARE_METRICS.map((m) => {
    const av = a[m.key] as number;
    const bv = b[m.key] as number;
    let better: Better = 'none';
    if (m.prefer !== 'none') {
      const ar = roundTo(av, m.decimals);
      const br = roundTo(bv, m.decimals);
      if (ar === br) better = 'tie';
      else if (m.prefer === 'higher') better = ar > br ? 'a' : 'b';
      else better = ar < br ? 'a' : 'b';
    }
    return { key: m.key, label: m.label, unit: m.unit, decimals: m.decimals, a: av, b: bv, better };
  });
}

// ---------------------------------------------------------------------------
// Rounding and formatting
// ---------------------------------------------------------------------------

/** Round to a number of decimals, avoiding most binary floating-point surprises. */
export function roundTo(x: number, decimals: number): number {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** decimals;
  return Math.round((x + Math.sign(x) * Number.EPSILON * Math.abs(x)) * f) / f;
}

/** Format a number with fixed decimals and thousands separators. */
export function formatNumber(x: number, decimals: number): string {
  if (!Number.isFinite(x)) return '–';
  const r = roundTo(x, decimals);
  return (Object.is(r, -0) ? 0 : r).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Resistance gets more decimals when it is small. */
export function resistanceDecimals(milliOhm: number): number {
  return Math.abs(milliOhm) < 10 ? 2 : 1;
}
