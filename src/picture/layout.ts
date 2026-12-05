/**
 * Geometry for the pack picture. Pure functions, no DOM, so they are easy to
 * test and cheap to run for any pack size.
 *
 * Series groups are columns (left = negative end, right = positive end),
 * parallel cells are stacked inside each column.
 */

/** Up to this many cells, every cell is drawn. Above it, a simplified view. */
export const DETAIL_CELL_LIMIT = 400;

const PAD_X = 22;
const PAD_TOP = 18;
const PAD_BOTTOM = 24;
const MAX_DETAIL_HEIGHT = 440;
const MAX_CELL_PITCH = 34;
const MIN_CELL_PITCH = 6;
const GROUP_VIEW_HEIGHT = 190;
/** Narrowest column drawn in the simplified view, px. */
const MIN_COLUMN_PITCH = 3;

export interface DetailLayout {
  mode: 'detail';
  width: number;
  height: number;
  series: number;
  parallel: number;
  /** Distance between cell centres, px (same across and down). */
  pitch: number;
  /** Gap between cells, px. */
  gap: number;
  x0: number;
  y0: number;
}

export interface GroupLayout {
  mode: 'groups';
  width: number;
  height: number;
  series: number;
  parallel: number;
  /** Number of columns drawn. */
  columns: number;
  /** Series groups represented by each column (1 = one column per group). */
  groupsPerColumn: number;
  columnPitch: number;
  gap: number;
  x0: number;
  y0: number;
  columnHeight: number;
  /** Draw a faint line between parallel cells when they are tall enough. */
  showRows: boolean;
}

export type PictureLayout = DetailLayout | GroupLayout;

export function layoutPicture(series: number, parallel: number, width: number): PictureLayout {
  const w = Math.max(120, Math.floor(width));
  const innerW = w - 2 * PAD_X;
  const pitch = Math.min(
    innerW / series,
    (MAX_DETAIL_HEIGHT - PAD_TOP - PAD_BOTTOM) / parallel,
    MAX_CELL_PITCH,
  );

  if (series * parallel <= DETAIL_CELL_LIMIT && pitch >= MIN_CELL_PITCH) {
    const gap = pitch >= 14 ? 3 : pitch >= 9 ? 2 : 1;
    const usedW = pitch * series;
    return {
      mode: 'detail',
      width: w,
      height: Math.ceil(PAD_TOP + parallel * pitch + PAD_BOTTOM),
      series,
      parallel,
      pitch,
      gap,
      x0: PAD_X + (innerW - usedW) / 2,
      y0: PAD_TOP,
    };
  }

  const maxColumns = Math.max(1, Math.floor(innerW / MIN_COLUMN_PITCH));
  const groupsPerColumn = Math.ceil(series / maxColumns);
  const columns = Math.ceil(series / groupsPerColumn);
  const columnPitch = Math.min(innerW / columns, 40);
  const usedW = columnPitch * columns;
  return {
    mode: 'groups',
    width: w,
    height: PAD_TOP + GROUP_VIEW_HEIGHT + PAD_BOTTOM,
    series,
    parallel,
    columns,
    groupsPerColumn,
    columnPitch,
    gap: columnPitch >= 8 ? 2 : columnPitch >= 4 ? 1 : 0,
    x0: PAD_X + (innerW - usedW) / 2,
    y0: PAD_TOP,
    columnHeight: GROUP_VIEW_HEIGHT,
    showRows: GROUP_VIEW_HEIGHT / parallel >= 5 && columnPitch >= 4,
  };
}

/** Column index (0-based) that holds a series group (1-based). */
export function columnOfGroup(layout: PictureLayout, group: number): number {
  return layout.mode === 'detail' ? group - 1 : Math.floor((group - 1) / layout.groupsPerColumn);
}

/**
 * Which cell is under a point, in CSS pixels. Only the detailed view can
 * pick a single cell; returns 1-based group and row, or null.
 */
export function hitTest(layout: PictureLayout, x: number, y: number): { group: number; row: number } | null {
  if (layout.mode !== 'detail') return null;
  const col = Math.floor((x - layout.x0) / layout.pitch);
  const row = Math.floor((y - layout.y0) / layout.pitch);
  if (col < 0 || col >= layout.series || row < 0 || row >= layout.parallel) return null;
  return { group: col + 1, row: row + 1 };
}

/** A short plain-English caption describing what the picture shows. */
export function describeLayout(layout: PictureLayout): string {
  const { series: S, parallel: P } = layout;
  const total = (S * P).toLocaleString('en-US');
  if (layout.mode === 'detail') {
    return `${S} series groups (columns) of ${P} parallel cell${P === 1 ? '' : 's'}: ${total} cells, each drawn.`;
  }
  const per =
    layout.groupsPerColumn === 1
      ? 'Each column is one series group'
      : `Each column stands for ${layout.groupsPerColumn} series groups`;
  return `Simplified view of ${total} cells (${S} groups of ${P}). ${per}.`;
}
