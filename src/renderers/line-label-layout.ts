/** A label over a vertical reference line: where the line stands and how wide its words are, in pixels. */
export interface LineLabel {
  x: number;
  width: number;
}

/** Where a label goes: centred on its line, or ending / starting at it, on a row counted up from the plot's top edge. */
export interface LineLabelPlace {
  align: 'center' | 'left' | 'right';
  row: number;
}

const GAP = 6;

/** The pixels a label covers, from left to right, for a way of setting it at its line. */
function span({ x, width }: LineLabel, align: LineLabelPlace['align']): [number, number] {
  if (align === 'center') return [x - width / 2, x + width / 2];
  // A little off the line, so two labels that meet at two lines a pixel apart are still two.
  return align === 'right' ? [x - GAP / 2 - width, x - GAP / 2] : [x + GAP / 2, x + GAP / 2 + width];
}

/**
 * Lay the labels of vertical reference lines out together, so none is written over another. Each is centred on its
 * line where it has the room. Where two neighbours would overlap, the left one ends at its line and the right one
 * starts at its own; where that does not free them either, a label goes a row up.
 *
 * @param labels - In any order; the result is in the same order.
 * @param canvas - The width the labels must stay within.
 */
export function placeLineLabels(labels: LineLabel[], canvas: number): LineLabelPlace[] {
  const places: LineLabelPlace[] = labels.map(() => ({ align: 'center', row: 0 }));
  const order = labels.map((_, i) => i).sort((a, b) => labels[a].x - labels[b].x);
  const inside = ([from, to]: [number, number]) => from >= 0 && to <= canvas;
  /** Whether label `i`, set this way, is clear of every label already standing on `row`. */
  const clear = (i: number, align: LineLabelPlace['align'], row: number, placed: number[]) => {
    const [from, to] = span(labels[i], align);
    return placed.every((j) => {
      if (places[j].row !== row) return true;
      const [f, t] = span(labels[j], places[j].align);
      return to + GAP <= f || t + GAP <= from;
    });
  };

  const placed: number[] = [];
  for (const i of order) {
    const previous = placed[placed.length - 1];
    if (!clear(i, 'center', 0, placed)) {
      const others = placed.slice(0, -1);
      const parted = places[previous].row === 0
        && inside(span(labels[previous], 'right')) && inside(span(labels[i], 'left'))
        && clear(previous, 'right', 0, others) && clear(i, 'left', 0, others);
      if (parted) {
        places[previous] = { align: 'right', row: 0 };
        places[i] = { align: 'left', row: 0 };
      } else {
        const ways = (['center', 'left', 'right'] as const).filter((align) => inside(span(labels[i], align)));
        for (let row = 0; ; row++) {
          const align = (ways.length > 0 ? ways : (['center'] as const)).find((way) => clear(i, way, row, placed));
          if (!align) continue;
          places[i] = { align, row };
          break;
        }
      }
    }
    placed.push(i);
  }
  return places;
}

/** A vertical reference line's label as the option carries it. */
export interface DrawnLineLabel {
  item: Record<string, unknown>;
  text: string;
  font: string;
}

/** How far ECharts sets a mark line's label from its end. */
const LINE_LABEL_DISTANCE = 5;

/** The labels over the vertical reference lines of a built option. */
export function readLineLabels(option: Record<string, unknown>): DrawnLineLabel[] {
  const base = option.textStyle as { fontSize?: number; fontFamily?: string } | undefined;
  const series = Array.isArray(option.series) ? (option.series as Record<string, unknown>[]) : [];
  return series.flatMap((s) => {
    const markLine = s.markLine as { data?: unknown[]; label?: Record<string, unknown> } | undefined;
    return (Array.isArray(markLine?.data) ? markLine.data : []).flatMap((entry) => {
      const item = entry as Record<string, unknown>;
      if (!item || Array.isArray(entry) || item.xAxis === undefined) return [];
      const label = { ...markLine!.label, ...(item.label as Record<string, unknown> | undefined) };
      // Words only ECharts knows (a date it writes itself, a passthrough's function), or a place the spec chose.
      if (typeof label.formatter !== 'string' || label.show === false || (label.position !== 'end' && label.position !== 'start')) return [];
      const font = `${label.fontSize ?? base?.fontSize ?? 12}px ${label.fontFamily ?? base?.fontFamily ?? 'sans-serif'}`;
      return [{ item, text: label.formatter, font }];
    });
  });
}

/** Lay the labels out over the plot `chart` has drawn. */
export function layLineLabels(
  chart: { convertToPixel(finder: never, value: never): unknown; getWidth(): number },
  labels: DrawnLineLabel[],
  measure: (text: string, font: string) => { width: number },
): LineLabelPlace[] {
  if (labels.length < 2) return [];
  const drawn = labels.map(({ item, text, font }) => ({
    x: Number(chart.convertToPixel({ xAxisIndex: 0 } as never, item.xAxis as never)),
    width: measure(text, font).width,
  }));
  if (drawn.some((l) => !Number.isFinite(l.x))) return [];
  return placeLineLabels(drawn, chart.getWidth());
}

/** Write the places into the option, with room above the plot for the rows used. Whether it changed anything. */
export function applyLineLabels(option: Record<string, unknown>, labels: DrawnLineLabel[], places: LineLabelPlace[]): boolean {
  if (!places.some((p) => p.align !== 'center' || p.row > 0)) return false;
  const rowHeight = (font: string) => Math.ceil(parseFloat(font) * 1.3);
  labels.forEach(({ item, font }, i) => {
    const { align, row } = places[i];
    item.label = {
      ...(item.label as object),
      ...(align !== 'center' && { align, padding: align === 'right' ? [0, 3, 0, 0] : [0, 0, 0, 3] }),
      ...(row > 0 && { distance: LINE_LABEL_DISTANCE + row * rowHeight(font) }),
    };
  });
  const rows = Math.max(...places.map((p) => p.row));
  const grid = option.grid as { top?: unknown } | undefined;
  if (rows > 0 && typeof grid?.top === 'number') {
    option.grid = { ...grid, top: grid.top + rows * Math.max(...labels.map((l) => rowHeight(l.font))) };
  }
  return true;
}
