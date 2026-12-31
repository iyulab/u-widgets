import type { UWidgetSpec } from '../core/types.js';
import { localeStringsOf } from '../core/locale.js';
import type { MeasureText } from './drawn-chart.js';
import { splitsSeries } from './series-split.js';

/** One category of a chart whose categories can be chosen. */
export interface ChartCategory {
  /** The category as the data names it — what `options.selected` and the `select` event use. */
  name: string;
  /** The name as the axis writes it. */
  shown: string;
  /** The category and its values, as the axis and the tooltip write them. */
  text: string;
  /** The first series' value. */
  value: unknown;
}

export interface ChartCategories {
  /** The axis the categories stand on. */
  axis: 'x' | 'y';
  items: ChartCategory[];
  /** Whether a category's place in the list is its row in the data — not where a chart draws a series per value of a field. */
  areRows: boolean;
}

const SELECTABLE = new Set(['chart.bar', 'chart.line', 'chart.area', 'chart.waterfall']);

/**
 * What `options.selectable` lets a reader choose: the categories of the option drawn for `spec`, or `null` where the chart has no
 * category axis (a numeric or time x).
 */
export function chartCategories(spec: UWidgetSpec, option: Record<string, unknown>): ChartCategories | null {
  const found = SELECTABLE.has(spec.widget) ? readCategories(option, localeStringsOf(spec).noValue) : null;
  return found && { ...found, areRows: !splitsSeries(spec) };
}

/** The categories of a drawn option, each with the words for its values (`noValue` where there is none), or `null` where it has no category axis. */
export function readCategories(option: Record<string, unknown>, noValue: string): ChartCategories | null {
  const axisOf = (key: string) => [option[key]].flat()[0] as { type?: string; data?: unknown[]; axisLabel?: { formatter?: unknown } } | undefined;
  const axis = axisOf('xAxis')?.type === 'category' ? 'x' : axisOf('yAxis')?.type === 'category' ? 'y' : null;
  if (!axis) return null;
  const { data = [], axisLabel } = axisOf(`${axis}Axis`)!;
  const write = axisLabel?.formatter;
  // A series kept out of the tooltip (the totals over a stack) names no value of its own.
  const series = ((option.series as { name?: string; data?: unknown[]; tooltip?: { show?: boolean } }[] | undefined) ?? [])
    .filter((s) => s.tooltip?.show !== false);
  const format = (option.tooltip as { valueFormatter?: (value: unknown) => unknown } | undefined)?.valueFormatter ?? String;
  const valueAt = (s: { data?: unknown[] }, i: number) => {
    const item = s.data?.[i];
    return item && typeof item === 'object' && !Array.isArray(item) ? (item as { value?: unknown }).value : item;
  };
  const say = (value: unknown) => (value == null || value === '' || value === '-' ? noValue : String(format(value)));
  const steps = (option as Record<symbol, unknown>)[CATEGORY_TEXT] as string[] | undefined;
  return {
    axis,
    areRows: true,
    items: data.map((raw, i) => {
      const name = String(raw);
      const shown = typeof write === 'function' ? String(write(raw, i)) : name;
      const values = steps
        ? [steps[i]]
        : series.map((s) => `${series.length > 1 && s.name ? `${s.name} ` : ''}${say(valueAt(s, i))}`);
      return { name, shown, text: [shown, ...values].join(', '), value: steps ? undefined : valueAt(series[0] ?? {}, i) };
    }),
  };
}

/** A row of a legend, as ECharts draws it at the edge of a canvas, and the gap to what stands beside it. */
const LEGEND_ROW = 26;

/**
 * Where the categories stand from the top of a canvas `height` pixels tall: all of it but the row of a legend above or below the
 * plot, which has presses of its own.
 */
export function categoryArea(option: Record<string, unknown>, height: number): [top: number, bottom: number] {
  const legend = [option.legend].flat()[0] as { show?: boolean; orient?: string; top?: unknown; bottom?: unknown } | undefined;
  if (!legend || legend.show === false || legend.orient === 'vertical') return [0, height];
  const at = (edge: 'top' | 'bottom') => (legend[edge] === edge || legend.top === edge ? 0 : legend[edge]);
  const [top, bottom] = [at('top'), at('bottom')];
  if (typeof top === 'number') return [Math.min(height, top + LEGEND_ROW), height];
  if (typeof bottom === 'number') return [0, Math.max(0, height - bottom - LEGEND_ROW)];
  return [0, height];
}

/** The pixels each category covers along its axis, in a canvas that has `from` to `to` for them that way. */
export function categoryBands(
  chart: { convertToPixel(finder: never, value: never): unknown },
  { axis, items }: ChartCategories,
  [from, to]: [from: number, to: number],
): [from: number, size: number][] {
  const centre = (i: number) => Number(chart.convertToPixel((axis === 'x' ? { xAxisIndex: 0 } : { yAxisIndex: 0 }) as never, i as never));
  if (items.length < 2) return [[from, to - from]];
  const size = Math.abs(centre(1) - centre(0));
  return items.map((_, i) => [centre(i) - size / 2, size]);
}

/**
 * Where not every name has room, the axis leaves some out — counted from the chosen category, so that its own name is always
 * among those written. The part of an option that says so, or `null` where all names fit or the spec spaces them itself.
 */
export function chosenNameSpacing(
  option: Record<string, unknown>,
  { axis, items }: ChartCategories,
  chosen: number,
  band: number,
  measure: MeasureText,
): Record<string, unknown> | null {
  const key = `${axis}Axis`;
  const label = ([option[key]].flat()[0] as { axisLabel?: Record<string, unknown> } | undefined)?.axisLabel ?? {};
  if (chosen < 0 || !(band > 0) || label.interval !== undefined || label.rotate) return null;
  const base = option.textStyle as { fontSize?: number; fontFamily?: string } | undefined;
  const size = Number(label.fontSize ?? base?.fontSize ?? 12);
  const font = `${size}px ${String(label.fontFamily ?? base?.fontFamily ?? 'sans-serif')}`;
  // The room ECharts gives a name when it leaves names out itself: its length and a third.
  const room = 1.3 * (axis === 'x' ? Math.max(...items.map(({ shown }) => measure(shown, font))) : size * 1.2);
  const step = Math.floor(room / band) + 1;
  return step > 1 ? { [key]: { axisLabel: { interval: (i: number) => (i - chosen) % step === 0 } } } : null;
}

/** Where a chart that draws its values with helper series (a waterfall) leaves the words for each category. */
export const CATEGORY_TEXT = Symbol('category text');
