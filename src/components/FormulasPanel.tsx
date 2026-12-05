const FORMULAS: [string, string][] = [
  ['Pack voltage (nominal, max, min)', 'S × cell voltage'],
  ['Capacity (Ah)', 'P × cell capacity'],
  ['Total energy (kWh)', 'nominal pack voltage × capacity ÷ 1000'],
  ['Usable energy (kWh)', 'total energy × usable SOC window'],
  ['Pack resistance (mΩ)', 'S × cell resistance ÷ P'],
  ['Max continuous current (A)', 'P × cell max continuous current'],
  ['Voltage sag (V)', 'load current I × pack resistance R'],
  ['Terminal voltage (V)', 'nominal pack voltage − voltage sag'],
  ['Power (kW)', 'terminal voltage × I ÷ 1000'],
  ['Heat loss (kW)', 'I² × R ÷ 1000'],
  ['Cell count', 'S × P'],
  ['Cell mass (kg)', 'cell count × mass of one cell'],
  ['Pack mass (kg)', 'cell mass ÷ cell-to-pack mass ratio'],
  ['Energy density (Wh/kg)', 'total energy in Wh ÷ pack mass'],
];

const WEAK: [string, string][] = [
  ['Group capacity', 'sum of the capacities of the cells in the group'],
  ['Pack capacity', 'smallest group capacity in the series string'],
  ['Group resistance', '1 ÷ (sum of 1 ÷ each cell resistance)'],
  ['Pack resistance', 'sum of all group resistances'],
];

export function FormulasPanel() {
  return (
    <section className="card" aria-labelledby="formulas-h">
      <details>
        <summary>
          <h2 id="formulas-h">How it is calculated</h2>
        </summary>
        <p className="hint lead">
          S = cells in series, P = cells in parallel, I = load current, R = pack resistance in ohms. Resistance is
          shown in milliohms (m&Omega;).
        </p>
        <dl className="formulas">
          {FORMULAS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <h3>With a weak cell</h3>
        <dl className="formulas">
          {WEAK.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <h3>What the model leaves out</h3>
        <p className="hint">
          Voltage changing with state of charge, temperature, ageing, cell-to-cell spread other than the one weak cell,
          wiring and fuse resistance, cooling, and safety margins. Simplified model for learning. Not for design
          decisions.
        </p>
      </details>
    </section>
  );
}
