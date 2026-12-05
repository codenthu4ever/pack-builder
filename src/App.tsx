import { computePack } from './calc/pack';
import { CELL_PRESETS } from './calc/presets';

export default function App() {
  const r = computePack(CELL_PRESETS[2].cell, { series: 96, parallel: 2, socWindowPct: 90, cellToPackRatio: 0.65 });
  return (
    <main>
      <h1>Pack Builder</h1>
      <p>{r.nominalV.toFixed(1)} V, {r.totalEnergyKWh.toFixed(2)} kWh</p>
      <footer>Version {__APP_VERSION__}</footer>
    </main>
  );
}
