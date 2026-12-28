import type { UWidgetSpec, UWidgetMapping, ChartSeriesOption } from '../core/types.js';
import { formatValue, withUnit } from '../core/format.js';
import { infer } from '../core/infer.js';
import { formatOption, timeCategories, toEChartsOption } from './echarts-adapter.js';

/** A chart's values as rows of words. */
export interface ChartTable {
  columns: string[];
  rows: string[][];
  /** Rows left out past `MAX_ROWS`. */
  more: number;
}

/** A longer table is read by nobody row by row, and a chart of many thousand points would weigh its page down. */
const MAX_ROWS = 200;

/** The channels that place a mark, then those that say how much, then what else tells marks apart — the order the columns are read in. */
const CHANNELS = ['x', 'axis', 'label', 'y', 'start', 'end', 'value', 'size', 'opacity', 'color'] as const;
/** Channels whose field names things; the others hold what is measured. */
const NAMES: ReadonlySet<string> = new Set(['x', 'axis', 'label', 'start', 'end', 'color']);

/**
 * What a chart draws, as a table: a column per field its mapping reads, a row per row of its data, the values in the
 * chart's formats. A histogram's rows are its bins and a treemap's its nodes, named by their path. `null` when there is
 * nothing to read — no data, or a chart drawn wholly through `options.echarts`.
 */
export function chartTable(spec: UWidgetSpec, words: { count: string }): ChartTable | null {
  const { widget } = spec;
  const data = Array.isArray(spec.data) ? (spec.data as unknown[]) : [];
  const options = spec.options ?? {};
  const locale = typeof options.locale === 'string' ? options.locale : undefined;
  if (data.length === 0) return null;
  const table = (columns: string[], rows: string[][]): ChartTable => ({ columns, rows: rows.slice(0, MAX_ROWS), more: Math.max(0, rows.length - MAX_ROWS) });
  const measured = formatOption(options.valueAxisFormat) ?? formatOption(options.horizontal ? options.xFormat : options.yFormat);

  if (widget === 'chart.histogram') {
    const { xAxis, series } = toEChartsOption(spec) as { xAxis?: { data: string[] }; series?: { data: number[] }[] };
    if (!xAxis || !series) return null;
    const field = (spec.mapping as UWidgetMapping | undefined)?.value ?? '';
    return table([field, words.count], xAxis.data.map((bin, i) => [bin, formatValue(series[0]!.data[i], measured ?? 'number', locale)]));
  }

  if (widget === 'chart.treemap') {
    const rows: string[][] = [];
    const walk = (nodes: unknown[], path: string) => {
      for (const node of nodes as { name?: unknown; value?: unknown; children?: unknown[] }[]) {
        const name = path + String(node?.name ?? '');
        if (node?.value != null) rows.push([name, formatValue(node.value, 'number', locale)]);
        if (Array.isArray(node?.children)) walk(node.children, `${name} / `);
      }
    };
    walk(data, '');
    return rows.length > 0 ? table(['name', 'value'], rows) : null;
  }

  const rows = data.filter((row): row is Record<string, unknown> => row !== null && typeof row === 'object');
  if (rows.length === 0) return null;
  // A channel the mapping leaves out is guessed as the drawing guesses it — a gantt guesses all of them or none.
  const mapping: Record<string, unknown> = { ...(widget === 'chart.gantt' && spec.mapping ? {} : infer(widget, rows)), ...spec.mapping };
  // A heatmap's and a gantt's y is a category as well.
  const isName = (channel: string) => NAMES.has(channel) || (channel === 'y' && (widget === 'chart.heatmap' || widget === 'chart.gantt'));
  const fields = new Map<string, { head: string; name: boolean }>();
  // A gantt's row is named before what stands on it.
  for (const channel of widget === 'chart.gantt' ? ['y', ...CHANNELS] : CHANNELS) {
    [mapping[channel]].flat().forEach((field, i) => {
      if (typeof field !== 'string' || fields.has(field)) return;
      const series = channel === 'y' && Array.isArray(options.series) ? (options.series as (ChartSeriesOption | undefined)[])[i] : undefined;
      fields.set(field, { head: series?.label ?? field, name: isName(channel) });
    });
  }
  if (fields.size === 0) return null;

  const isCartesian = widget === 'chart.bar' || widget === 'chart.line' || widget === 'chart.area';
  const xField = typeof mapping.x === 'string' ? mapping.x : undefined;
  const times = isCartesian && xField !== undefined ? timeCategories(rows.map((row) => row[xField]), options) : undefined;
  const nameFormat = isCartesian ? formatOption(options.categoryAxisFormat) ?? (options.horizontal ? undefined : formatOption(options.xFormat)) : widget === 'chart.gantt' ? formatOption(options.xFormat) : undefined;
  const write = (value: unknown, field: string, name: boolean, i: number): string => {
    if (value == null || value === '') return '—';
    if (field === xField && times) return times[i]!;
    if (name) return formatValue(value, nameFormat, locale);
    return typeof value === 'number' ? withUnit(formatValue(value, (isCartesian ? measured : undefined) ?? 'number', locale), isCartesian ? options.unit : undefined) : String(value);
  };
  return {
    columns: [...fields.values()].map((f) => f.head),
    rows: rows.slice(0, MAX_ROWS).map((row, i) => [...fields].map(([field, { name }]) => write(row[field], field, name, i))),
    more: Math.max(0, rows.length - MAX_ROWS),
  };
}
