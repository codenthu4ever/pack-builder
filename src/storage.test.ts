import { describe, expect, it } from 'vitest';
import { loadState, saveState, STORAGE_KEY } from './storage';
import { defaultState, toWeak } from './state';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    raw: m,
  };
}

describe('storage', () => {
  it('round-trips the state', () => {
    const s = memoryStorage();
    const state = defaultState();
    state.pack.series = 12;
    state.pack.loadCurrentA = 55;
    state.pack.weak.enabled = true;
    expect(saveState(state, s)).toBe(true);
    expect(loadState(s)).toEqual(state);
  });

  it('returns defaults when storage is unavailable', () => {
    expect(loadState(null)).toEqual(defaultState());
    expect(saveState(defaultState(), null)).toBe(false);
  });

  it('survives storage that throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadState(throwing)).toEqual(defaultState());
    expect(saveState(defaultState(), throwing)).toBe(false);
  });

  it('ignores corrupt JSON and bad values', () => {
    const s = memoryStorage();
    s.raw.set(STORAGE_KEY, '{not json');
    expect(loadState(s)).toEqual(defaultState());

    s.raw.set(
      STORAGE_KEY,
      JSON.stringify({ pack: { presetId: 'nope', series: 'x', parallel: 3, cell: 5 }, savedA: 7 }),
    );
    const st = loadState(s);
    expect(st.pack.presetId).toBe(defaultState().pack.presetId);
    expect(st.pack.series).toBe(96);
    expect(st.pack.parallel).toBe(3);
    expect(st.pack.cell).toEqual(defaultState().pack.cell);
    expect(st.savedA).toBeNull();
  });

  it('keeps an invalid (empty) number box as NaN so the message still shows', () => {
    const s = memoryStorage();
    const state = defaultState();
    state.pack.cell.capacityAh = Number.NaN;
    saveState(state, s);
    expect(Number.isNaN(loadState(s).pack.cell.capacityAh)).toBe(true);
  });
});

describe('toWeak', () => {
  it('is null when switched off', () => {
    expect(toWeak(defaultState().pack)).toBeNull();
  });
  it('keeps the weak cell inside a smaller pack', () => {
    const p = defaultState().pack;
    p.weak = { enabled: true, capacityPct: 80, resistancePct: 150, group: 90, row: 2 };
    p.series = 10;
    p.parallel = 1;
    expect(toWeak(p)).toMatchObject({ group: 10, row: 1 });
  });
});
