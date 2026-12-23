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
  if (!SELECTABLE.has(spec.widget)) return null;
  const axisOf = (key: string) => [option[key]].flat()[0] as { type?: string; data?: unknown[]; axisLabel?: { formatter?: unknown } } | undefined;
  const axis = axisOf('xAxis')?.type === 'category' ? 'x' : axisOf('yAxis')?.type === 'category' ? 'y' : null;
  if (!axis) return null;
  const { data = [], axisLabel } = axisOf(`${axis}Axis`)!;
  const write = axisLabel?.formatter;
  const series = (option.series as { name?: string; data?: unknown[]; label?: unknown }[] | undefined) ?? [];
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

/** Where a chart that draws its values with helper series (a waterfall) leaves the words for each category. */
export const CATEGORY_TEXT = Symbol('category text');
