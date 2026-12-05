import { MAX_PARALLEL, MAX_SERIES, formatNumber, suggestConfig, type Cell } from '../calc/pack';
import type { TargetState } from '../state';
import { NumberField } from './fields';

interface Props {
  cell: Cell;
  target: TargetState;
  current: { series: number; parallel: number };
  onTargetChange: (patch: Partial<TargetState>) => void;
  onApply: (series: number, parallel: number) => void;
}

function diffText(diff: number, decimals: number, unit: string, target: number) {
  const pct = target !== 0 ? (diff / target) * 100 : 0;
  if (Math.abs(diff) < 10 ** -decimals / 2) return 'on target';
  const sign = diff > 0 ? '+' : '−';
  return `${sign}${formatNumber(Math.abs(diff), decimals)} ${unit} (${sign}${formatNumber(Math.abs(pct), 1)}%)`;
}

export function TargetMode({ cell, target, current, onTargetChange, onApply }: Props) {
  const res = suggestConfig(cell, target.voltage, target.energyKWh);
  const fieldError = (f: string) => (!res.ok ? res.errors.find((e) => e.field === f)?.message : undefined);
  const cellError = !res.ok && res.errors.some((e) => e.field !== 'targetV' && e.field !== 'targetKWh');
  const s = res.ok ? res.suggestion : null;
  const isCurrent = s && s.series === current.series && s.parallel === current.parallel;

  return (
    <section className="card" aria-labelledby="target-h">
      <h2 id="target-h">Target mode</h2>
      <p className="hint lead">
        Enter the pack you want. The app suggests the S and P that come closest with the selected cell ({cell.name || 'unnamed cell'}).
      </p>
      <div className="field-grid">
        <NumberField
          label="Target nominal voltage"
          unit="V"
          step={1}
          min={0}
          value={target.voltage}
          error={fieldError('targetV')}
          onChange={(voltage) => onTargetChange({ voltage })}
        />
        <NumberField
          label="Target energy"
          unit="kWh"
          step={0.5}
          min={0}
          value={target.energyKWh}
          error={fieldError('targetKWh')}
          onChange={(energyKWh) => onTargetChange({ energyKWh })}
        />
      </div>

      {cellError && <p className="error">Fix the cell values first.</p>}

      {s && (
        <>
          <div className="suggestion">
            <div>
              <div className="stat-label">Suggested configuration</div>
              <div className="suggestion-value">
                {s.series}S {s.parallel}P
                <span className="stat-unit"> = {formatNumber(s.series * s.parallel, 0)} cells</span>
              </div>
            </div>
            <button
              type="button"
              className="primary"
              disabled={!!isCurrent}
              onClick={() => onApply(s.series, s.parallel)}
            >
              {isCurrent ? 'In use' : 'Use this configuration'}
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Figure</th>
                  <th scope="col" className="num">Target</th>
                  <th scope="col" className="num">Suggested pack</th>
                  <th scope="col" className="num">Difference</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Nominal voltage</th>
                  <td className="num">{formatNumber(target.voltage, 1)} V</td>
                  <td className="num">{formatNumber(s.nominalV, 1)} V</td>
                  <td className="num">{diffText(s.voltageDiffV, 1, 'V', target.voltage)}</td>
                </tr>
                <tr>
                  <th scope="row">Total energy</th>
                  <td className="num">{formatNumber(target.energyKWh, 2)} kWh</td>
                  <td className="num">{formatNumber(s.totalEnergyKWh, 2)} kWh</td>
                  <td className="num">{diffText(s.energyDiffKWh, 2, 'kWh', target.energyKWh)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="hint">
            One more cell in series changes the voltage by {formatNumber(s.voltageStepV, 2)} V. One more cell in
            parallel changes the energy by {formatNumber(s.energyStepKWh, 2)} kWh.
          </p>
          {s.clamped && (
            <p className="warnings">
              This target needs more than {MAX_SERIES} cells in series or {MAX_PARALLEL} in parallel, so the
              suggestion stops at the limit and falls short.
            </p>
          )}
        </>
      )}
    </section>
  );
}
