import type { NormalizedMapping, UWidgetMapping, UWidgetSpec } from '../core/types.js';
import { formatValue, localIsoString, withUnit } from '../core/format.js';
import { infer } from '../core/infer.js';
import { getLocaleStrings } from '../core/locale.js';
import { normalizeMapping } from '../core/normalize.js';
import { toEChartsOption } from './echarts-adapter.js';

/** A chart's data as a table: the column names, and each row's cells as written. A column of figures is aligned as figures. */
export interface ChartTable {
  columns: { label: string; numeric: boolean }[];
  rows: string[][];
}

interface Column {
  field: string;
  label: string;
  format?: string;
  unit?: unknown;
  /** The field names or places the point (a category, an x) — a bare number there is written as it is: a year has no thousands separator. */
  key?: boolean;
}

type Row = Record<string, unknown>;

const word = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

/** A figure without a format: every digit it has, grouped as the locale does. */
function figure(value: number, locale: string | undefined): string {
  const options = { maximumSignificantDigits: 15 };
  try {
    return value.toLocaleString(locale, options);
  } catch {
    return value.toLocaleString(undefined, options);
  }
}

function cell(raw: unknown, { format, unit, key }: Column, locale: string | undefined): string {
  const value = raw instanceof Date ? localIsoString(raw.getTime()) : raw;
  const text = !format && !key && typeof value === 'number' && Number.isFinite(value) ? figure(value, locale) : formatValue(value, format, locale);
  return withUnit(text, value == null || value === '' ? undefined : unit);
}

/** A treemap's leaves, each under the names it sits in. */
function leaves(nodes: Row[], above = ''): Row[] {
  return nodes.flatMap((node) => {
    const name = above + String(node.name ?? '');
    return Array.isArray(node.children) && node.children.length > 0 ? leaves(node.children as Row[], `${name} / `) : [{ name, value: node.value }];
  });
}

/**
 * The rows a chart draws, with the names, formats and unit it draws them with — or nothing where there is no data to list.
 * `mapping.columns` names the columns instead, as it does in a table. A histogram lists its bins, as it draws them.
 */
export function chartTable(spec: UWidgetSpec): ChartTable | null {
  if (!Array.isArray(spec.data) || spec.data.length === 0) return null;
  const { widget } = spec;
  const options = (spec.options ?? {}) as Record<string, unknown>;
  const locale = word(options.locale);
  const strings = getLocaleStrings(locale);
  const echarts = options.echarts as Record<string, { name?: unknown } | undefined> | undefined;
  const upright = !options.horizontal;
  // The words and the format of the axis the categories run along, and of the one the values do.
  const [keyAxis, valueAxis] = upright ? ['xAxis', 'yAxis'] : ['yAxis', 'xAxis'];
  const keyFormat = word(options.categoryAxisFormat) ?? word(upright ? options.xFormat : options.yFormat);
  const valueFormat = word(options.valueAxisFormat) ?? word(upright ? options.yFormat : options.xFormat);
  const keyName = word(echarts?.[keyAxis!]?.name);
  const valueName = word(echarts?.[valueAxis!]?.name);

  let rows = spec.data.filter((row): row is Row => row !== null && typeof row === 'object');
  // As the chart reads them: what the mapping leaves out is found in the data (an interval chart's mapping is taken whole).
  const found = spec.mapping && widget === 'chart.gantt' ? undefined : infer(widget, spec.data);
  const m: NormalizedMapping = normalizeMapping({ ...found, ...spec.mapping } as UWidgetMapping);
  const key = (field: string | undefined, label?: string, format?: string): Column[] => (field ? [{ field, label: label ?? field, format, key: true }] : []);
  const value = (field: string | undefined, label?: string, format?: string, unit?: unknown): Column[] => (field ? [{ field, label: label ?? field, format, unit }] : []);

  let columns: Column[];
  if (m.columns) {
    columns = m.columns.map(({ field, label, format, unit }) => ({ field, label: label ?? field, format, unit }));
  } else if (widget === 'chart.histogram') {
    const drawn = toEChartsOption(spec) as { xAxis?: { data?: string[] }; series?: { data?: unknown[] }[] };
    rows = (drawn.xAxis?.data ?? []).map((range, i) => ({ range, count: drawn.series?.[0]?.data?.[i] }));
    columns = [...key('range', keyName ?? strings.tableRange), ...value('count', valueName ?? strings.tableCount)];
  } else if (widget === 'chart.treemap') {
    rows = leaves(rows);
    columns = [...key('name', strings.tableName), ...value('value', strings.tableValue)];
  } else if (widget === 'chart.gantt') {
    columns = [...key(m.y?.[0]), ...key(m.label), ...key(m.start, undefined, word(options.xFormat)), ...key(m.end, undefined, word(options.xFormat)), ...key(m.color)];
  } else if (widget === 'chart.pie' || widget === 'chart.funnel') {
    columns = [...key(m.label), ...value(m.value)];
  } else if (widget === 'chart.scatter') {
    columns = [...key(m.color), ...value(m.x, keyName, keyFormat), ...value(m.y?.[0], valueName, valueFormat), ...value(m.size)];
  } else if (widget === 'chart.heatmap') {
    columns = [...key(m.x, keyName, keyFormat), ...key(m.y?.[0], valueName, valueFormat), ...value(m.value)];
  } else {
    const series = Array.isArray(options.series) ? (options.series as ({ label?: unknown } | undefined)[]) : [];
    const fields = m.y ?? [];
    columns = [
      ...key(m.axis ?? m.x, keyName, keyFormat),
      ...fields.flatMap((field, i) => value(field, word(series[i]?.label) ?? (fields.length === 1 ? valueName : undefined), valueFormat, options.unit)),
    ];
  }
  // A field may stand for two things (an interval's label and its colour); it is one column.
  columns = columns.filter((column, i) => columns.findIndex((c) => c.field === column.field) === i);
  if (columns.length === 0 || rows.length === 0) return null;

  return {
    columns: columns.map(({ field, label }) => ({ label, numeric: rows.every((row) => row[field] == null || typeof row[field] === 'number') })),
    rows: rows.map((row) => columns.map((column) => cell(row[column.field], column, locale))),
  };
}
