import {
  WEAK_CELL_EXPLANATION,
  formatNumber,
  resistanceDecimals,
  type PackResult,
  type ValidationError,
} from '../calc/pack';
import type { WeakState } from '../state';
import { NumberField } from './fields';

interface Props {
  weak: WeakState;
  /** Effective (clamped) position, when the weak cell is on and fits. */
  position: { group: number; row: number } | null;
  series: number;
  parallel: number;
  normal: PackResult | null;
  withWeak: PackResult | null;
  errors: ValidationError[];
  onChange: (patch: Partial<WeakState>) => void;
}

interface Row {
  label: string;
  unit: string;
  key: keyof PackResult;
  decimals: number | ((v: number) => number);
  /** Is a lower value better? Used to colour the change. */
  lowerIsBetter?: boolean;
}

const ROWS: Row[] = [
  { label: 'Capacity', unit: 'Ah', key: 'capacityAh', decimals: 1 },
  { label: 'Total energy', unit: 'kWh', key: 'totalEnergyKWh', decimals: 2 },
  { label: 'Usable energy', unit: 'kWh', key: 'usableEnergyKWh', decimals: 2 },
  { label: 'Pack resistance', unit: 'mΩ', key: 'resistanceMilliOhm', decimals: resistanceDecimals, lowerIsBetter: true },
  { label: 'Voltage sag at load', unit: 'V', key: 'voltageSagV', decimals: 2, lowerIsBetter: true },
  { label: 'Power at load', unit: 'kW', key: 'powerKW', decimals: 1 },
  { label: 'Heat loss at load', unit: 'kW', key: 'heatLossKW', decimals: 3, lowerIsBetter: true },
  { label: 'Energy density (pack)', unit: 'Wh/kg', key: 'energyDensityWhPerKg', decimals: 1 },
];

function errorFor(errors: ValidationError[], field: string) {
  return errors.find((e) => e.field === field)?.message;
}

export function WeakCellPanel({ weak, position, series, parallel, normal, withWeak, errors, onChange }: Props) {
  return (
    <section className="card" aria-labelledby="weak-h">
      <div className="card-head">
        <h2 id="weak-h">Weak cell</h2>
        <label className="check">
          <input type="checkbox" checked={weak.enabled} onChange={(e) => onChange({ enabled: e.target.checked })} />
          Add one weak cell
        </label>
      </div>
      <p className="explain">{WEAK_CELL_EXPLANATION}</p>

      {weak.enabled && (
        <>
          <div className="field-grid">
            <NumberField
              label="Capacity"
              unit="% of normal"
              step={1}
              min={1}
              max={100}
              value={weak.capacityPct}
              error={errorFor(errors, 'weakCapacityPct')}
              onChange={(capacityPct) => onChange({ capacityPct })}
            />
            <NumberField
              label="Resistance"
              unit="% of normal"
              step={5}
              min={100}
              value={weak.resistancePct}
              error={errorFor(errors, 'weakResistancePct')}
              onChange={(resistancePct) => onChange({ resistancePct })}
            />
            <NumberField
              label="In series group"
              step={1}
              min={1}
              max={Number.isFinite(series) ? series : undefined}
              value={position?.group ?? weak.group}
              error={errorFor(errors, 'weakGroup')}
              hint={Number.isFinite(series) ? `1 to ${series}` : undefined}
              onChange={(group) => onChange({ group })}
            />
            <NumberField
              label="Position in group"
              step={1}
              min={1}
              max={Number.isFinite(parallel) ? parallel : undefined}
              value={position?.row ?? weak.row}
              error={errorFor(errors, 'weakRow')}
              hint={Number.isFinite(parallel) ? `1 to ${parallel}` : undefined}
              onChange={(row) => onChange({ row })}
            />
          </div>

          {normal && withWeak ? (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Figure</th>
                      <th scope="col" className="num">All cells normal</th>
                      <th scope="col" className="num">With weak cell</th>
                      <th scope="col" className="num">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ROWS.map((r) => {
                      const a = normal[r.key] as number;
                      const b = withWeak[r.key] as number;
                      const d = typeof r.decimals === 'function' ? r.decimals(Math.min(a, b)) : r.decimals;
                      const pct = a !== 0 ? ((b - a) / Math.abs(a)) * 100 : 0;
                      const same = Math.abs(pct) < 0.05;
                      const worse = !same && (r.lowerIsBetter ? b > a : b < a);
                      return (
                        <tr key={r.key}>
                          <th scope="row">{r.label}</th>
                          <td className="num">
                            {formatNumber(a, d)} {r.unit}
                          </td>
                          <td className="num">
                            {formatNumber(b, d)} {r.unit}
                          </td>
                          <td className={'num' + (worse ? ' worse-weak' : '')}>
                            {same ? 'no change' : `${pct > 0 ? '+' : '−'}${formatNumber(Math.abs(pct), 1)}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="hint">
                The weak cell is in group {position?.group}. That group holds{' '}
                {formatNumber(withWeak.capacityAh, 1)} Ah while the others hold{' '}
                {formatNumber(normal.capacityAh, 1)} Ah, so the whole pack can only deliver{' '}
                {formatNumber(withWeak.capacityAh, 1)} Ah.
              </p>
            </>
          ) : (
            errors.length > 0 && <p className="error">Fix the weak cell values above to see the comparison.</p>
          )}
        </>
      )}
    </section>
  );
}
