import type { Cell } from './pack';

/** Shown next to the preset list in the UI. */
export const PRESET_NOTE = 'Generic typical values, not from any manufacturer.';

export interface CellPreset {
  id: string;
  cell: Cell;
}

export const CELL_PRESETS: readonly CellPreset[] = [
  {
    id: 'cyl-21700-nmc',
    cell: {
      name: 'Cylindrical 21700 NMC',
      chemistry: 'NMC',
      nominalV: 3.6,
      maxV: 4.2,
      minV: 2.5,
      capacityAh: 5,
      massKg: 0.07,
      resistanceMilliOhm: 25,
      maxCurrentA: 10,
    },
  },
  {
    id: 'prismatic-lfp',
    cell: {
      name: 'Prismatic LFP',
      chemistry: 'LFP',
      nominalV: 3.2,
      maxV: 3.65,
      minV: 2.5,
      capacityAh: 100,
      massKg: 2.0,
      resistanceMilliOhm: 0.5,
      maxCurrentA: 100,
    },
  },
  {
    id: 'pouch-nmc',
    cell: {
      name: 'Pouch NMC',
      chemistry: 'NMC',
      nominalV: 3.65,
      maxV: 4.2,
      minV: 2.8,
      capacityAh: 60,
      massKg: 0.85,
      resistanceMilliOhm: 1.2,
      maxCurrentA: 120,
    },
  },
];

export function getPreset(id: string): CellPreset | undefined {
  return CELL_PRESETS.find((p) => p.id === id);
}
