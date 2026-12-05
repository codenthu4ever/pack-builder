import { useEffect, useMemo, useState } from 'react';
import type { ValidationError } from './calc/pack';
import { CellPicker } from './components/CellPicker';
import { ConfigInputs } from './components/ConfigInputs';
import { PackPicture } from './components/PackPicture';
import { ResultsPanel } from './components/ResultsPanel';
import { WeakCellPanel } from './components/WeakCellPanel';
import { TargetMode } from './components/TargetMode';
import { ComparePanel } from './components/ComparePanel';
import { FormulasPanel } from './components/FormulasPanel';
import { loadState, saveState } from './storage';
import { computeInputs, defaultState, toWeak, type AppState, type PackInputs, type TargetState, type WeakState } from './state';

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

  // The weak cell, kept inside the pack. Only shown when its inputs are valid.
  const weakCalc = useMemo(() => (pack.weak.enabled ? computeInputs(pack, true) : null), [pack]);
  const weakErrors = weakCalc && base.result ? weakCalc.errors : [];
  const weakEff = toWeak(pack);
  const weakPos =
    base.result && weakCalc?.result && weakEff
      ? { group: weakEff.group ?? 1, row: weakEff.row ?? 1 }
      : null;

  const savedA = state.savedA;
  const aCalc = useMemo(
    () => (savedA ? computeInputs(savedA.inputs, savedA.inputs.weak.enabled) : null),
    [savedA],
  );
  const current = weakCalc?.result ?? base.result;

  const setTarget = (patch: Partial<TargetState>) =>
    setState((s) => ({ ...s, target: { ...s.target, ...patch } }));

  const setWeak = (patch: Partial<WeakState>) =>
    setState((s) => ({ ...s, pack: { ...s.pack, weak: { ...s.pack.weak, ...patch } } }));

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
          <ResultsPanel
            result={current}
            errors={base.errors}
            note={weakCalc?.result ? 'Including the weak cell.' : undefined}
          />
          {base.result && (
            <PackPicture
              series={base.result.series}
              parallel={base.result.parallel}
              weak={weakPos}
              onPickCell={(group, row) => setWeak({ enabled: true, group, row })}
            />
          )}
        </div>
      </main>

      <div className="wide">
        <WeakCellPanel
          weak={pack.weak}
          position={weakPos}
          series={pack.series}
          parallel={pack.parallel}
          normal={base.result}
          withWeak={weakCalc?.result ?? null}
          errors={weakErrors}
          onChange={setWeak}
        />
        <TargetMode
          cell={pack.cell}
          target={state.target}
          current={{ series: pack.series, parallel: pack.parallel }}
          onTargetChange={setTarget}
          onApply={(series, parallel) => setPack({ series, parallel })}
        />
        <ComparePanel
          a={savedA ? { inputs: savedA.inputs, result: aCalc?.result ?? null } : null}
          b={{ inputs: pack, result: current }}
          onSaveA={() =>
            setState((s) => ({ ...s, savedA: { inputs: structuredClone(s.pack), savedAt: new Date().toISOString() } }))
          }
          onSwap={() =>
            setState((s) =>
              s.savedA
                ? { ...s, pack: s.savedA.inputs, savedA: { inputs: s.pack, savedAt: new Date().toISOString() } }
                : s,
            )
          }
          onClear={() => setState((s) => ({ ...s, savedA: null }))}
        />
        <FormulasPanel />
      </div>

      <footer className="app-footer">
        <span>
          Pack Builder version {__APP_VERSION__}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              if (window.confirm('Start over? This clears your pack and saved pack A.')) setState(defaultState());
            }}
          >
            Start over
          </button>
        </span>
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
