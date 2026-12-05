import { describe, expect, it } from 'vitest';
import { DETAIL_CELL_LIMIT, columnOfGroup, describeLayout, hitTest, layoutPicture } from './layout';

describe('pack picture layout', () => {
  it('draws every cell for small packs', () => {
    const l = layoutPicture(10, 4, 800);
    expect(l.mode).toBe('detail');
    if (l.mode === 'detail') {
      expect(l.pitch * 10).toBeLessThanOrEqual(800);
      expect(l.height).toBeGreaterThan(4 * l.pitch);
    }
  });

  it('uses the detailed view at 1S 1P', () => {
    const l = layoutPicture(1, 1, 300);
    expect(l.mode).toBe('detail');
  });

  it('switches to a simplified view above the cell limit', () => {
    expect(layoutPicture(20, 20, 900).mode).toBe('detail'); // exactly 400
    expect(layoutPicture(20, 21, 900).mode).toBe('groups');
    expect(20 * 20).toBe(DETAIL_CELL_LIMIT);
  });

  it('switches to simplified when cells would be too small', () => {
    expect(layoutPicture(200, 1, 400).mode).toBe('groups');
  });

  it('96S 46P is simplified with one column per group on a laptop', () => {
    const l = layoutPicture(96, 46, 900);
    expect(l.mode).toBe('groups');
    if (l.mode === 'groups') {
      expect(l.groupsPerColumn).toBe(1);
      expect(l.columns).toBe(96);
    }
    expect(describeLayout(l)).toContain('4,416 cells');
  });

  it('bins groups when there are more groups than pixels', () => {
    const l = layoutPicture(1000, 1000, 400);
    expect(l.mode).toBe('groups');
    if (l.mode === 'groups') {
      expect(l.columns * l.columnPitch).toBeLessThanOrEqual(400);
      expect(l.columns * l.groupsPerColumn).toBeGreaterThanOrEqual(1000);
      expect(l.groupsPerColumn).toBeGreaterThan(1);
      expect(columnOfGroup(l, 1000)).toBe(l.columns - 1);
    }
  });

  it('hit tests cells in the detailed view', () => {
    const l = layoutPicture(4, 3, 400);
    if (l.mode !== 'detail') throw new Error('expected detail');
    const centre = (g: number, r: number) => [l.x0 + (g - 0.5) * l.pitch, l.y0 + (r - 0.5) * l.pitch] as const;
    expect(hitTest(l, ...centre(1, 1))).toEqual({ group: 1, row: 1 });
    expect(hitTest(l, ...centre(4, 3))).toEqual({ group: 4, row: 3 });
    expect(hitTest(l, 0, 0)).toBeNull();
    expect(hitTest(layoutPicture(96, 46, 900), 100, 100)).toBeNull();
  });

  it('is fast for huge packs', () => {
    const t0 = performance.now();
    for (let i = 0; i < 10_000; i++) layoutPicture(1000, 1000, 300 + (i % 900));
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
