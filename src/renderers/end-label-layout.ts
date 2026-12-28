import type { UWidgetSpec } from '../core/types.js';
import { pixelOf, plotAreaOf, type DrawnChart, type MeasureText } from './drawn-chart.js';

/** The value written at a line's newest point: where the point is drawn and how wide its figure is, in pixels. */
export interface EndLabel {
  x: number;
  y: number;
  width: number;
}

/** Over its point or under it, and how far from the dot's edge. */
export interface EndLabelPlace {
  position: 'top' | 'bottom';
  distance: number;
}

/** Between a dot's edge and its figure. */
export const END_LABEL_DISTANCE = 6;
/** The dot's size (`markPoint.symbolSize`). */
export const END_DOT_SIZE = 9;

const RADIUS = END_DOT_SIZE / 2;
const AWAY = RADIUS + END_LABEL_DISTANCE;

/**
 * Lay the figures of lines that end close together out so none is written over another or over another line's dot.
 * Each stands over its point where it has the room. A group that would meet is split: the upper figures are stacked
 * over the group's highest point and the lower ones under its lowest, in the order of the points.
 *
 * @param labels - In any order; the result is in the same order. Each figure ends at its point's x.
 * @param height - The height of one figure.
 * @param floor - The y no figure may pass downwards: the plot's bottom edge, with the axis labels under it.
 */
export function placeEndLabels(labels: EndLabel[], height: number, floor: number): EndLabelPlace[] {
  /** The top of each figure. */
  const tops = labels.map((l) => l.y - AWAY - height);

  const layGroup = (group: number[]) => {
    const first = labels[group[0]].y - AWAY;
    const last = labels[group[group.length - 1]].y + AWAY;
    const roomOver = Math.max(0, Math.floor(first / height));
    const roomUnder = Math.max(0, Math.floor((floor - last) / height));
    // Half over and half under, the odd one over — more on the side that has the room. Nowhere is all over.
    let over = Math.min(Math.ceil(group.length / 2), roomOver);
    if (group.length - over > roomUnder) over = group.length - roomUnder;
    group.forEach((label, i) => {
      tops[label] = i < over ? first - (over - i) * height : last + (i - over) * height;
    });
  };

  const meets = (a: number, b: number): boolean => {
    const [p, q] = [labels[a], labels[b]];
    const figures = p.x - p.width < q.x && q.x - q.width < p.x && Math.abs(tops[a] - tops[b]) < height;
    const overDot = (figure: number, dot: EndLabel) =>
      labels[figure].x - labels[figure].width < dot.x + RADIUS && dot.x - RADIUS < labels[figure].x
      && tops[figure] < dot.y + RADIUS && dot.y - RADIUS < tops[figure] + height;
    return figures || overDot(a, q) || overDot(b, p);
  };

  let groups = labels.map((_, i) => [i]);
  for (;;) {
    let joined: [number[], number[]] | undefined;
    for (let i = 0; i < groups.length && !joined; i++) {
      const other = groups.slice(i + 1).find((g) => g.some((b) => groups[i].some((a) => meets(a, b))));
      if (other) joined = [groups[i], other];
    }
    if (!joined) break;
    const group = joined.flat().sort((a, b) => labels[a].y - labels[b].y);
    groups = [...groups.filter((g) => !joined.includes(g)), group];
    layGroup(group);
  }

  return labels.map(({ y }, i) => (tops[i] < y
    ? { position: 'top', distance: y - RADIUS - tops[i] - height }
    : { position: 'bottom', distance: tops[i] - y - RADIUS }));
}

/** A line's newest figure as the option carries it. */
export interface DrawnEndLabel {
  seriesIndex: number;
  coord: number[];
  label: Record<string, unknown>;
  text: string;
  font: string;
  size: number;
}

/** The figures `options.lastValue` writes at the lines' newest points, of the option built for `spec`. */
export function readEndLabels(spec: UWidgetSpec, option: Record<string, unknown>): DrawnEndLabel[] {
  const base = option.textStyle as { fontSize?: number; fontFamily?: string } | undefined;
  if ((spec.options as Record<string, unknown> | undefined)?.lastValue !== true || !Array.isArray(option.series)) return [];
  return (option.series as Record<string, unknown>[]).flatMap((s, seriesIndex) => {
    const mark = s.markPoint as { data?: { coord?: unknown; value?: unknown }[]; label?: Record<string, unknown> } | undefined;
    const [point, label] = [mark?.data?.[0], mark?.label];
    // A place the spec chose for it stays.
    if (!Array.isArray(point?.coord) || !label || label.position !== 'top' || label.show === false || typeof label.formatter !== 'function') return [];
    const size = Number(label.fontSize ?? base?.fontSize ?? 12);
    return [{
      seriesIndex, label, coord: point.coord as number[], size,
      text: String(label.formatter({ value: point.value })),
      font: `${label.fontWeight ?? 'normal'} ${size}px ${label.fontFamily ?? base?.fontFamily ?? 'sans-serif'}`,
    }];
  });
}

/** Lay the figures out over the plot `chart` has drawn; nothing to lay with fewer than two. */
export function layEndLabels(chart: DrawnChart, labels: DrawnEndLabel[], measure: MeasureText): EndLabelPlace[] {
  const plot = labels.length < 2 ? null : plotAreaOf(chart);
  if (!plot) return [];
  const drawn: EndLabel[] = labels.map(({ seriesIndex, coord, text, font }) => {
    const [x, y] = pixelOf(chart, { seriesIndex }, coord) as number[];
    return { x, y, width: measure(text, font) };
  });
  if (drawn.some((l) => !Number.isFinite(l.x) || !Number.isFinite(l.y))) return [];
  return placeEndLabels(drawn, Math.max(...labels.map((l) => l.size)) + 2, plot.y + plot.height);
}

/** Write the places into the option. Whether it changed anything. */
export function applyEndLabels(labels: DrawnEndLabel[], places: EndLabelPlace[]): boolean {
  places.forEach((place, i) => Object.assign(labels[i].label, place));
  return places.length > 0;
}
