import { useEffect, useMemo, useState } from 'react';
import type { ValidationError } from './calc/pack';
import { CellPicker } from './components/CellPicker';
import { ConfigInputs } from './components/ConfigInputs';
import { PackPicture } from './components/PackPicture';
import { ResultsPanel } from './components/ResultsPanel';
import { loadState, saveState } from './storage';
import { computeInputs, type AppState, type PackInputs } from './state';

function errorMap(errors: ValidationError[]): Partial<Record<string, string>> {
  const m: Partial<Record<string, string>> = {};
  for (const e of errors) if (!m[e.field]) m[e.field] = e.message;
  return m;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [storageOk, setStorageOk] = useState(true);
  const { pack } = state;

  // Save shortly after the last change, so dragging a slider doesn't write on every step.
  useEffect(() => {
    const t = window.setTimeout(() => setStorageOk(saveState(state)), 300);
    return () => window.clearTimeout(t);
  }, [state]);

  const setPack = (patch: Partial<PackInputs>) =>
    setState((s) => ({ ...s, pack: { ...s.pack, ...patch } }));

  const base = useMemo(() => computeInputs(pack, false), [pack]);
  const errors = errorMap(base.errors);

  // Only highlight a weak cell that fits inside the current pack.
  const weakPos =
    base.result &&
    pack.weak.enabled &&
    pack.weak.group >= 1 &&
    pack.weak.group <= base.result.series &&
    pack.weak.row >= 1 &&
    pack.weak.row <= base.result.parallel
      ? { group: pack.weak.group, row: pack.weak.row }
      : null;

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Pack Builder</h1>
          <p className="tagline">Build a battery pack from cells in series and parallel and see its key figures.</p>
        </div>
        <p className="disclaimer" role="note">
          Simplified model for learning. Not for design decisions.
        </p>
      </header>

      <main className="layout">
        <div className="col inputs">
          <CellPicker
            presetId={pack.presetId}
            cell={pack.cell}
            errors={errors}
            onChange={(presetId, cell) => setPack({ presetId, cell })}
          />
          <ConfigInputs
            pack={pack}
            errors={errors}
            maxCurrentA={base.result?.maxContinuousCurrentA ?? null}
            onChange={setPack}
          />
        </div>
        <div className="col outputs">
          <ResultsPanel result={base.result} errors={base.errors} />
          {base.result && (
            <PackPicture
              series={base.result.series}
              parallel={base.result.parallel}
              weak={weakPos}
              onPickCell={(group, row) => setPack({ weak: { ...pack.weak, enabled: true, group, row } })}
            />
          )}
        </div>
      </main>

      <footer className="app-footer">
        <span>Pack Builder version {__APP_VERSION__}</span>
        <span>
          Works offline.{' '}
          {storageOk
            ? 'Your pack is saved in this browser.'
            : 'Saving is not available in this browser, so your pack resets when you close the page.'}
        </span>
      </footer>
    </div>
  );
}
