import type { UWidgetSpec } from '../core/types.js';

/** One category of a chart whose categories can be chosen. */
export interface ChartCategory {
  /** The category as the data names it — what `options.selected` and the `select` event use. */
  name: string;
  /** The category and its values, as the axis and the tooltip write them. */
  text: string;
  /** The first series' value. */
  value: unknown;
}

export interface ChartCategories {
  /** The axis the categories stand on. */
  axis: 'x' | 'y';
  items: ChartCategory[];
}

const SELECTABLE = new Set(['chart.bar', 'chart.line', 'chart.area', 'chart.waterfall']);

/**
 * What `options.selectable` lets a reader choose: the categories of the option drawn for `spec`, or `null` where the chart has no
 * category axis (a numeric or time x). A category's place in the list is its row in `spec.data`.
 */
export function chartCategories(spec: UWidgetSpec, option: Record<string, unknown>): ChartCategories | null {
  return SELECTABLE.has(spec.widget) ? readCategories(option) : null;
}

/** The categories of a drawn option, each with the words for its values, or `null` where it has no category axis. */
export function readCategories(option: Record<string, unknown>): ChartCategories | null {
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
  const steps = (option as Record<symbol, unknown>)[CATEGORY_TEXT] as string[] | undefined;
  return {
    axis,
    items: data.map((raw, i) => {
      const name = String(raw);
      const shown = typeof write === 'function' ? String(write(raw, i)) : name;
      const values = steps
        ? [steps[i]]
        : series.map((s) => `${series.length > 1 && s.name ? `${s.name} ` : ''}${String(format(valueAt(s, i)))}`);
      return { name, text: [shown, ...values].join(', '), value: steps ? undefined : valueAt(series[0] ?? {}, i) };
    }),
  };
}

/** The pixels each category covers along its axis, in a canvas `whole` pixels long that way. */
export function categoryBands(
  chart: { convertToPixel(finder: never, value: never): unknown },
  { axis, items }: ChartCategories,
  whole: number,
): [from: number, size: number][] {
  const centre = (i: number) => Number(chart.convertToPixel((axis === 'x' ? { xAxisIndex: 0 } : { yAxisIndex: 0 }) as never, i as never));
  if (items.length < 2) return [[0, whole]];
  const size = Math.abs(centre(1) - centre(0));
  return items.map((_, i) => [centre(i) - size / 2, size]);
}

/** Where a chart that draws its values with helper series (a waterfall) leaves the words for each category. */
export const CATEGORY_TEXT = Symbol('category text');
