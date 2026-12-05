import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { columnOfGroup, describeLayout, hitTest, layoutPicture, type PictureLayout } from '../picture/layout';

interface Props {
  series: number;
  parallel: number;
  /** The weak cell to highlight, 1-based, or null. */
  weak: { group: number; row: number } | null;
  /** Called when the user clicks a cell in the detailed view. */
  onPickCell?: (group: number, row: number) => void;
}

interface Colors {
  cell: string;
  cellEdge: string;
  group: string;
  weak: string;
  weakGroup: string;
  text: string;
  line: string;
}

function readColors(el: Element): Colors {
  const cs = getComputedStyle(el);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    cell: v('--pic-cell', '#7aa2f7'),
    cellEdge: v('--pic-cell-edge', '#4a74d4'),
    group: v('--pic-group', 'rgba(37, 99, 235, 0.07)'),
    weak: v('--weak', '#dc2626'),
    weakGroup: v('--pic-weak-group', 'rgba(220, 38, 38, 0.14)'),
    text: v('--muted', '#5d6b7c'),
    line: v('--line', '#dde3ea'),
  };
}

function draw(
  ctx: CanvasRenderingContext2D,
  l: PictureLayout,
  weak: Props['weak'],
  c: Colors,
  hover: { group: number; row: number } | null,
) {
  ctx.clearRect(0, 0, l.width, l.height);
  ctx.font = '11px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';

  const weakCol = weak ? columnOfGroup(l, weak.group) : -1;

  if (l.mode === 'detail') {
    const { pitch, gap, x0, y0, series, parallel } = l;
    const size = pitch - gap;
    const colH = parallel * pitch - gap;
    const radius = Math.min(4, size / 4);

    // Group backgrounds.
    for (let g = 0; g < series; g++) {
      ctx.fillStyle = g === weakCol ? c.weakGroup : c.group;
      roundRect(ctx, x0 + g * pitch - gap / 2, y0 - gap / 2, pitch, colH + gap, radius + 1);
      ctx.fill();
    }
    // Cells.
    for (let g = 0; g < series; g++) {
      for (let r = 0; r < parallel; r++) {
        const isWeak = weak !== null && weak.group === g + 1 && weak.row === r + 1;
        const isHover = hover !== null && hover.group === g + 1 && hover.row === r + 1;
        ctx.fillStyle = isWeak ? c.weak : c.cell;
        roundRect(ctx, x0 + g * pitch, y0 + r * pitch, size, size, radius);
        ctx.fill();
        if (isHover || (size >= 10 && !isWeak)) {
          ctx.lineWidth = isHover ? 2 : 1;
          ctx.strokeStyle = isHover ? c.text : c.cellEdge;
          ctx.stroke();
        }
      }
    }
    if (weakCol >= 0) {
      // Outline the weak cell's whole group so it stands out even when cells are small.
      ctx.strokeStyle = c.weak;
      ctx.lineWidth = 1.5;
      roundRect(ctx, x0 + weakCol * pitch - gap / 2 - 1, y0 - gap / 2 - 1, pitch + 2, colH + gap + 2, radius + 2);
      ctx.stroke();
    }
    drawEnds(ctx, l, x0, x0 + series * pitch - gap, y0 + colH + 12, c);
    return;
  }

  // Simplified view: one bar per column.
  const { columns, columnPitch, gap, x0, y0, columnHeight, parallel, showRows } = l;
  const barW = Math.max(1, columnPitch - gap);
  for (let i = 0; i < columns; i++) {
    const x = x0 + i * columnPitch;
    ctx.fillStyle = i === weakCol ? c.weak : c.cell;
    ctx.fillRect(x, y0, barW, columnHeight);
  }
  if (showRows) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let r = 1; r < parallel; r++) {
      const y = Math.round(y0 + (r * columnHeight) / parallel) + 0.5;
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + columns * columnPitch, y);
    }
    ctx.stroke();
  }
  if (weak && weakCol >= 0) {
    // Mark the weak cell's position inside its column, and point at it.
    const x = x0 + weakCol * columnPitch;
    const y = y0 + ((weak.row - 0.5) * columnHeight) / parallel;
    ctx.fillStyle = c.weak;
    ctx.beginPath();
    ctx.moveTo(x + barW / 2, y0 - 2);
    ctx.lineTo(x + barW / 2 - 5, y0 - 10);
    ctx.lineTo(x + barW / 2 + 5, y0 - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.text;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1.5, y - 2.5, barW + 3, 5);
  }
  drawEnds(ctx, l, x0, x0 + columns * columnPitch - gap, y0 + columnHeight + 12, c);
}

function drawEnds(ctx: CanvasRenderingContext2D, l: PictureLayout, left: number, right: number, y: number, c: Colors) {
  ctx.fillStyle = c.text;
  ctx.textAlign = 'left';
  ctx.fillText('−  group 1', left, y);
  ctx.textAlign = 'right';
  ctx.fillText(`group ${l.series}  +`, right, y);
}

function hitTestable(l: PictureLayout, h: { group: number; row: number }) {
  return l.mode === 'detail' && h.group <= l.series && h.row <= l.parallel;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (r <= 0.5) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function PackPicture({ series, parallel, weak, onPickCell }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [rawHover, setHover] = useState<{ group: number; row: number } | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  // Track the available width.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => setWidth(Math.floor(entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Redraw when the system switches between light and dark.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const on = () => setThemeTick((t) => t + 1);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  const layout = useMemo(
    () => (width > 0 ? layoutPicture(series, parallel, width) : null),
    [series, parallel, width],
  );

  // A hovered cell only counts if it is still drawn in the current layout.
  const hover =
    rawHover && layout && hitTestable(layout, rawHover) ? rawHover : null;

  // Draw at most once per frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout) return;
    const id = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(layout.width * dpr);
      canvas.height = Math.round(layout.height * dpr);
      canvas.style.width = layout.width + 'px';
      canvas.style.height = layout.height + 'px';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, layout, weak, readColors(canvas), hover);
    });
    return () => cancelAnimationFrame(id);
  }, [layout, weak, hover, themeTick]);

  const caption = layout ? describeLayout(layout) : '';
  const pickable = !!onPickCell && layout?.mode === 'detail';

  const pointAt = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!layout) return null;
    const rect = e.currentTarget.getBoundingClientRect();
    return hitTest(layout, e.clientX - rect.left, e.clientY - rect.top);
  };

  return (
    <section className="card" aria-labelledby="pic-h">
      <div className="card-head">
        <h2 id="pic-h">Pack picture</h2>
        <span className="legend">
          <span className="swatch cell" /> cell
          {weak && (
            <>
              <span className="swatch weak" /> weak cell
            </>
          )}
        </span>
      </div>
      <div ref={wrapRef} className="picture-wrap">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={
            caption + (weak ? ` Weak cell in group ${weak.group}, position ${weak.row}.` : '')
          }
          style={{ cursor: pickable && hover ? 'pointer' : 'default' }}
          onMouseMove={pickable ? (e) => {
            const h = pointAt(e);
            setHover((old) => (old?.group === h?.group && old?.row === h?.row ? old : h));
          } : undefined}
          onMouseLeave={pickable ? () => setHover(null) : undefined}
          onClick={pickable ? (e) => {
            const h = pointAt(e);
            if (h) onPickCell!(h.group, h.row);
          } : undefined}
        />
      </div>
      <p className="hint picture-caption">
        {caption}
        {pickable && ' Click a cell to make it the weak cell.'}
        {hover && ` Group ${hover.group}, position ${hover.row}.`}
      </p>
    </section>
  );
}
