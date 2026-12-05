import { tryComputePack, type Cell, type PackConfig, type PackResult, type ValidationError, type WeakCell } from './calc/pack';
import { CELL_PRESETS, getPreset } from './calc/presets';

export const CUSTOM_ID = 'custom';

export interface WeakState {
  enabled: boolean;
  capacityPct: number;
  resistancePct: number;
  group: number;
  row: number;
}

export interface TargetState {
  voltage: number;
  energyKWh: number;
}

/** Everything needed to recompute one pack. */
export interface PackInputs {
  presetId: string;
  cell: Cell;
  series: number;
  parallel: number;
  socWindowPct: number;
  cellToPackRatio: number;
  /** null means "use the pack's max continuous current" */
  loadCurrentA: number | null;
  weak: WeakState;
}

export interface SavedPack {
  inputs: PackInputs;
  savedAt: string;
}

export interface AppState {
  pack: PackInputs;
  target: TargetState;
  savedA: SavedPack | null;
}

export const DEFAULT_PRESET_ID = 'pouch-nmc';

export function defaultPack(): PackInputs {
  return {
    presetId: DEFAULT_PRESET_ID,
    cell: { ...getPreset(DEFAULT_PRESET_ID)!.cell },
    series: 96,
    parallel: 2,
    socWindowPct: 90,
    cellToPackRatio: 0.65,
    loadCurrentA: null,
    weak: { enabled: false, capacityPct: 80, resistancePct: 150, group: 1, row: 1 },
  };
}

export function defaultState(): AppState {
  return {
    pack: defaultPack(),
    target: { voltage: 400, energyKWh: 60 },
    savedA: null,
  };
}

export function toConfig(p: PackInputs): PackConfig {
  return {
    series: p.series,
    parallel: p.parallel,
    socWindowPct: p.socWindowPct,
    cellToPackRatio: p.cellToPackRatio,
    loadCurrentA: p.loadCurrentA,
  };
}

/** Clamp a 1-based position into 1..n, when n is a valid count. */
function clampPos(pos: number, n: number): number {
  if (!Number.isInteger(n) || n < 1 || !Number.isFinite(pos)) return pos;
  return Math.min(n, Math.max(1, Math.round(pos)));
}

/**
 * The weak cell to use in calculations, or null when switched off. Its
 * position is kept inside the pack, so making the pack smaller moves the
 * weak cell to the last group or row instead of showing an error.
 */
export function toWeak(p: PackInputs): WeakCell | null {
  if (!p.weak.enabled) return null;
  return {
    capacityPct: p.weak.capacityPct,
    resistancePct: p.weak.resistancePct,
    group: clampPos(p.weak.group, p.series),
    row: clampPos(p.weak.row, p.parallel),
  };
}

/** Result of computing one set of inputs. */
export interface Computed {
  result: PackResult | null;
  errors: ValidationError[];
}

export function computeInputs(p: PackInputs, withWeak: boolean): Computed {
  const res = tryComputePack(p.cell, toConfig(p), withWeak ? toWeak(p) : null);
  return res.ok ? { result: res.result, errors: [] } : { result: null, errors: res.errors };
}

// ---------------------------------------------------------------------------
// Sanitising data read back from storage. Anything odd falls back to defaults
// so a broken or old saved state can never stop the app from loading.
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

/** A finite number, or NaN for null (an invalid box saved as JSON null). */
function num(x: unknown, fallback: number): number {
  if (typeof x === 'number' && Number.isFinite(x)) return x;
  if (x === null) return Number.NaN;
  return fallback;
}

function str(x: unknown, fallback: string): string {
  return typeof x === 'string' ? x.slice(0, 100) : fallback;
}

function sanitizeCell(x: unknown, fallback: Cell): Cell {
  if (!isObj(x)) return { ...fallback };
  return {
    name: str(x.name, fallback.name),
    chemistry: str(x.chemistry, fallback.chemistry),
    nominalV: num(x.nominalV, fallback.nominalV),
    maxV: num(x.maxV, fallback.maxV),
    minV: num(x.minV, fallback.minV),
    capacityAh: num(x.capacityAh, fallback.capacityAh),
    massKg: num(x.massKg, fallback.massKg),
    resistanceMilliOhm: num(x.resistanceMilliOhm, fallback.resistanceMilliOhm),
    maxCurrentA: num(x.maxCurrentA, fallback.maxCurrentA),
  };
}

export function sanitizePack(x: unknown): PackInputs {
  const d = defaultPack();
  if (!isObj(x)) return d;
  const presetId =
    typeof x.presetId === 'string' &&
    (x.presetId === CUSTOM_ID || CELL_PRESETS.some((p) => p.id === x.presetId))
      ? x.presetId
      : d.presetId;
  const w = isObj(x.weak) ? x.weak : {};
  return {
    presetId,
    cell: sanitizeCell(x.cell, d.cell),
    series: num(x.series, d.series),
    parallel: num(x.parallel, d.parallel),
    socWindowPct: num(x.socWindowPct, d.socWindowPct),
    cellToPackRatio: num(x.cellToPackRatio, d.cellToPackRatio),
    loadCurrentA: x.loadCurrentA === null || x.loadCurrentA === undefined ? null : num(x.loadCurrentA, Number.NaN),
    weak: {
      enabled: typeof w.enabled === 'boolean' ? w.enabled : d.weak.enabled,
      capacityPct: num(w.capacityPct, d.weak.capacityPct),
      resistancePct: num(w.resistancePct, d.weak.resistancePct),
      group: num(w.group, d.weak.group),
      row: num(w.row, d.weak.row),
    },
  };
}

export function sanitizeState(x: unknown): AppState {
  const d = defaultState();
  if (!isObj(x)) return d;
  const t = isObj(x.target) ? x.target : {};
  let savedA: SavedPack | null = null;
  if (isObj(x.savedA) && isObj(x.savedA.inputs)) {
    savedA = { inputs: sanitizePack(x.savedA.inputs), savedAt: str(x.savedA.savedAt, '') };
  }
  return {
    pack: sanitizePack(x.pack),
    target: {
      voltage: num(t.voltage, d.target.voltage),
      energyKWh: num(t.energyKWh, d.target.energyKWh),
    },
    savedA,
  };
}
