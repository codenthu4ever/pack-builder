import { formatNumber, resistanceDecimals, type PackResult, type ValidationError } from '../calc/pack';

interface Props {
  result: PackResult | null;
  errors: ValidationError[];
  /** Short note shown next to the heading. */
  note?: string;
}

export function Stat({ label, value, unit, decimals, big }: {
  label: string;
  value: number;
  unit: string;
  decimals: number;
  big?: boolean;
}) {
  return (
    <div className={'stat' + (big ? ' big' : '')}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {formatNumber(value, decimals)} <span className="stat-unit">{unit}</span>
      </div>
    </div>
  );
}

export function ResultsPanel({ result: r, errors, note }: Props) {
  return (
    <section className="card results" aria-labelledby="results-h" aria-live="polite">
      <div className="card-head">
        <h2 id="results-h">Pack figures</h2>
        {note && r && <span className="badge weak-badge">{note}</span>}
      </div>
      {!r ? (
        <div className="invalid">
          <p>Fix these inputs to see the results:</p>
          <ul>
            {errors.map((e) => (
              <li key={e.field + e.message}>{e.message}</li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="stat-grid key">
            <Stat big label="Nominal voltage" value={r.nominalV} unit="V" decimals={1} />
            <Stat big label="Capacity" value={r.capacityAh} unit="Ah" decimals={1} />
            <Stat big label="Total energy" value={r.totalEnergyKWh} unit="kWh" decimals={2} />
            <Stat big label="Usable energy" value={r.usableEnergyKWh} unit="kWh" decimals={2} />
          </div>

          <h3>Voltage range</h3>
          <div className="stat-grid">
            <Stat label="Max (full)" value={r.maxV} unit="V" decimals={1} />
            <Stat label="Nominal" value={r.nominalV} unit="V" decimals={1} />
            <Stat label="Min (empty)" value={r.minV} unit="V" decimals={1} />
          </div>

          <h3>Resistance and current</h3>
          <div className="stat-grid">
            <Stat label="Pack resistance" value={r.resistanceMilliOhm} unit={'m\u03A9'} decimals={resistanceDecimals(r.resistanceMilliOhm)} />
            <Stat label="Max continuous current" value={r.maxContinuousCurrentA} unit="A" decimals={0} />
          </div>

          <h3>At a load of {formatNumber(r.loadCurrentA, 0)} A</h3>
          <div className="stat-grid">
            <Stat label="Voltage sag" value={r.voltageSagV} unit="V" decimals={1} />
            <Stat label="Terminal voltage" value={r.terminalV} unit="V" decimals={1} />
            <Stat label="Power" value={r.powerKW} unit="kW" decimals={1} />
            <Stat label="Heat loss" value={r.heatLossKW} unit="kW" decimals={2} />
          </div>
          {r.warnings.length > 0 && (
            <ul className="warnings">
              {r.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          <h3>Mass</h3>
          <div className="stat-grid">
            <Stat label="Cell count" value={r.cellCount} unit="cells" decimals={0} />
            <Stat label="Cell mass" value={r.cellMassKg} unit="kg" decimals={1} />
            <Stat label="Pack mass" value={r.packMassKg} unit="kg" decimals={1} />
            <Stat label="Energy density (pack)" value={r.energyDensityWhPerKg} unit="Wh/kg" decimals={0} />
          </div>
        </>
      )}
    </section>
  );
}
