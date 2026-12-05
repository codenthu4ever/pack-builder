import { compareResults, formatNumber, type PackResult } from '../calc/pack';
import type { PackInputs } from '../state';

interface Props {
  a: { inputs: PackInputs; result: PackResult | null } | null;
  b: { inputs: PackInputs; result: PackResult | null };
  onSaveA: () => void;
  onSwap: () => void;
  onClear: () => void;
}

function describe(p: PackInputs) {
  const weak = p.weak.enabled ? ', with weak cell' : '';
  return `${p.cell.name || 'Unnamed cell'}, ${p.series}S ${p.parallel}P${weak}`;
}

export function ComparePanel({ a, b, onSaveA, onSwap, onClear }: Props) {
  const rows = a?.result && b.result ? compareResults(a.result, b.result) : null;
  return (
    <section className="card" aria-labelledby="compare-h">
      <div className="card-head">
        <h2 id="compare-h">Compare two packs</h2>
        <div className="button-row">
          <button type="button" className="primary" onClick={onSaveA} disabled={!b.result}>
            Save current pack as A
          </button>
          {a && (
            <>
              <button type="button" onClick={onSwap} title="Load A into the editor and save the current pack as A">
                Swap A and B
              </button>
              <button type="button" onClick={onClear}>
                Clear A
              </button>
            </>
          )}
        </div>
      </div>

      {!a ? (
        <p className="hint lead">
          Save the current pack as A, then change the inputs. Pack B is always the pack you are editing now. The better
          value in each row is highlighted.
        </p>
      ) : (
        <>
          <dl className="compare-names">
            <div>
              <dt>A (saved)</dt>
              <dd>{describe(a.inputs)}</dd>
            </div>
            <div>
              <dt>B (current)</dt>
              <dd>{describe(b.inputs)}</dd>
            </div>
          </dl>
          {rows ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Figure</th>
                    <th scope="col" className="num">A</th>
                    <th scope="col" className="num">B</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <th scope="row">{r.label}</th>
                      {(['a', 'b'] as const).map((side) => (
                        <td key={side} className={'num' + (r.better === side ? ' better' : '')}>
                          {formatNumber(r[side], r.decimals)} {r.unit}
                          {r.better === side && <span className="sr-only"> (better)</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="error">
              {b.result ? 'Pack A has invalid inputs.' : 'Fix the current inputs to compare.'}
            </p>
          )}
          <p className="hint">Highlighted = better. Voltage and load current have no better side.</p>
        </>
      )}
    </section>
  );
}
