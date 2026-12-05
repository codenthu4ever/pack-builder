import type { Cell } from '../calc/pack';
import { CELL_PRESETS, PRESET_NOTE, getPreset } from '../calc/presets';
import { CUSTOM_ID } from '../state';
import { NumberField } from './fields';

type ErrorMap = Partial<Record<string, string>>;

interface Props {
  presetId: string;
  cell: Cell;
  errors: ErrorMap;
  onChange: (presetId: string, cell: Cell) => void;
}

const NUMBER_FIELDS: { key: keyof Cell; label: string; unit: string; step?: number }[] = [
  { key: 'nominalV', label: 'Nominal voltage', unit: 'V', step: 0.01 },
  { key: 'maxV', label: 'Max voltage', unit: 'V', step: 0.01 },
  { key: 'minV', label: 'Min voltage', unit: 'V', step: 0.01 },
  { key: 'capacityAh', label: 'Capacity', unit: 'Ah', step: 0.1 },
  { key: 'massKg', label: 'Mass', unit: 'kg', step: 0.001 },
  { key: 'resistanceMilliOhm', label: 'Internal resistance', unit: 'mΩ', step: 0.1 },
  { key: 'maxCurrentA', label: 'Max continuous current', unit: 'A', step: 1 },
];

export function CellPicker({ presetId, cell, errors, onChange }: Props) {
  const edit = (patch: Partial<Cell>) => {
    // Any edit turns a preset into a custom cell.
    const preset = getPreset(presetId);
    let name = patch.name ?? cell.name;
    if (preset && patch.name === undefined && name === preset.cell.name) name = `${name} (custom)`;
    onChange(CUSTOM_ID, { ...cell, ...patch, name });
  };

  return (
    <section className="card" aria-labelledby="cell-h">
      <h2 id="cell-h">1. Cell</h2>
      <div className="field">
        <label htmlFor="preset">Cell type</label>
        <select
          id="preset"
          value={presetId}
          onChange={(e) => {
            const p = getPreset(e.target.value);
            if (p) onChange(p.id, { ...p.cell });
            else onChange(CUSTOM_ID, cell);
          }}
        >
          {CELL_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.cell.name}
            </option>
          ))}
          <option value={CUSTOM_ID}>Custom cell</option>
        </select>
        <div className="hint">{PRESET_NOTE}</div>
      </div>

      <details className="cell-details" open={presetId === CUSTOM_ID ? true : undefined}>
        <summary>
          {presetId === CUSTOM_ID ? 'Custom cell values' : 'Show or edit cell values'}
        </summary>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="cell-name">Name</label>
            <input id="cell-name" type="text" value={cell.name} maxLength={60} onChange={(e) => edit({ name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="cell-chem">Chemistry</label>
            <input id="cell-chem" type="text" value={cell.chemistry} maxLength={30} onChange={(e) => edit({ chemistry: e.target.value })} />
          </div>
          {NUMBER_FIELDS.map((f) => (
            <NumberField
              key={f.key}
              label={f.label}
              unit={f.unit}
              step={f.step}
              min={0}
              value={cell[f.key] as number}
              error={errors[f.key]}
              onChange={(v) => edit({ [f.key]: v } as Partial<Cell>)}
            />
          ))}
        </div>
      </details>
      {/* Errors stay visible even when the details are closed. */}
      {NUMBER_FIELDS.some((f) => errors[f.key]) && (
        <p className="error">Some cell values need fixing. Check the cell values above.</p>
      )}
    </section>
  );
}
