import { MAX_PARALLEL, MAX_SERIES, formatNumber } from '../calc/pack';
import type { PackInputs } from '../state';
import { NumberField, SliderField } from './fields';

type ErrorMap = Partial<Record<string, string>>;

interface Props {
  pack: PackInputs;
  errors: ErrorMap;
  /** Pack max continuous current, when the inputs are valid */
  maxCurrentA: number | null;
  onChange: (patch: Partial<PackInputs>) => void;
}

export function ConfigInputs({ pack, errors, maxCurrentA, onChange }: Props) {
  const auto = pack.loadCurrentA === null;
  const cellCount = pack.series * pack.parallel;
  return (
    <section className="card" aria-labelledby="config-h">
      <h2 id="config-h">2. Configuration</h2>
      <SliderField
        label="Cells in series (S)"
        value={pack.series}
        min={1}
        sliderMax={200}
        max={MAX_SERIES}
        error={errors.series}
        hint="Adds voltage."
        onChange={(series) => onChange({ series })}
      />
      <SliderField
        label="Cells in parallel (P)"
        value={pack.parallel}
        min={1}
        sliderMax={60}
        max={MAX_PARALLEL}
        error={errors.parallel}
        hint="Adds capacity and current."
        onChange={(parallel) => onChange({ parallel })}
      />
      {Number.isFinite(cellCount) && cellCount > 0 && (
        <p className="config-summary">
          <strong>
            {formatNumber(pack.series, 0)}S {formatNumber(pack.parallel, 0)}P
          </strong>{' '}
          = {formatNumber(cellCount, 0)} cells
        </p>
      )}

      <h3>Operating assumptions</h3>
      <div className="field-grid">
        <NumberField
          label="Usable SOC window"
          unit="%"
          step={1}
          min={1}
          max={100}
          value={pack.socWindowPct}
          error={errors.socWindowPct}
          hint="Share of total energy you can use."
          onChange={(socWindowPct) => onChange({ socWindowPct })}
        />
        <NumberField
          label="Cell-to-pack mass ratio"
          step={0.01}
          min={0.01}
          max={1}
          value={pack.cellToPackRatio}
          error={errors.cellToPackRatio}
          hint={
            Number.isFinite(pack.cellToPackRatio) && pack.cellToPackRatio > 0 && pack.cellToPackRatio <= 1
              ? `Cells are ${formatNumber(pack.cellToPackRatio * 100, 0)}% of pack mass.`
              : 'Cells as a fraction of pack mass.'
          }
          onChange={(cellToPackRatio) => onChange({ cellToPackRatio })}
        />
      </div>
      <NumberField
        label="Load current"
        unit="A"
        step={1}
        min={0}
        value={auto ? (maxCurrentA ?? Number.NaN) : (pack.loadCurrentA as number)}
        error={errors.loadCurrentA}
        disabled={auto}
        onChange={(loadCurrentA) => onChange({ loadCurrentA })}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) =>
            onChange({ loadCurrentA: e.target.checked ? null : (maxCurrentA ?? 100) })
          }
        />
        Use the pack&rsquo;s max continuous current
      </label>
    </section>
  );
}
