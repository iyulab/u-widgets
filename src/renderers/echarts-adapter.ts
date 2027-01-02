import { END_DOT_SIZE, END_LABEL_DISTANCE } from './end-label-layout.js';
import type { UWidgetSpec, NormalizedMapping, ReferenceLineOption, ChartSeriesOption, LineStyleKeyword } from '../core/types.js';
import { escapeHtml } from '../core/escape.js';
import { formatValue, localIsoString, parseDateText, plainCodeDigits, withUnit } from '../core/format.js';
import { placeAmong, readTimes, timesFormat } from '../core/times.js';
import { normalizeMapping } from '../core/normalize.js';
import { isDateLikeString } from '../core/utils.js';
import { infer } from '../core/infer.js';
import { labelSteps, stepText, stepTooltip, waterfallSeries, waterfallSteps, type WaterfallStep } from './waterfall.js';
import { CATEGORY_TEXT } from './chart-categories.js';
import { isTone, normalizeTone, type Tone } from '../core/tone.js';
import { splitSeries } from './series-split.js';

interface ConditionalStyleRule {
  field: string;
  above?: number;
  below?: number;
  color: string;
  symbol?: string;
  symbolSize?: number;
}

function matchConditionalStyle(
  row: Record<string, unknown>,
  rules: ConditionalStyleRule[],
): ConditionalStyleRule | undefined {
  for (const rule of rules) {
    const raw = row[rule.field];
    if (raw === undefined || raw === null) continue;
    const val = Number(raw);
    if (Number.isNaN(val)) continue;
    const aboveOk = rule.above === undefined || val > rule.above;
    const belowOk = rule.below === undefined || val < rule.below;
    if (aboveOk && belowOk) return rule;
  }
  return undefined;
}

/**
 * Translate a u-widget spec into an ECharts option object.
 * This is a pure function with no DOM or ECharts dependency.
 *
 * Supports `options.echarts` passthrough: any key-value pairs in
 * `options.echarts` are recursively deep-merged into the generated
 * ECharts option (nested objects merge; `series`, `xAxis` and `yAxis` arrays merge element by element —
 * `series: [{ type: 'line' }]` changes the first generated series rather than replacing it; other arrays
 * replace), allowing full
 * customization — including axis control such as
 * `options.echarts.xAxis.axisLabel` on top of the builder's category data.
 *
 * Limitation: passthrough merges option objects only — it does not register
 * the ECharts component modules those options require. Keys like `dataZoom`,
 * `toolbox`, or `title` (see UNREGISTERED_COMPONENT_KEYS) are merged but stay
 * inactive at runtime, and a one-time console warning is emitted. For heavy
 * interactions (zoom/pan/toolbox), use `@iyulab/flex-chart` instead.
 *
 * Pass `size` (the canvas in pixels) to lay the chart out for it: below about 320×260 a compact
 * layout replaces ECharts' default margins, which otherwise leave a small canvas almost no plot.
 * `<uw-chart>` passes its own size and rebuilds when the layout changes. `textWidth` measures the chart's text in pixels; without it
 * the room for a label beside the plot is estimated from its length.
 */
export function toEChartsOption(spec: UWidgetSpec, size?: ChartSize, textWidth?: TextWidth): Record<string, unknown> {
  const widget = spec.widget;
  const data = spec.data;
  const mapping = spec.mapping ? normalizeMapping(spec.mapping) : undefined;
  const options = spec.options ?? {};

  if (!data) return {};

  let result: Record<string, unknown>;

  switch (widget) {
    case 'chart.bar':
      result = buildCartesian(data, mapping, 'bar', options);
      break;
    case 'chart.line':
      result = buildCartesian(data, mapping, 'line', options);
      break;
    case 'chart.area':
      result = buildCartesian(data, mapping, 'line', { ...options, _area: true });
      break;
    case 'chart.pie':
      result = buildPie(data, mapping, options);
      break;
    case 'chart.scatter':
      result = buildScatter(data, mapping, options);
      break;
    case 'chart.radar':
      result = buildRadar(data, mapping, options);
      break;
    case 'chart.heatmap':
      result = buildHeatmap(data, mapping, options);
      break;
    case 'chart.box':
      result = buildBoxplot(data, mapping, options);
      break;
    case 'chart.funnel':
      result = buildFunnel(data, mapping, options);
      break;
    case 'chart.waterfall':
      result = buildWaterfall(data, mapping, options);
      break;
    case 'chart.treemap':
      result = buildTreemap(data, options);
      break;
    case 'chart.histogram':
      result = buildHistogram(data, mapping, options);
      break;
    case 'chart.gantt':
      result = buildGantt(data, mapping, options);
      break;
    default:
      return {};
  }

  // Apply chart-level options
  if (options.legend === false && result.legend) {
    result.legend = { ...result.legend as Record<string, unknown>, show: false };
  }

  if (options.grid === false) {
    // Hide grid lines on axes (handles both single axis and array)
    const hideGrid = (axis: unknown): unknown => {
      if (!axis || typeof axis !== 'object') return axis;
      if (Array.isArray(axis)) return axis.map(hideGrid);
      return { ...axis as Record<string, unknown>, splitLine: { show: false } };
    };
    if (result.xAxis) result.xAxis = hideGrid(result.xAxis);
    if (result.yAxis) result.yAxis = hideGrid(result.yAxis);
  }

  if (options.animate === false) {
    result.animation = false;
  }

  if (Array.isArray(options.colors) && options.colors.length > 0) {
    result.color = options.colors;
  }

  // Apply axis format options — a format string in the grammar every widget uses (`formatValue`). The value axis also
  // writes the chart's `unit` after each figure.
  const locale = options.locale as string | undefined;
  const isCartesian = widget === 'chart.bar' || widget === 'chart.line' || widget === 'chart.area';
  const waterfall = widget === 'chart.waterfall' && Array.isArray(data) ? readWaterfall(data as Record<string, unknown>[], mapping) : undefined;
  const horizontal = isCartesian && !!options.horizontal;
  const unit = (isCartesian || waterfall) && typeof options.unit === 'string' && options.unit !== '' ? options.unit : undefined;
  const valueOn: 'xAxis' | 'yAxis' = horizontal ? 'xAxis' : 'yAxis';
  const valueFormat = formatOption(options.valueAxisFormat) ?? formatOption(horizontal ? options.xFormat : options.yFormat)
    ?? (unit ? 'number' : undefined);
  applyAxisFormat(result, 'xAxis', formatOption(options.xFormat), locale);
  applyAxisFormat(result, 'yAxis', formatOption(options.yFormat), locale);

  // Semantic aliases: valueAxisFormat / categoryAxisFormat route to the value or category
  // axis regardless of horizontal orientation. In horizontal bar/line/area, the value axis
  // is xAxis and the category axis is yAxis — the reverse of vertical orientation.
  if (isCartesian || waterfall) {
    applyAxisFormat(result, valueOn, unit ? valueFormat : formatOption(options.valueAxisFormat), locale, unit);
    applyAxisFormat(result, valueOn === 'xAxis' ? 'yAxis' : 'xAxis', formatOption(options.categoryAxisFormat), locale);
  }

  // A value axis no format option reached reads its numbers in the widget locale — ECharts writes
  // English grouping and a dot decimal («50,000» reads as fifty on a German page).
  applyLocaleNumberDefaults(result, locale);
  labelReferenceValues(result, locale);

  // A value format the spec gives its value axis — and its unit — is also how the tooltip writes the values.
  if (isCartesian && valueFormat) applyTooltipValueFormat(result, valueFormat, locale, unit);

  // showLabel: true — each bar, point or area step writes its value, in the value format and unit the tooltip uses.
  if (isCartesian && (options.showLabel === true || (options.showLabel === 'total' && widget === 'chart.bar' && !options.stack))) {
    applyValueLabels(result, widget, options, valueFormat, locale, unit);
  }
  if (widget === 'chart.bar' && options.stack && options.showLabel === 'total') applyStackTotals(result, options, valueFormat, locale, unit);

  if (waterfall) {
    const format = valueFormat ? buildAxisFormatter(valueFormat, locale, false, unit) : localeFormatters(locale).axisFormatter;
    result.tooltip = { ...(result.tooltip as Record<string, unknown>), formatter: stepTooltip(waterfall, format) };
    if (options.showLabel === true) labelSteps(result.series as Record<string, unknown>[], waterfall, format);
    (result as Record<symbol, unknown>)[CATEGORY_TEXT] = waterfall.map((step) => stepText(step, format));
  }

  if (isCartesian && options.lastValue === true) formatLastValues(result, valueFormat, locale, unit);

  // valueAxisZero: false — the value axis spans the data instead of always reaching zero, for a series that
  // moves far from zero (a control chart around its centre line, a process temperature). ECharts calls it `scale`.
  if (isCartesian && options.valueAxisZero === false) {
    const valueKey: 'xAxis' | 'yAxis' = options.horizontal ? 'xAxis' : 'yAxis';
    const spanData = (axis: unknown): unknown =>
      Array.isArray(axis) ? axis.map(spanData) : axis && typeof axis === 'object' ? { ...(axis as Record<string, unknown>), scale: true } : axis;
    if (result[valueKey]) result[valueKey] = spanData(result[valueKey]);
  }

  if (isCartesian) reachReferenceLines(result, options);
  if (widget === 'chart.scatter') reachMeasuredAxes(result, ['xAxis', 'yAxis']);
  else if (widget === 'chart.gantt' || (isCartesian && (options.xAxisType === 'value' || options.xAxisType === 'time'))) reachMeasuredAxes(result, ['xAxis']);

  // valueAxis: false — the bars carry their values (showLabel), so the axis beside them says nothing more.
  if ((isCartesian || waterfall) && options.valueAxis === false) {
    const hide = (a: unknown) => ({ ...(a as Record<string, unknown>), show: false, splitLine: { show: false } });
    const axis = result[valueOn];
    result[valueOn] = Array.isArray(axis) ? axis.map(hide) : hide(axis);
  }
  if (waterfall && size) wrapCategoryNames(result, size);

  // Axis config placed at options top-level (instead of options.echarts) is dropped — warn.
  warnMisplacedAxisOptions(options);

  if (result.xAxis && result.yAxis) fitCartesianGrid(result, textWidth);
  if (chartLayoutKey(size)) applyCompactLayout(result, widget, options, size!, textWidth);
  if (size && size.width > 0) fitBandLabels(result, size, textWidth);
  if (widget === 'chart.gantt' && result.yAxis && size && size.width > 0 && size.height > 0) fitGanttRows(result, size, textWidth);
  if (widget === 'chart.pie' && size && size.width > 0 && size.height > 0) {
    partPieAndLegend(result, options, size, textWidth);
    centreWithPie(result, size.width);
  }

  // Apply echarts passthrough: recursive deep-merge onto the generated option.
  const passthrough = options.echarts as Record<string, unknown> | undefined;
  if (passthrough && typeof passthrough === 'object') {
    warnUnregisteredComponentKeys(passthrough);
    result = deepMerge(result, passthrough, ELEMENTWISE_KEYS);
    followLegendToFoot(result, passthrough);
    // An axis or a tooltip only the passthrough declares (a chart drawn wholly through options.echarts) gets the
    // locale default too — only where no formatter is set, so one given there still wins.
    applyLocaleNumberDefaults(result, locale);
  }
  applyPointerFormat(result, locale);
  if (result.xAxis) result.xAxis = settleXAxis(result.xAxis);
  // A tooltip left of a finger near the middle of a phone ran off the canvas, which the element clips.
  if (result.tooltip && !Array.isArray(result.tooltip)) result.tooltip = { confine: true, ...(result.tooltip as object) };

  // Guard series-type false affordance: catches both options.series[i].type
  // overrides and options.echarts.series passthrough at the final assembly point.
  warnUnregisteredSeriesTypes(result.series);

  return result;
}

/** Room for one line of tick labels between an x axis and its name; ECharts 6 moves the name further off labels that need more. */
const AXIS_NAME_GAP = 28;

/**
 * An x axis's name goes under the axis, centred. Beside its end — ECharts' own place — the plot gives up the name's whole width: a
 * third of a phone's canvas was left to the curve. A spec that names a place keeps it.
 *
 * A value axis picks its ticks without knowing how wide the numbers are, so long ones (200.000 … 700.000 on a phone) were
 * written over each other; those with no room are left out.
 */
function settleXAxis(axis: unknown): unknown {
  if (Array.isArray(axis)) return axis.map(settleXAxis);
  if (!axis || typeof axis !== 'object') return axis;
  const { name, nameLocation, type, axisLabel } = axis as { name?: unknown; nameLocation?: unknown; type?: unknown; axisLabel?: object };
  return {
    ...(name && nameLocation === undefined ? { nameGap: AXIS_NAME_GAP, ...(axis as object), nameLocation: 'middle' } : axis),
    ...(type === 'value' && { axisLabel: { hideOverlap: true, ...axisLabel } }),
  };
}

/**
 * The room a chart's mark lines need outside the plot: a label (a reference line, gantt's makespan) sits above the plot's
 * top edge — or, for a y line whose label goes past the plot's right end, beside it, as wide as its words.
 */
function markLineRoom(result: Record<string, unknown>, textWidth?: TextWidth): { markLineLabel: number; besideRight: number } {
  const markLines = ((result.series as Record<string, unknown>[] | undefined) ?? []).flatMap((s) => ((s.markLine as { data?: Record<string, unknown>[] } | undefined)?.data ?? []))
    // A line between two points has no label.
    .filter((m) => !Array.isArray(m));
  const besideRight = Math.max(0, ...markLines
    .filter((m) => m.yAxis !== undefined && (m.label as { position?: string } | undefined)?.position === 'end')
    // Without a formatter the words are the line's value.
    .map((m) => String((m.label as { formatter?: unknown }).formatter ?? m.yAxis))
    .map((words) => Math.ceil(textWidth?.(words) ?? words.length * 12) + 8));
  // A value written over a bar that reaches the plot's top — the last point's, or a bar's where no axis label holds the room.
  const hiddenAxis = [result.yAxis].flat().some((a) => (a as { show?: boolean } | undefined)?.show === false);
  const wordsAbove = ((result.series as Record<string, unknown>[] | undefined) ?? [])
    .some((s) => s.markPoint !== undefined || (hiddenAxis && (s.label as { show?: boolean } | undefined)?.show === true));
  return { markLineLabel: markLines.length > 0 || wordsAbove ? 14 : 0, besideRight };
}

/** Between a legend and what stands beside it. */
const LEGEND_GAP = 8;
/** A pie smaller than this across is not worth a legend beside it. */
const PIE_MIN_DIAMETER = 80;

/**
 * On a narrow canvas a pie's legend, on the left, stood over the names beside the slices or over the pie. Where they would
 * meet, the slices' own names say what the legend repeats, so it goes; where those names are not drawn or have no room to be
 * whole, or the spec asks for the legend (`legend: true`), the legend names the slices alone and the pie moves into the room
 * beside it. Nothing changes where they do not meet, nor where the spec lays out the legend or the series itself.
 */
function partPieAndLegend(result: Record<string, unknown>, options: Record<string, unknown>, size: ChartSize, textWidth?: TextWidth): void {
  const legend = result.legend as { show?: boolean; left?: unknown; itemWidth?: number; itemGap?: number } | undefined;
  const given = options.echarts as Record<string, unknown> | undefined;
  const series = (result.series as Record<string, unknown>[] | undefined)?.[0];
  if (!legend || legend.show === false || !series || given?.legend || given?.series) return;

  const { width, height } = size;
  const slices = series.data as { name: string; value: number }[];
  const wide = (text: string, part?: 'legend') => textWidth?.(text, part) ?? roughWidth(text);
  const compact = legend.itemWidth !== undefined;
  // The legend's rows: ECharts 6 stands them on the foot, 22px apart; the compact layout in the middle, 19px apart.
  const step = compact ? 19 : 22;
  const last = compact ? height / 2 + ((slices.length - 1) * step) / 2 : height - 27;
  const rows = slices.map(({ name }, i) => ({
    y: last - (slices.length - 1 - i) * step,
    right: (compact ? 4 : 0) + 5 + (legend.itemWidth ?? 25) + 5 + wide(name, compact ? undefined : 'legend'),
  }));
  const legendRight = Math.max(0, ...rows.map(({ right }) => right));

  const radii = [series.radius].flat() as string[];
  const reach = (percent: string) => (parseFloat(percent) / 100) * (Math.min(width, height) / 2);
  const outer = reach(radii[radii.length - 1]!);
  const cx = (parseFloat((series.center as string[] | undefined)?.[0] ?? '50%') / 100) * width;
  const cy = height / 2;
  const named = (series.label as { show?: boolean }).show !== false;

  let meet = rows.some(({ y, right }) => Math.hypot(Math.max(0, cx - right), Math.max(0, Math.abs(y - cy) - 7)) < outer + LEGEND_GAP / 2);
  let whole = named;
  if (named) {
    const total = slices.reduce((sum, { value }) => sum + (value > 0 ? value : 0), 0);
    let before = 0;
    for (const { name, value } of slices) {
      const angle = total > 0 ? (2 * Math.PI * (before + Math.max(0, value) / 2)) / total : 0;
      before += Math.max(0, value);
      // The name's end nearest the legend: past the slice's edge by its line (8 + 6) and the gap to the words (4).
      const reaches = (outer + 8) * Math.abs(Math.sin(angle)) + 10 + wide(name);
      if (reaches > width / 2 - 2) whole = false;
      const left = cx - reaches;
      const at = cy - (outer + 8) * Math.cos(angle);
      if (Math.sin(angle) < 0 && rows.some(({ y, right }) => left < right + LEGEND_GAP && Math.abs(y - at) < 16)) meet = true;
    }
  }
  if (!meet) return;

  const room = width - legendRight - 2 * LEGEND_GAP;
  if ((whole && options.legend !== true) || room < PIE_MIN_DIAMETER) {
    result.legend = { ...legend, show: false };
    if (!named) result.series = [{ ...series, center: ['50%', '50%'] }];
    return;
  }
  const scale = Math.min(1, room / 2 / outer);
  result.series = [{
    ...series,
    radius: Array.isArray(series.radius) ? radii.map((r) => Math.floor(reach(r) * scale)) : Math.floor(outer * scale),
    center: [Math.round(legendRight + LEGEND_GAP + room / 2), '50%'],
    label: { show: false },
    labelLine: { show: false },
  }];
}

/** The words in a donut's hole stand on the canvas, not on the pie: where the pie has moved aside, they go with it. */
function centreWithPie(result: Record<string, unknown>, width: number): void {
  const centre = ((result.series as { center?: (string | number)[] }[] | undefined)?.[0]?.center ?? [])[0];
  if (centre === undefined || centre === '50%' || !Array.isArray(result.graphic)) return;
  const x = typeof centre === 'number' ? centre : (parseFloat(centre) / 100) * width;
  // Its texts are centred on their own x, so the group is placed by the pie's centre, not by its edge.
  result.graphic = (result.graphic as { left?: unknown }[]).map(({ left: _left, ...group }) => ({ ...group, x }));
}

/** Under this width a name broken into lines is a column of single letters. */
const WRAP_MIN_WIDTH = 32;

/** About how wide a text is drawn at the axis's size: a CJK letter is a square, others half of one. */
const roughWidth = (text: string): number => [...text].reduce((w, c) => w + (c > '\u2e7f' ? 12 : 7), 0);

/**
 * A waterfall's steps are few and their names are the statement — «Revenue», «Materials» — so a name wider than its bar's
 * place goes on to a second line instead of being left out.
 */
function wrapCategoryNames(result: Record<string, unknown>, size: ChartSize): void {
  const axis = result.xAxis as { data: unknown[]; axisLabel?: object };
  const value = [result.yAxis].flat()[0] as { show?: boolean; axisLabel?: { formatter?: (v: number) => string } };
  const levels = (result.series as { data: unknown[] }[]).flatMap((s) => s.data)
    .map((c) => Math.round(Number((c as { value?: number } | null)?.value ?? c))).filter(Number.isFinite);
  const ticks = value.show === false ? 0 : Math.max(0, ...levels.map((v) => roughWidth(value.axisLabel?.formatter?.(v) ?? String(v)))) + 8;
  const width = Math.floor((size.width - 32 - ticks) / axis.data.length) - 4;
  if (width < WRAP_MIN_WIDTH) return;
  result.xAxis = { ...axis, axisLabel: { ...axis.axisLabel, interval: 0, width, overflow: 'break' } };
}

/**
 * Lay a chart with axes out to its canvas: the axis labels and names inside the canvas, with margins that leave room only
 * for what sits outside the plot — a legend on top, a reference line's label. ECharts' own grid reserves 60px above,
 * 60px below and a tenth of the width each side whatever the chart holds, so a chart a few hundred pixels tall drew its
 * plot in about half its canvas. A grid the builder set (a heatmap's room for its colour scale) is kept over this.
 */
function fitCartesianGrid(result: Record<string, unknown>, textWidth?: TextWidth): void {
  const legend = result.legend as Record<string, unknown> | undefined;
  const legendVisible = !!legend && legend.show !== false;
  // On top, where the room is left for it — ECharts 6 puts a legend at the foot by default, over the axis labels.
  if (legendVisible && legend.top === undefined && legend.bottom === undefined) result.legend = { ...legend, top: 0 };
  const { markLineLabel, besideRight } = markLineRoom(result, textWidth);
  result.grid = {
    top: (legendVisible ? 40 : 20) + markLineLabel,
    right: 20 + besideRight,
    bottom: 12,
    left: 12,
    outerBoundsMode: 'same',
    outerBoundsContain: 'all',
    ...(result.grid as Record<string, unknown> | undefined),
  };
}

/** The size of an axis's words, the smallest they are shrunk to, and the height of the row of tick labels under a plot (px). */
const AXIS_FONT = 12;
const AXIS_FONT_MIN = 9;
const TICK_ROW = 22;
type GanttLine = { xAxis?: unknown; label?: { formatter?: unknown; position?: string; distance?: number; show?: boolean } };

/** Names in the smallest size still read apart in rows this high (px); in lower ones the tick labels go, for the rows' room. */
const GANTT_NAMED_ROW = 7.5;
/** A gantt's row at least this high keeps the usual gap between rows; lower ones give it up to the bars. */
const GANTT_ROOMY_ROW = 24;

/**
 * A gantt's rows in the height they have. Each row is a thing of its own, so its name is not one of many ticks to thin out: names
 * get smaller before any is left out. On a canvas where the rows are low, the room above the plot — an empty margin and the words
 * of a reference line — goes to the rows, and those words stand in the row of tick labels, whose ticks make way for them.
 */
function fitGanttRows(result: Record<string, unknown>, size: ChartSize, textWidth?: TextWidth): void {
  const yAxis = result.yAxis as { data: string[]; axisLabel?: object };
  const xAxis = result.xAxis as { min?: number; max?: number; axisLabel?: { formatter?: unknown } };
  const grid = result.grid as { top: number; bottom: number; left: number; right: number };
  const rows = Math.max(1, yAxis.data.length);
  const wide = (text: string) => textWidth?.(text) ?? roughWidth(text);
  let pitch = (size.height - grid.top - grid.bottom - TICK_ROW) / rows;
  const lines = (result.series as Record<string, unknown>[]).flatMap((s) => ((s.markLine as { data?: GanttLine[] } | undefined)?.data ?? [])).filter((l) => l.xAxis !== undefined);
  if (pitch < GANTT_ROOMY_ROW) {
    const legend = (result.legend as { show?: boolean } | undefined)?.show !== false && result.legend !== undefined;
    const top = legend ? grid.top - (lines.length > 0 ? 14 : 0) : 4;
    result.grid = { ...grid, top, bottom: 4 };
    pitch = (size.height - top - 4 - TICK_ROW) / rows;
    if (pitch < GANTT_NAMED_ROW) {
      pitch = (size.height - top - 4) / rows;
      result.xAxis = { ...xAxis, axisLabel: { ...xAxis.axisLabel, show: false } };
      for (const line of lines) line.label = { ...line.label, show: false };
    }
    for (const line of lines) line.label = { ...line.label, position: 'end', distance: 8 };
    const tick = xAxis.axisLabel?.formatter;
    if (lines.length > 0 && result.xAxis === xAxis && typeof tick === 'function') {
      const ends = (result.series as { data: { value: number[] }[] }[]).flatMap((s) => s.data.flatMap((d) => d.value.slice(1)));
      const from = xAxis.min ?? ends.reduce((a, b) => Math.min(a, b));
      const to = xAxis.max ?? ends.reduce((a, b) => Math.max(a, b));
      const plot = size.width - grid.left - grid.right - Math.max(0, ...yAxis.data.map(wide)) - 8;
      const px = plot / (to - from || 1);
      const words = lines.map((l) => ({ at: Number(l.xAxis), half: wide(String(l.label?.formatter ?? l.xAxis)) / 2 }));
      const whole = (value: number, index: number, extra?: unknown): string => String(tick(value, index, extra));
      // A tick's own style tags (`{primary|…}`) take no room.
      const meets = (value: number, text: string) => words.some((w) => Math.abs(w.at - value) * px < w.half + wide(text.replace(/^\{\w+\||\}$/g, '')) / 2 + 6);
      result.xAxis = { ...xAxis, axisLabel: { ...xAxis.axisLabel, formatter: Object.assign((value: number, index: number, extra?: unknown) => {
        const text = whole(value, index, extra);
        return meets(value, text) ? '' : text;
      }, { whole }) } };
    }
  }
  const fontSize = Math.max(AXIS_FONT_MIN, Math.min(AXIS_FONT, Math.floor(pitch)));
  result.yAxis = { ...yAxis, axisLabel: { ...yAxis.axisLabel, ...(pitch >= GANTT_NAMED_ROW && { interval: 0, hideOverlap: false }), ...(fontSize < AXIS_FONT && { fontSize }) } };
}

/**
 * A spec that moves a fitted chart's legend to the foot (`options.echarts.legend.bottom`) and lays out no grid of its
 * own gets the legend's room moved with it — below the axis labels instead of above the plot.
 */
function followLegendToFoot(result: Record<string, unknown>, passthrough: Record<string, unknown>): void {
  const legend = passthrough.legend as Record<string, unknown> | undefined;
  const grid = result.grid as Record<string, unknown> | undefined;
  if (!legend || legend.bottom === undefined || legend.top !== undefined) return;
  if (!grid || grid.outerBoundsMode !== 'same' || passthrough.grid !== undefined) return;
  result.grid = { ...grid, top: (grid.top as number) - 20, bottom: (grid.bottom as number) + 28 };
}

/**
 * Say a built option's layout in the words of the ECharts that draws it. The grid is fitted with ECharts 6's outer bounds, which
 * 5.x does not know — its axis labels ran off the canvas — and `containLabel`, its word for it, is one 6 warns about. A radar's
 * legend, at the foot of a smaller web in 6, stood over the top axis name in 5.
 */
export function fitToVersion(option: Record<string, unknown>, version: string): void {
  if (!(parseInt(version, 10) < 6)) return;
  const grid = option.grid as Record<string, unknown> | undefined;
  if (grid?.outerBoundsMode === 'same') option.grid = { containLabel: true, ...grid };
  const legend = option.legend as Record<string, unknown> | undefined;
  if (option.radar && legend && legend.top === undefined && legend.bottom === undefined) {
    option.legend = { ...legend, bottom: 16 };
    option.radar = { radius: '50%', ...(option.radar as Record<string, unknown>) };
  }
}

/** The width of a text in the chart's own font, in pixels — `undefined` where it cannot be measured. A legend's words are drawn in
 *  the label size, larger than the caption size of the rest: they are measured as `legend`. */
type TextWidth = (text: string, part?: 'legend') => number | undefined;

/** The pixel size of the canvas a chart is drawn into. */
export interface ChartSize {
  width: number;
  height: number;
}

/**
 * Below these sizes ECharts' default layout leaves no room for the plot — the grid alone reserves
 * 65px above and 80px below, so a 140px-tall line chart drew a plot about 0px high with its value
 * labels stacked on each other. Charts this small get a compact layout instead.
 */
const COMPACT_MAX_HEIGHT = 260;
const COMPACT_MAX_WIDTH = 320;
/** Under this height a legend costs more plot than it explains; tooltips still name each series. */
const LEGEND_MIN_HEIGHT = 140;
/** A side legend next to a pie or funnel needs at least this much width to leave room for the shape. */
const SIDE_LEGEND_MIN_WIDTH = 280;

/**
 * Which compact layout a canvas size calls for, as a stable key — `''` when none does. A host that
 * re-renders on resize compares keys to rebuild the option only when the layout actually changes.
 */
export function chartLayoutKey(size: ChartSize | undefined): string {
  if (!size || size.width <= 0 || size.height <= 0) return '';
  if (size.height >= COMPACT_MAX_HEIGHT && size.width >= COMPACT_MAX_WIDTH) return '';
  return [
    'compact',
    size.height < LEGEND_MIN_HEIGHT ? 'no-legend' : 'legend',
    size.width < SIDE_LEGEND_MIN_WIDTH ? 'narrow' : 'wide',
    size.height < 160 ? 'short' : 'tall',
  ].join(':');
}

const COMPACT_LEGEND = {
  itemWidth: 12,
  itemHeight: 8,
  itemGap: 8,
  textStyle: { fontSize: 11 },
};

/**
 * Re-lay a built option for a small canvas: tight margins that still contain the axis labels,
 * fewer value ticks, overlapping category labels dropped, legends shrunk or hidden, and pie or
 * funnel labels moved off the outside of the shape (where they ran past the canvas edge).
 * Runs before the `options.echarts` passthrough, so anything the spec sets there still wins.
 */
function applyCompactLayout(
  result: Record<string, unknown>,
  widget: string,
  options: Record<string, unknown>,
  size: ChartSize,
  textWidth?: TextWidth,
): void {
  const showLegend = size.height >= LEGEND_MIN_HEIGHT;
  const sideLegend = showLegend && size.width >= SIDE_LEGEND_MIN_WIDTH;
  const legend = result.legend as Record<string, unknown> | undefined;
  const legendVisible = !!legend && legend.show !== false;

  if (result.xAxis && result.yAxis) {
    const splitNumber = size.height < 160 ? 2 : 3;
    const compactAxis = (axis: unknown): unknown => {
      if (!axis || typeof axis !== 'object') return axis;
      if (Array.isArray(axis)) return axis.map(compactAxis);
      const a = axis as Record<string, unknown>;
      const labels = (a.axisLabel as Record<string, unknown> | undefined) ?? {};
      return a.type === 'category'
        ? { ...a, axisLabel: { ...labels, hideOverlap: true } }
        : { ...a, splitNumber, axisLabel: { ...labels, hideOverlap: true } };
    };
    result.xAxis = compactAxis(result.xAxis);
    result.yAxis = compactAxis(result.yAxis);

    const keepLegend = legendVisible && showLegend;
    if (legend) result.legend = keepLegend ? { ...legend, top: 0, ...COMPACT_LEGEND } : { ...legend, show: false };
    if (result.visualMap) result.visualMap = { ...(result.visualMap as Record<string, unknown>), show: false };
    const { markLineLabel, besideRight } = markLineRoom(result, textWidth);
    // 'same' + 'all': the rect below is the outer bound, and the axis labels and names are fitted inside it.
    result.grid = {
      ...(result.grid as Record<string, unknown> | undefined),
      top: (keepLegend ? 28 : 12) + markLineLabel,
      right: 12 + besideRight,
      bottom: 8,
      left: 8,
      outerBoundsMode: 'same',
      outerBoundsContain: 'all',
    };
    return;
  }

  if (widget === 'chart.pie' || widget === 'chart.funnel') {
    if (legend) {
      result.legend = legendVisible && sideLegend
        ? { ...legend, orient: 'vertical', left: 4, top: 'middle', ...COMPACT_LEGEND }
        : { ...legend, show: false };
    }
    const offset = legendVisible && sideLegend;
    result.series = (result.series as Record<string, unknown>[]).map((s) => {
      if (widget === 'chart.pie') {
        const outsideLabels = options.showLabel !== false;
        return {
          ...s,
          radius: options.donut ? ['42%', '72%'] : '72%',
          center: [offset ? '64%' : '50%', '50%'],
          // Outside labels and their leader lines need room the canvas no longer has.
          ...(outsideLabels ? { label: { show: false }, labelLine: { show: false } } : {}),
        };
      }
      return { ...s, top: 8, bottom: 8, right: 8, left: offset ? '38%' : 8 };
    });
    return;
  }

  if (widget === 'chart.radar') {
    const keepLegend = legendVisible && showLegend;
    if (legend) result.legend = keepLegend ? { ...legend, top: 0, ...COMPACT_LEGEND } : { ...legend, show: false };
    // With a legend on top, the chart moves down so the top axis name clears it.
    const radar = result.radar as Record<string, unknown>;
    result.radar = {
      ...radar,
      radius: keepLegend ? '56%' : '62%',
      center: ['50%', keepLegend ? '58%' : '50%'],
      axisName: { fontSize: 10 },
    };
    return;
  }

  if (widget === 'chart.treemap') {
    result.series = (result.series as Record<string, unknown>[]).map((s) => ({
      ...s, top: 0, bottom: 0, left: 0, right: 0, breadcrumb: { show: false },
    }));
  }
}

/**
 * Top-level ECharts option keys whose component modules u-widgets does NOT
 * register (tree-shakeable build — see echarts.use([...]) in uw-chart.ts).
 * Passing them via `options.echarts` merges the option but the feature stays
 * inactive at runtime, so we warn to avoid a false affordance.
 * Heavy interactions (zoom/pan/toolbox) belong to @iyulab/flex-chart.
 */
const UNREGISTERED_COMPONENT_KEYS = new Set([
  'title', 'dataZoom', 'toolbox', 'brush', 'timeline', 'calendar',
  'dataset', 'polar', 'geo', 'singleAxis', 'parallel',
  'parallelAxis', 'axisPointer', 'aria',
]);

const warnedKeys = new Set<string>();

const warnedMisplacedAxis = new Set<string>();

/**
 * Axis config belongs under `options.echarts`, which is deep-merged onto the
 * builder-generated axis. A bare top-level `options.xAxis` / `options.yAxis` is
 * NOT merged and is silently dropped — several consumers passed `options.xAxis.name`
 * for months without effect. Surface the misplacement (warn-once per axis) with the
 * exact corrected path. Same false-affordance guard class as UNREGISTERED_COMPONENT_KEYS.
 */
function warnMisplacedAxisOptions(options: Record<string, unknown>): void {
  for (const axis of ['xAxis', 'yAxis'] as const) {
    if (options[axis] == null || warnedMisplacedAxis.has(axis)) continue;
    warnedMisplacedAxis.add(axis);
    console.warn(
      `[@iyulab/u-widgets] options.${axis} is ignored — axis config must go under ` +
      `options.echarts.${axis} (deep-merged onto the generated axis), e.g. ` +
      `options: { echarts: { ${axis}: { axisLabel: { interval: 0, rotate: 30 } } } }.`,
    );
  }
}

function warnUnregisteredComponentKeys(passthrough: Record<string, unknown>): void {
  for (const key of Object.keys(passthrough)) {
    if (!UNREGISTERED_COMPONENT_KEYS.has(key) || warnedKeys.has(key)) continue;
    warnedKeys.add(key);
    console.warn(
      `[@iyulab/u-widgets] options.echarts.${key} requires an ECharts component that ` +
      `u-widgets does not register (tree-shakeable build). The option is merged ` +
      `but will not work at runtime. For heavy interactions (zoom/pan/toolbox), ` +
      `use @iyulab/flex-chart instead.`,
    );
  }
}

/**
 * ECharts series `type` values whose chart modules u-widgets registers
 * (see echarts.use([...]) in uw-chart.ts). A series requesting any other type —
 * via `options.series[i].type` override or an `options.echarts.series[].type`
 * passthrough — merges into the option but renders nothing at runtime (ECharts
 * emits its own "Series <type> is used but not imported" warning), so we surface
 * a u-widgets message that names the fix. Symmetric with UNREGISTERED_COMPONENT_KEYS,
 * which guards the same false-affordance class for top-level component keys.
 */
const REGISTERED_SERIES_TYPES = new Set([
  'bar', 'line', 'pie', 'scatter', 'radar',
  'heatmap', 'boxplot', 'funnel', 'treemap', 'custom',
]);

const warnedSeriesTypes = new Set<string>();

function warnUnregisteredSeriesTypes(series: unknown): void {
  const list = Array.isArray(series) ? series : series != null ? [series] : [];
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    const type = (s as Record<string, unknown>).type;
    if (typeof type !== 'string' || REGISTERED_SERIES_TYPES.has(type) || warnedSeriesTypes.has(type)) continue;
    warnedSeriesTypes.add(type);
    console.warn(
      `[@iyulab/u-widgets] series type "${type}" requires an ECharts chart module that ` +
      `u-widgets does not register (tree-shakeable build). The series is merged ` +
      `but will not render at runtime. For advanced chart types, ` +
      `use @iyulab/flex-chart instead.`,
    );
  }
}

/** The colour `options.colors` gives a value by name (`{ "Late": "#dc2626" }`); a list of colours names none, nor does a tone no theme was read for. */
function namedColor(options: Record<string, unknown>, value: unknown): string | undefined {
  const { colors } = options;
  if (!isPlainObject(colors) || value == null) return undefined;
  const color = Object.prototype.hasOwnProperty.call(colors, String(value)) ? colors[String(value)] : undefined;
  return typeof color === 'string' && color !== '' && !isTone(color) ? color : undefined;
}

function namedStyle(options: Record<string, unknown>, value: unknown): { itemStyle?: { color: string } } {
  const color = namedColor(options, value);
  return color ? { itemStyle: { color } } : {};
}

/** The colour of a mark whose row holds a tone (`mapping.tone`). */
const toneColor = (tone: Tone): string => `var(--u-widget-tone-${tone})`;

/** The tones that ask for a reader's attention — what a line of many points marks when it has no room for a dot on each. */
const ASKS: ReadonlySet<Tone> = new Set(['watch', 'warn', 'alarm']);

const LINE_STYLE_KEYWORDS: readonly LineStyleKeyword[] = ['solid', 'dashed', 'dotted'];

/**
 * `options.series[i].lineStyle` → an ECharts `lineStyle` object. A keyword (`'dashed'`) is the
 * same vocabulary `referenceLines[].style` takes; an object passes through. Anything else is
 * dropped with a dev warning — spread as-is, a string would become `{0: 'd', 1: 'a', …}` and the
 * line would stay solid with no sign why.
 */
function seriesLineStyle(value: unknown, index: number): Record<string, unknown> | undefined {
  if (value == null) return undefined;
  if (LINE_STYLE_KEYWORDS.includes(value as LineStyleKeyword)) return { type: value };
  if (typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  console.warn(`[@iyulab/u-widgets] chart: options.series[${index}].lineStyle ${JSON.stringify(value)} is ignored — use ${LINE_STYLE_KEYWORDS.join(', ')} or a lineStyle object`);
  return undefined;
}

/**
 * A reference line on the value axis is part of what the chart says — a contract limit, a target the data has
 * not reached yet — but ECharts sizes the axis to the data alone, so a line beyond it is not drawn at all. Where
 * one lies past the data, the axis is taken out to a round number just beyond it. Stacked series are left to
 * ECharts: their extent is the stack's sum, not any one series'.
 */
function reachReferenceLines(result: Record<string, unknown>, options: Record<string, unknown>): void {
  const key = options.horizontal ? 'xAxis' : 'yAxis';
  const lines = ((options.referenceLines as ReferenceLineOption[] | undefined) ?? [])
    .filter((rl) => (rl.axis ?? 'y') === key[0])
    .flatMap((rl) => [rl.value, rl.to].filter((v): v is number => typeof v === 'number'));
  const series = (result.series as Record<string, unknown>[] | undefined) ?? [];
  if (!lines.length || series.some((s) => s.stack)) return;
  const data = series
    .flatMap((s) => (Array.isArray(s.data) ? s.data : []).map((p) => {
      const v = (p as { value?: unknown } | null)?.value ?? p;
      // An `[x, y]` point (a numeric x axis) — the value is y.
      return Array.isArray(v) ? v[1] : v;
    }))
    .filter((v): v is number => typeof v === 'number');
  const axis = [result[key]].flat()[0] as Record<string, unknown> | undefined;
  if (axis) reachAxis(axis, lines, data);
}

/** The same for the axes that measure besides a cartesian chart's value axis: a gantt's x, a line's over numbers, both of a scatter. */
function reachMeasuredAxes(result: Record<string, unknown>, keys: readonly ('xAxis' | 'yAxis')[]): void {
  const series = (result.series as Record<string, unknown>[] | undefined) ?? [];
  const marks = series.flatMap((s) => [
    ...((s.markLine as { data?: Record<string, unknown>[] } | undefined)?.data ?? []),
    ...((s.markArea as { data?: Record<string, unknown>[][] } | undefined)?.data ?? []).flat(),
  ]);
  const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  for (const key of keys) {
    const dim = key === 'xAxis' ? 0 : 1;
    const axis = [result[key]].flat()[0] as Record<string, unknown> | undefined;
    if (axis?.type !== 'value' && axis?.type !== 'time') continue;
    const data = series.flatMap((s) => {
      // A custom series says which of its values lie on the axis (a gantt's start and end).
      const dims = [((s.encode as Record<string, number | number[]> | undefined)?.[key[0]!] ?? dim)].flat();
      return (Array.isArray(s.data) ? s.data : []).flatMap((p) => {
        const v = (p as { value?: unknown } | null)?.value ?? p;
        return Array.isArray(v) ? dims.map((d) => v[d]) : [];
      });
    }).filter(isNumber);
    reachAxis(axis, marks.map((m) => m[key]).filter(isNumber), data);
  }
}

/** Takes an axis out past the data to the `lines` that lie beyond it. */
function reachAxis(axis: Record<string, unknown>, lines: readonly number[], data: readonly number[]): void {
  if (!lines.length || !data.length) return;
  const least = (values: readonly number[]) => values.reduce((a, b) => Math.min(a, b));
  const most = (values: readonly number[]) => values.reduce((a, b) => Math.max(a, b));
  const lo = least(lines), hi = most(lines), min = least(data), max = most(data);
  if (axis.type === 'time') {
    // An instant has no round number to end at; the line only stands clear of the plot's edge.
    const room = (Math.max(hi, max) - Math.min(lo, min)) / 50;
    if (hi > max) axis.max = hi + room;
    if (lo < min) axis.min = lo - room;
    return;
  }
  if (hi > max) axis.max = roundAway(hi + (hi - Math.min(0, min)) / 50, 1);
  if (lo < min && (axis.scale || lo < 0)) axis.min = roundAway(lo - (Math.max(0, max) - lo) / 50, -1);
}

/** A round number past `x` in `direction` (1 up, -1 down): to two significant figures, as axis labels read. */
function roundAway(x: number, direction: 1 | -1): number {
  if (x === 0) return 0;
  const step = 10 ** (Math.floor(Math.log10(Math.abs(x))) - 1);
  return (direction > 0 ? Math.ceil(x / step) : Math.floor(x / step)) * step;
}

/** The value a reference line was given, on its mark-line item — a histogram's coordinate is a bin index instead. */
const REFERENCE_VALUE = Symbol('reference value');

/**
 * `options.referenceLines` → an ECharts `markLine` (placed on the first series).
 *
 * @param toX - Maps an `axis: 'x'` value to the axis coordinate (a histogram's bin index, a
 *   gantt's timestamp). Identity by default.
 * @param xLabelPosition - Where an x line's label sits; `'end'` unless the y axis is inverted.
 */
function buildMarkLine(
  refLines: ReferenceLineOption[],
  toX: (value: number | string) => unknown = (v) => v,
  xLabelPosition = 'end',
  yLabelPosition: (value: number | string) => string = () => 'insideEndTop',
): Record<string, unknown> {
  return {
    silent: true,
    symbol: 'none',
    data: refLines.map((rl) => {
      const item: Record<string | symbol, unknown> = rl.axis === 'x' ? { xAxis: toX(rl.value) } : { yAxis: rl.value };
      // Read by labelReferenceValues, which writes the value of a line without a label.
      if (!rl.label) item[REFERENCE_VALUE] = rl.value;
      if (rl.label) item.name = rl.label;
      // What a line says — its label, or without one its value, which ECharts writes — is placed here. A y line's goes
      // inside the plot, above the line's right end: at 'end', ECharts' default, it sits outside the plot's right edge,
      // which the grid leaves no room for, and was cut off. No outline: ECharts strokes a label set inside the plot with
      // a contrasting border, which on a dark board drew the words doubled. In the line's colour when it has one;
      // otherwise the theme's (uw-chart sets it).
      item.label = {
        ...(rl.label && { formatter: rl.label }),
        position: rl.axis === 'x' ? xLabelPosition : yLabelPosition(rl.value),
        textBorderWidth: 0,
        ...(rl.color && { color: rl.color }),
      };
      const lineStyle: Record<string, unknown> = {};
      if (rl.color) lineStyle.color = rl.color;
      if (rl.style) lineStyle.type = rl.style;
      if (Object.keys(lineStyle).length > 0) item.lineStyle = lineStyle;
      return item;
    }),
  };
}

/** The fill of a band that is hatched, given its colour once the theme is known (`applyChartTheme`). */
export const HATCHED = Symbol('hatched');

/** The references of a chart on one of its series: lines, and — where one ends somewhere else (`to`) — bands. */
function drawReferences(series: Record<string, unknown>, references: ReferenceLineOption[], ...place: Parameters<typeof buildMarkLine> extends [unknown, ...infer P] ? P : never): void {
  const [toX = (v: number | string): unknown => v] = place;
  const lines = references.filter((rl) => rl.to === undefined);
  const bands = references.filter((rl) => rl.to !== undefined);
  if (lines.length > 0) series.markLine = buildMarkLine(lines, ...place);
  if (bands.length === 0) return;
  series.markArea = {
    silent: true,
    data: bands.map((band) => {
      const end = (value: number | string) => (band.axis === 'x' ? { xAxis: toX(value) } : { yAxis: value });
      return [{
        ...end(band.value),
        itemStyle: { ...(band.color && { color: band.color }), opacity: band.style === 'hatch' ? 0.5 : 0.14, ...(band.style === 'hatch' && { [HATCHED]: true }) },
        label: band.label ? { formatter: band.label, position: band.axis === 'x' ? 'insideTop' : 'insideTopLeft', ...(band.color && { color: band.color }) } : { show: false },
      }, end(band.to!)];
    }),
  };
}

/** About how much of a chart's width its value axis and margins take. */
const BESIDE_PLOT = 60;

/**
 * The words of bands along the x axis, where the canvas has the width for them: each over the middle of its band, held inside the plot at its
 * ends, and left out where they would be written over the words of a band before it.
 */
function fitBandLabels(result: Record<string, unknown>, size: ChartSize, textWidth?: TextWidth): void {
  type End = { xAxis?: unknown; label?: { formatter?: string; position?: string; show?: boolean } };
  const series = (result.series as Record<string, unknown>[] | undefined) ?? [];
  const bands = series.flatMap((s) => (s.markArea as { data: [End, End][] } | undefined)?.data ?? []).filter(([from]) => from.xAxis !== undefined && from.label?.formatter);
  const axis = [result.xAxis].flat()[0] as { type?: string; data?: unknown[]; min?: number; max?: number } | undefined;
  if (bands.length === 0 || !axis) return;
  const ends = bands.flatMap(([from, to]) => [Number(from.xAxis), Number(to.xAxis)]);
  const points = axis.data ? [-0.5, axis.data.length - 0.5] : [...ends, ...series.flatMap((s) => (s.data as unknown[]).flatMap((d) => {
    const value = (d as { value?: unknown } | null)?.value ?? d;
    return Array.isArray(value) && typeof value[0] === 'number' ? [value[0]] : [];
  }))];
  const lo = axis.min ?? points.reduce((a, b) => Math.min(a, b)), hi = axis.max ?? points.reduce((a, b) => Math.max(a, b));
  const plot = Math.max(1, size.width - BESIDE_PLOT), px = (x: unknown) => ((Number(x) - lo) / (hi - lo || 1)) * plot;
  let taken = -Infinity;
  for (const [from, to] of [...bands].sort(([a], [b]) => Number(a.xAxis) - Number(b.xAxis))) {
    const label = from.label!;
    const [left, right] = [px(from.xAxis), px(to.xAxis)].sort((a, b) => a - b) as [number, number];
    const wide = textWidth?.(label.formatter!) ?? roughWidth(label.formatter!);
    const middle = (left + right - wide) / 2;
    const at = middle < 0 ? left : middle + wide > plot ? right - wide : middle;
    if (at < taken) { label.show = false; continue; }
    if (at !== middle) label.position = at === left ? 'insideTopLeft' : 'insideTopRight';
    taken = at + wide + 6;
  }
}

/** Milliseconds of a time as data writes it — text, a Date, or the number itself. */
function instantOf(value: unknown): number | null {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  return typeof value === 'string' ? parseDateText(value)?.getTime() ?? null : null;
}

/** References over an axis of time, at their instants; one not written as a time is left out. */
function linesAtInstants(lines: ReferenceLineOption[], options: Record<string, unknown>): ReferenceLineOption[] {
  const format = formatOption(options.xFormat) ?? formatOption(options.categoryAxisFormat) ?? 'datetime';
  return lines.flatMap((rl) => {
    if (rl.axis !== 'x') return [rl];
    const value = instantOf(rl.value), to = rl.to === undefined ? undefined : instantOf(rl.to);
    if (value === null || to === null) return [];
    return [{ ...rl, value, ...(to !== undefined ? { to } : { label: rl.label || formatValue(localIsoString(value), format, options.locale as string | undefined) }) }];
  });
}

/**
 * A hatched stretch of the x axis is one nothing is known of: a line is not drawn from the value before it to the value after. A dashed or
 * dotted line says itself that it is an estimate, and goes on.
 */
function breakAtHatches(series: Record<string, unknown>[], references: ReferenceLineOption[]): void {
  const holes = references.filter((rl) => rl.axis === 'x' && rl.style === 'hatch' && rl.to !== undefined)
    .map((rl) => [Number(rl.value), Number(rl.to)].sort((a, b) => a - b) as [number, number]);
  if (holes.length === 0) return;
  for (const s of series) {
    const dash = (s.lineStyle as { type?: unknown } | undefined)?.type;
    if (dash !== undefined && dash !== 'solid') continue;
    const at = (d: unknown) => ((d as { value?: unknown } | null)?.value ?? d) as [number | null, unknown];
    const points = (s.data as unknown[]).map((d, rowIndex) => (Array.isArray(d) ? { value: d, rowIndex } : d));
    // Rows of other series are gaps only because this line joins over them.
    const own = s.connectNulls ? points.filter((d) => at(d)[1] != null) : points;
    const broken = own.flatMap((d, i) => {
      const [x] = at(d), before = i > 0 ? at(own[i - 1])[0] : null;
      const hole = x === null || before === null ? undefined : holes.find(([from, to]) => before <= from && x >= to);
      return hole ? [{ value: [hole[0], null], symbol: 'none' }, d] : [d];
    });
    if (broken.length === own.length) continue;
    s.data = broken;
    delete s.connectNulls;
  }
}

/**
 * Reference lines over an axis whose categories are times: a line given a time goes to the category it falls on, or the
 * nearest one — its value is what the data holds, not the words the axis writes in the reader's locale. One outside the
 * axis is left out.
 */
function linesAtTimes(lines: ReferenceLineOption[], xValues: unknown[], options: Record<string, unknown>): ReferenceLineOption[] {
  const times = lines.some((rl) => rl.axis === 'x') ? readTimes(xValues) : undefined;
  if (!times) return lines;
  const format = formatOption(options.categoryAxisFormat) ?? formatOption(options.xFormat);
  // A day given to an axis of moments is written as the day it is.
  const say = (value: number | string) => formatValue(value, format ?? (String(value).length > 10 ? timesFormat(times) : 'date'), options.locale as string | undefined);
  return lines.flatMap((rl) => {
    if (rl.axis === 'x' && rl.to !== undefined) {
      // A band reaches from edge to edge where it goes past the data, and is left out where it lies past it whole.
      const first = times[0]!.getTime(), last = times[times.length - 1]!.getTime();
      const ends = [rl.value, rl.to].map(instantOf);
      if (ends.some((end) => end === null)) return [rl];
      const [from, to] = (ends as number[]).sort((a, b) => a - b) as [number, number];
      if (to < Math.min(first, last) || from > Math.max(first, last)) return [];
      const edge = (value: number | string, end: number) => placeAmong(times, value) ?? (end < Math.min(first, last) === first <= last ? 0 : times.length - 1);
      const value = edge(rl.value, ends[0]!), end = edge(rl.to, ends[1]!);
      // Within one category there is no stretch to fill.
      return value === end ? [] : [{ ...rl, value, to: end }];
    }
    const at = rl.axis === 'x' ? placeAmong(times, rl.value) : undefined;
    if (at === undefined) return [rl];
    if (at === null) return [];
    return [{ ...rl, value: at, label: rl.label || say(rl.value) }];
  });
}

function buildCartesian(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  type: string,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  const color = mapping?.color;
  // The field that names the series is neither the category nor the value.
  const guessed = color ? data.slice(0, 1).map((row) => ({ ...row, [color]: undefined })) : data;
  const xGiven = mapping?.x ?? guessStringField(guessed);
  const yGiven = mapping?.y ?? [guessNumberField(guessed)].filter(Boolean) as string[];

  if (!xGiven || yGiven.length === 0) return {};

  const split = color ? splitSeries(data, xGiven, yGiven, color) : undefined;
  const xField = split ? 'x' : xGiven;
  // On an axis of time a row stands at its instant.
  const rows: Record<string, unknown>[] = !options.horizontal && options.xAxisType === 'time'
    ? (split?.rows ?? data as Record<string, unknown>[]).map((row) => ({ ...row, [xField]: instantOf(row[xField]) }))
    : split?.rows ?? data;
  const yFields = split?.fields ?? yGiven;

  const horizontal = !!options.horizontal;
  const xValues = rows.map((row) => row[xField]);
  const categories = timeCategories(xValues, options) ?? xValues.map((x) => String(x ?? ''));
  // A numeric x axis — points at their x values, not evenly spaced categories: a profile over uneven times.
  const timeX = !horizontal && options.xAxisType === 'time';
  const valueX = timeX || (!horizontal && options.xAxisType === 'value');
  const point = (row: Record<string, unknown>, val: unknown) => {
    const x = row[xField];
    return valueX ? [x == null || x === '' ? null : Number(x), val] : val;
  };

  const seriesOverrides = Array.isArray(options.series) ? options.series as ChartSeriesOption[] : [];
  const condStyles = options.conditionalStyles as ConditionalStyleRule[] | undefined;

  // With several series a colour already says which one a mark belongs to, so only a lone series takes its rows' tones.
  const toneField = !split && yFields.length === 1 ? mapping?.tone : undefined;
  const toneOf = (row: Record<string, unknown>) => (toneField ? normalizeTone(row[toneField], `chart.${options._area ? 'area' : type}`) : undefined);

  const seriesItems = yFields.map((field, i) => {
    const name = split?.names[i] ?? field;
    // A row that is not there is not a gap, as a row without a value is: groups measured at different times keep their lines.
    const own = split ? rows.filter((_, at) => split.rowOf(at, i) !== undefined) : rows;
    const joined = type === 'line' && !options.stack && own.length < rows.length && own.every((row) => row[field] != null);
    // `options.colors` by value: the series' own colour, or — on bars — each bar's by its category.
    const seriesColor = seriesOverrides[i]?.color ?? namedColor(options, name) ?? namedColor(options, seriesOverrides[i]?.label);
    const byCategory = type === 'bar' && !split && seriesColor === undefined;
    const dense = type === 'line' && !condStyles?.length && hidesPoints(joined ? own : rows, field);
    const marksTones = toneField !== undefined && rows.some((row) => toneOf(row) !== undefined);
    const s: Record<string, unknown> = {
      name,
      type,
      data: rows.map((row, at) => {
        const val = row[field] ?? null;
        // Of a split series, the row of `spec.data` a mark is drawn from: its place in the series does not say it.
        const rowIndex = split?.rowOf(at, i);
        const source = split ? (rowIndex === undefined ? undefined : data[rowIndex]) : row;
        const from = rowIndex === undefined ? undefined : { rowIndex };
        if (condStyles?.length && source) {
          const match = matchConditionalStyle(source, condStyles);
          if (match) {
            const item: Record<string, unknown> = { value: point(row, val), itemStyle: { color: match.color }, ...from };
            if (match.symbol) item.symbol = match.symbol;
            if (match.symbolSize) item.symbolSize = match.symbolSize;
            return item;
          }
        }
        const tone = toneOf(row);
        // Too many points for a dot on each: the line stays a line, with a dot where the tone asks for attention.
        if (marksTones && dense && seriesOverrides[i]?.symbol === undefined && !(tone && ASKS.has(tone))) return { value: point(row, val), symbol: 'none' };
        const color = tone ? toneColor(tone) : byCategory ? namedColor(options, row[xField]) : undefined;
        return color || from ? { value: point(row, val), ...(color && { itemStyle: { color } }), ...from } : point(row, val);
      }),
      ...(joined && { connectNulls: true }),
      ...(seriesColor && { itemStyle: { color: seriesColor }, lineStyle: { color: seriesColor } }),
    };
    if (options._area) s.areaStyle = {};
    if (options.smooth) s.smooth = true;
    if (dense && !marksTones) s.showSymbol = false;
    // ECharts drops the dots of a category axis whose names do not all fit; a dot that says a state is not dropped.
    if (type === 'line' && marksTones) s.showAllSymbol = true;
    if (options.step) s.step = options.step === true ? 'end' : options.step;

    // Apply per-series overrides from options.series[i]
    const override = seriesOverrides[i];
    if (override) {
      const lineStyle = seriesLineStyle(override.lineStyle, i);
      if (lineStyle) s.lineStyle = { ...(s.lineStyle as Record<string, unknown> ?? {}), ...lineStyle };
      if (override.symbol !== undefined) {
        s.symbol = override.symbol;
        delete s.showSymbol;
      }
      if (override.label) s.name = override.label;
      if (override.type) s.type = override.type;
      if (override.yAxisIndex !== undefined) s.yAxisIndex = override.yAxisIndex;
    }
    return s;
  });

  // A horizontal chart lists its categories top to bottom in the data's order, as text reads — ECharts would start
  // the category axis at the bottom, putting a ranking's first entry last.
  const catAxis: Record<string, unknown> = timeX
    ? { type: 'time', ...timeAxisLabel(xValues.filter((x): x is number => typeof x === 'number'), options) }
    : valueX
    // `scale`: an x value axis starts at the data, not at zero (years, timestamps).
    ? { type: 'value', scale: true }
    : { type: 'category', data: categories, ...(horizontal && { inverse: true }) };
  const valAxis: Record<string, unknown> = { type: 'value' };

  // Histogram mode: remove gaps between bars
  if (options.histogram) {
    catAxis.axisTick = { alignWithLabel: true };
    seriesItems.forEach((s) => { s.barCategoryGap = '0%'; });
  }

  // Detect if any series requires a secondary Y axis
  const needsDualYAxis = !horizontal && seriesItems.some((s) => (s.yAxisIndex as number) >= 1);
  let yAxisConfig: unknown;
  if (needsDualYAxis) {
    const secondAxis = Array.isArray(options.yAxis) && (options.yAxis as unknown[]).length >= 2
      ? (options.yAxis as Record<string, unknown>[])[1]
      : { type: 'value' };
    yAxisConfig = [valAxis, secondAxis];
  } else {
    yAxisConfig = horizontal ? catAxis : valAxis;
  }

  const result: Record<string, unknown> = {
    xAxis: horizontal ? valAxis : catAxis,
    yAxis: yAxisConfig,
    series: seriesItems,
    // Beside an axis of time the default is left to ECharts, which would write these values its own way.
    tooltip: { trigger: 'axis', ...(timeX && { valueFormatter: localeFormatters(options.locale as string | undefined).valueFormatter }) },
  };

  // A split series is named nowhere else, so its name is written even where there is one.
  if (yFields.length > 1 || split) {
    const legendNames = seriesItems.map((s) => s.name as string);
    result.legend = { data: legendNames };
  }

  if (options.stack) {
    (result.series as Record<string, unknown>[]).forEach((s) => {
      s.stack = 'total';
    });
  }

  const marksLast = type === 'line' && options.lastValue === true;
  if (marksLast) markLastValues(seriesItems, rows, yFields, { stack: !!options.stack, horizontal, xField: valueX ? xField : undefined });

  // Reference lines → ECharts markLine on first series
  const given = options.referenceLines as ReferenceLineOption[] | undefined;
  const refLines = !Array.isArray(given) || horizontal ? given : timeX ? linesAtInstants(given, options) : valueX ? given : linesAtTimes(given, xValues, options);
  if (valueX && type === 'line' && Array.isArray(refLines)) breakAtHatches(seriesItems, refLines);
  if (Array.isArray(refLines) && refLines.length > 0 && seriesItems.length > 0) {
    // A horizontal chart's category axis is inverted (first category on top), as a gantt's rows are — 'start' is
    // the top of a vertical line there, while 'end' would sit on the value axis's tick labels.
    drawReferences(seriesItems[0], refLines, undefined, options.horizontal ? 'start' : 'end', (value) => {
      // A y line's label sits above one of its ends, inside the plot, where the data there stays under the line — the
      // right end first; with the data reaching the line at both ends, past the plot's right edge (the layout leaves
      // room for it there) rather than over a bar.
      const reach = (row: unknown) => Math.max(...yFields.map((f) => Number((row as Record<string, unknown>)[f]) || 0));
      const line = Number(value);
      // The right end is the last value's, when it is written there.
      if (rows.length === 0 || (!marksLast && reach(rows[rows.length - 1]) < line)) return 'insideEndTop';
      return reach(rows[0]) < line ? 'insideStartTop' : 'end';
    });
  }

  return result;
}

function buildScatter(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  // For scatter, prefer two numeric fields for x/y
  const numFields = getNumberFields(data);
  const xField = mapping?.x ?? numFields[0];
  const yField = (mapping?.y ?? [numFields[1]])[0];
  const colorField = mapping?.color;
  const sizeField = mapping?.size;
  const opacityField = mapping?.opacity;
  // Split by `color`, a point's colour says which group it is in.
  const toneField = colorField ? undefined : mapping?.tone;

  if (!xField || !yField) return {};

  const result: Record<string, unknown> = {
    xAxis: { type: 'value' },
    yAxis: { type: 'value' },
    tooltip: { trigger: 'item' },
  };

  // Pre-compute opacity normalization range if needed
  let opacityMin = Infinity;
  let opacityMax = -Infinity;
  if (opacityField) {
    for (const row of data) {
      const v = Number(row[opacityField] ?? 0);
      if (v < opacityMin) opacityMin = v;
      if (v > opacityMax) opacityMax = v;
    }
  }
  const opacityRange = opacityMax - opacityMin || 1;

  const condStyles = options.conditionalStyles as ConditionalStyleRule[] | undefined;

  // Helper: build a data point — plain array or object with itemStyle for opacity/conditionalStyles
  const toPoint = (row: Record<string, unknown>): unknown => {
    const pt = [Number(row[xField] ?? 0), Number(row[yField] ?? 0)];
    if (sizeField) pt.push(Number(row[sizeField] ?? 0));

    if (condStyles?.length) {
      const match = matchConditionalStyle(row, condStyles);
      if (match) {
        const style: Record<string, unknown> = { color: match.color };
        if (opacityField) {
          const raw = Number(row[opacityField] ?? 0);
          style.opacity = Math.round((0.1 + 0.9 * ((raw - opacityMin) / opacityRange)) * 100) / 100;
        }
        const item: Record<string, unknown> = { value: pt, itemStyle: style };
        if (match.symbol) item.symbol = match.symbol;
        if (match.symbolSize) item.symbolSize = match.symbolSize;
        return item;
      }
    }

    const tone = toneField ? normalizeTone(row[toneField], 'chart.scatter') : undefined;
    const color = tone && { color: toneColor(tone) };
    if (opacityField) {
      const raw = Number(row[opacityField] ?? 0);
      const norm = 0.1 + 0.9 * ((raw - opacityMin) / opacityRange);
      return { value: pt, itemStyle: { ...color, opacity: Math.round(norm * 100) / 100 } };
    }
    return color ? { value: pt, itemStyle: color } : pt;
  };

  // symbolSize function that maps the third value to pixel radius
  const symbolSizeFn = sizeField
    ? (val: number[] | { value: number[] }) => {
        const arr = Array.isArray(val) ? val : val.value;
        const raw = arr[2] ?? 0;
        // Clamp to [4, 60] range — square root scale for area perception
        return Math.max(4, Math.min(60, Math.sqrt(raw) * 4));
      }
    : undefined;

  if (colorField) {
    // Group data by color field → separate series per group
    const groups = new Map<string, unknown[]>();
    data.forEach((row, rowIndex) => {
      const key = String(row[colorField] ?? 'unknown');
      if (!groups.has(key)) groups.set(key, []);
      // Split into series, a point's dataIndex is local to its group — carry the spec.data row.
      const point = toPoint(row);
      groups.get(key)!.push(Array.isArray(point) ? { value: point, rowIndex } : { ...(point as Record<string, unknown>), rowIndex });
    });
    const seriesItems: Record<string, unknown>[] = [];
    for (const [name, points] of groups) {
      const series: Record<string, unknown> = { name, type: 'scatter', data: points, ...namedStyle(options, name) };
      if (symbolSizeFn) series.symbolSize = symbolSizeFn;
      seriesItems.push(series);
    }
    result.series = seriesItems;
    result.legend = { data: Array.from(groups.keys()) };
  } else {
    // Single series — all points same color
    const points = data.map((row) => toPoint(row));
    const series: Record<string, unknown> = { type: 'scatter', data: points };
    if (symbolSizeFn) series.symbolSize = symbolSizeFn;
    result.series = [series];
  }

  // Reference lines
  const refLines = options.referenceLines as ReferenceLineOption[] | undefined;
  if (Array.isArray(refLines) && refLines.length > 0) {
    const firstSeries = (result.series as Record<string, unknown>[])[0];
    // An x line past the points stands at the plot's right end with its label over it, where a y line's label goes otherwise.
    const right = Math.max(...refLines.filter((rl) => rl.axis === 'x').map((rl) => Number(rl.value)));
    const crowded = data.every((row) => Number(row[xField]) < right);
    drawReferences(firstSeries, refLines, undefined, 'end', () => (crowded ? 'insideStartTop' : 'insideEndTop'));
  }

  return result;
}

/**
 * The named values a pie or a funnel draws. A value below zero has no share of a whole: it is left out of the drawing and of the
 * legend, which would name a mark that is not there — `checkSpec` names the row. Each keeps its row in the data.
 */
function shares(data: Record<string, unknown>[], label: string, value: string, options: Record<string, unknown>): { name: string; value: number; rowIndex: number }[] {
  return data
    .map((row, rowIndex) => ({ name: String(row[label] ?? ''), value: Number(row[value] ?? 0), ...namedStyle(options, row[label]), rowIndex }))
    .filter((share) => !(share.value < 0));
}

function buildPie(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  const labelField = mapping?.label ?? guessStringField(data);
  const valueField = mapping?.value ?? guessNumberField(data);

  if (!labelField || !valueField) return {};

  const pieData = shares(data, labelField, valueField, options);

  const radius = options.donut ? ['40%', '70%'] : '50%';
  const seriesItem: Record<string, unknown> = {
    type: 'pie',
    radius,
    data: pieData,
    // No width of its own: ECharts then gives a label beside the pie what is left of the canvas there, and shortens only what does not fit.
    // Its line is short and its margin small, so on a narrow canvas the room goes to the words.
    label: { overflow: 'truncate', bleedMargin: 2, distanceToLabelLine: 4 },
    labelLine: { length: 8, length2: 6 },
  };

  if (options.showLabel === false) {
    seriesItem.label = { show: false };
    delete seriesItem.labelLine;
  }

  const result: Record<string, unknown> = {
    tooltip: { trigger: 'item' },
    legend: { orient: 'vertical', left: 'left' },
    series: [seriesItem],
  };

  // Donut center label
  const center = options.center as { label?: string; value?: string } | undefined;
  if (options.donut && center && (center.label || center.value)) {
    const fontFamily = 'var(--u-widget-font-family, sans-serif)';
    const children: Record<string, unknown>[] = [];
    if (center.label) {
      children.push({
        type: 'text',
        top: center.value ? -16 : 0,
        style: { text: center.label, fontFamily, fontSize: 13, fill: 'var(--u-widget-text-secondary, #64748b)', textAlign: 'center' },
      });
    }
    if (center.value) {
      children.push({
        type: 'text',
        top: center.label ? 8 : 0,
        style: { text: center.value, fontFamily, fontSize: 20, fontWeight: 'bold', fill: 'var(--u-widget-text, #1a1a2e)', textAlign: 'center' },
      });
    }
    result.graphic = [{ type: 'group', left: 'center', top: 'middle', children }];
  }

  return result;
}

function buildRadar(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  const axisField = mapping?.axis ?? guessStringField(data);
  const yFields = mapping?.y ?? getNumberFields(data);

  if (!axisField || yFields.length === 0) return {};

  const indicator = data.map((row) => ({
    name: String(row[axisField] ?? ''),
  }));

  const series = yFields.map((field) => ({
    name: field,
    value: data.map((row) => Number(row[field] ?? 0)),
    ...namedStyle(options, field),
  }));

  return {
    tooltip: {},
    legend: { data: yFields },
    radar: { indicator },
    series: [
      {
        type: 'radar',
        data: series,
        // showLabel: true writes each value at its point on the web.
        ...(options.showLabel === true && { label: { show: true } }),
      },
    ],
  };
}

function buildHeatmap(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  // Determine x, y (category), value (number) fields
  const first = data[0] ?? {};
  const keys = Object.keys(first);
  const stringFields = keys.filter((k) => typeof first[k] === 'string');
  const numberFields = keys.filter((k) => typeof first[k] === 'number');

  const xField = mapping?.x ?? stringFields[0];
  // For heatmap, y is a category field (string), not a numeric series
  const yField = mapping?.y?.[0] ?? stringFields.find((k) => k !== xField);
  const valueField = mapping?.value ?? numberFields[0];

  if (!xField || !yField || !valueField) return {};

  // Extract unique categories preserving order of appearance
  const xCats: string[] = [];
  const yCats: string[] = [];
  const xSet = new Set<string>();
  const ySet = new Set<string>();

  for (const row of data) {
    const x = String(row[xField] ?? '');
    const y = String(row[yField] ?? '');
    if (!xSet.has(x)) { xSet.add(x); xCats.push(x); }
    if (!ySet.has(y)) { ySet.add(y); yCats.push(y); }
  }

  // Build index maps for O(1) lookup
  const xIndex = new Map<string, number>();
  xCats.forEach((v, i) => xIndex.set(v, i));
  const yIndex = new Map<string, number>();
  yCats.forEach((v, i) => yIndex.set(v, i));

  // Build [xIndex, yIndex, value] data
  const heatData: (number | null)[][] = [];
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (const row of data) {
    const xi = xIndex.get(String(row[xField] ?? '')) ?? 0;
    const yi = yIndex.get(String(row[yField] ?? '')) ?? 0;
    const v = row[valueField] != null ? Number(row[valueField]) : null;
    heatData.push([xi, yi, v]);
    if (v != null) {
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }
  }

  // Handle edge case of empty/no-value data
  if (!isFinite(minVal)) { minVal = 0; maxVal = 1; }

  // Determine color range from options or use defaults
  const colorRange = (options.colorRange as string[]) ?? ['#313695', '#4575b4', '#74add1', '#abd9e9', '#fee090', '#fdae61', '#f46d43', '#d73027'];

  return {
    xAxis: { type: 'category', data: xCats, splitArea: { show: true } },
    yAxis: { type: 'category', data: yCats, splitArea: { show: true } },
    visualMap: {
      min: options.min != null ? Number(options.min) : minVal,
      max: options.max != null ? Number(options.max) : maxVal,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      inRange: { color: colorRange },
    },
    tooltip: {
      trigger: 'item',
      // html-sink: text — ECharts draws what this returns as HTML; both category names are escapeHtml()ed and the value is a formatted number
      formatter: (params: Record<string, unknown>) => {
        const d = params.data as number[];
        if (!d) return '';
        const value = localeFormatters(options.locale as string | undefined).valueFormatter(d[2]);
        return `${escapeHtml(String(xCats[d[0]]))} × ${escapeHtml(String(yCats[d[1]]))}: ${value}`;
      },
    },
    grid: { bottom: 60 },
    series: [{
      type: 'heatmap',
      data: heatData,
      label: { show: options.showLabel !== false },
    }],
  };
}

function buildBoxplot(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  _options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data) || data.length === 0) return {};

  const first = data[0] ?? {};
  const keys = Object.keys(first);
  const stringFields = keys.filter((k) => typeof first[k] === 'string');
  const numberFields = keys.filter((k) => typeof first[k] === 'number');

  // Category field (x)
  const xField = mapping?.x ?? stringFields[0];

  // Stat fields: use mapping.y if provided (5 fields: min, q1, median, q3, max)
  // Otherwise, try well-known names, then fall back to first 5 number fields
  let statFields: string[];
  if (mapping?.y && mapping.y.length >= 5) {
    statFields = mapping.y.slice(0, 5);
  } else {
    const wellKnown = ['min', 'q1', 'median', 'q3', 'max'];
    const matched = wellKnown.filter((name) => numberFields.includes(name));
    statFields = matched.length === 5 ? matched : numberFields.slice(0, 5);
  }

  if (statFields.length < 5) return {};

  const categories = xField ? data.map((row) => String(row[xField] ?? '')) : undefined;

  const boxData = data.map((row) =>
    statFields.map((f) => Number(row[f] ?? 0)),
  );

  const result: Record<string, unknown> = {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'boxplot',
      data: boxData,
    }],
  };

  if (categories) {
    result.xAxis = { type: 'category', data: categories };
    result.yAxis = { type: 'value' };
  } else {
    result.xAxis = { type: 'category' };
    result.yAxis = { type: 'value' };
  }

  return result;
}

// ── Helpers ──

function guessStringField(data: Record<string, unknown>[]): string | undefined {
  if (data.length === 0) return undefined;
  const first = data[0];
  return Object.keys(first).find((k) => typeof first[k] === 'string');
}

export function guessNumberField(data: Record<string, unknown>[]): string | undefined {
  if (data.length === 0) return undefined;
  const first = data[0];
  return Object.keys(first).find((k) => typeof first[k] === 'number');
}

/** Below this share of the widest stage, a funnel stage's name goes outside it. */
const FUNNEL_LABEL_INSIDE_MIN = 0.3;

function buildFunnel(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  const labelField = mapping?.label ?? guessStringField(data as Record<string, unknown>[]);
  const valueField = (mapping?.value ?? guessNumberField(data as Record<string, unknown>[]));

  if (!labelField || !valueField) return {};

  const rows = shares(data, labelField, valueField, options);
  // A stage far narrower than the widest has no room for its name inside: it is named beside it, on the right, with a
  // leader line — where a narrow stage leaves the funnel's box empty.
  const widest = Math.max(0, ...rows.map((r) => r.value));
  const narrow = (value: number) => widest > 0 && value / widest < FUNNEL_LABEL_INSIDE_MIN;
  const seriesData = rows.map((r) => (narrow(r.value) ? { ...r, label: { position: 'right' }, labelLine: { show: true } } : r));

  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { orient: 'vertical', left: 'left' },
    series: [{
      type: 'funnel',
      data: seriesData,
      sort: 'descending',
      gap: 2,
      label: { show: options.showLabel !== false, position: 'inside' },
    }],
  };
}

function buildWaterfall(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  const steps = readWaterfall(data as Record<string, unknown>[], mapping);
  if (!steps) return {};

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'category', data: steps.map((s) => s.label) },
    yAxis: { type: 'value' },
    series: waterfallSeries(steps, options.connectors === true, stepColors(options)),
  };
}

/** A spec's own colours for a waterfall's bars: by name, or a list in the order increase, decrease, total. */
function stepColors(options: Record<string, unknown>): Record<string, string | undefined> {
  const list = Array.isArray(options.colors) ? options.colors as string[] : [];
  return Object.fromEntries(['Positive', 'Negative', 'Total'].map((kind, i) => [kind, list[i] ?? namedColor(options, kind)]));
}

function readWaterfall(rows: Record<string, unknown>[], mapping: NormalizedMapping | undefined): WaterfallStep[] | undefined {
  const x = mapping?.x ?? guessStringField(rows);
  const y = (mapping?.y ?? [guessNumberField(rows)])[0];
  return x && y ? waterfallSteps(rows, { x, y, total: mapping?.total, tone: mapping?.tone }) : undefined;
}

function buildTreemap(
  data: unknown,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data)) return {};

  // Treemap data uses name/value/children directly — pass through to ECharts
  const seriesData = (data as Record<string, unknown>[]).map((item) => toTreeNode(item, options));

  return {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'treemap',
      data: seriesData,
      leafDepth: 1,
      roam: false,
      label: { show: options.showLabel !== false, formatter: '{b}' },
    }],
  };
}

function toTreeNode(item: Record<string, unknown>, options: Record<string, unknown>): Record<string, unknown> {
  const node: Record<string, unknown> = {
    name: String(item.name ?? ''),
    ...namedStyle(options, item.name),
  };
  const hasChildren = Array.isArray(item.children);
  // 부모 노드에 value: 0을 명시하면 ECharts가 children 합산 대신 면적 0으로 렌더한다
  // (트리맵 전체가 빈 화면이 되는 무음 결함). value가 있을 때만 전달하고 합산은 ECharts에 맡긴다.
  if (item.value != null) {
    node.value = Number(item.value);
  } else if (!hasChildren) {
    node.value = 0;
  }
  if (hasChildren) {
    node.children = (item.children as Record<string, unknown>[]).map((child) => toTreeNode(child, options));
  }
  return node;
}

function buildHistogram(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  // Extract numeric values from flat array or object array
  let values: number[];
  if (!Array.isArray(data) || data.length === 0) return {};

  if (typeof data[0] === 'number') {
    values = data as number[];
  } else {
    const field = mapping?.value ?? guessNumberField(data as Record<string, unknown>[]);
    if (!field) return {};
    values = (data as Record<string, unknown>[]).map((row) => Number(row[field] ?? 0));
  }

  if (values.length === 0) return {};

  // Determine bin count: explicit or Sturges' rule
  const binCount = typeof options.bins === 'number'
    ? options.bins
    : Math.ceil(Math.log2(values.length) + 1);

  // The X axis domain must cover referenceLines too, not just the data \u2014 otherwise an
  // out-of-domain reference (e.g. a spec limit outside the observed sample range) has no
  // valid bin-index coordinate to draw at.
  const refLines = options.referenceLines as ReferenceLineOption[] | undefined;
  const refXValues = Array.isArray(refLines)
    ? refLines
        .filter((rl) => rl.axis === 'x' && typeof rl.value === 'number')
        .flatMap((rl) => [rl.value, rl.to].filter((v): v is number => typeof v === 'number'))
    : [];

  const min = Math.min(...values, ...refXValues);
  const max = Math.max(...values, ...refXValues);
  const range = max - min;
  const binWidth = range / binCount || 1;

  // Build bins
  const bins: number[] = new Array(binCount).fill(0);
  const labels: string[] = [];

  // Decimal places needed so adjacent bin boundaries (which differ by binWidth) don't
  // round to the same displayed label \u2014 fixed 1-decimal rounding showed "9.7\u20139.7" for
  // bins narrower than 0.1 (secondary repro).
  const labelDecimals = binWidth > 0 && binWidth < 1
    ? Math.min(10, Math.max(1, Math.ceil(-Math.log10(binWidth))))
    : 1;

  for (let i = 0; i < binCount; i++) {
    const lo = min + i * binWidth;
    const hi = min + (i + 1) * binWidth;
    const fmt = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(labelDecimals);
    labels.push(`${fmt(lo)}\u2013${fmt(hi)}`);
  }

  for (const v of values) {
    let idx = Math.floor((v - min) / binWidth);
    if (idx >= binCount) idx = binCount - 1; // clamp max to last bin
    bins[idx]++;
  }

  const series: Record<string, unknown> = {
    type: 'bar',
    data: bins,
    barCategoryGap: '0%',
  };

  const result: Record<string, unknown> = {
    xAxis: { type: 'category', data: labels, axisTick: { alignWithLabel: true } },
    yAxis: { type: 'value' },
    series: [series],
    tooltip: { trigger: 'axis' },
  };

  // Reference lines — the X axis above is a *category* axis (each category is a bin
  // range label), so a raw domain value (e.g. 10.5) is not a valid coordinate: ECharts
  // reads a numeric xAxis coordinate on a category axis as a bin **index**, not a data
  // value. Convert to the fractional bin-index position the value falls at instead
  // (previously every line landed at/near the same clamped edge index).
  if (Array.isArray(refLines) && refLines.length > 0) {
    drawReferences(series, refLines, (v) => (typeof v === 'number' ? (v - min) / binWidth : v));
  }

  return result;
}

/**
 * A pattern of diagonal lines as ECharts takes it: `image` for a canvas, `svgElement` for an SVG. ECharts reads `image` first, so
 * whoever draws to SVG leaves it out.
 */
export interface HatchPattern {
  image?: HTMLCanvasElement;
  svgElement: { tag: string; key: string; attrs: Record<string, string | number>; children: [] };
  svgWidth: number;
  svgHeight: number;
  repeat: 'repeat';
}

const HATCH_SIZE = 8;
const HATCH_WIDTH = 1.6;
/** Each line's two ends, `(a, b)` to `(b, a)`. */
const HATCH_LINES = [[-1, 9], [-1, 5], [3, 9]] as const;

/** One pattern per colour, drawn once. */
const hatchPatterns = new Map<string, HatchPattern>();
export function hatchPattern(color: string): HatchPattern {
  let pattern = hatchPatterns.get(color);
  if (pattern === undefined) {
    const image = hatchCanvas(color);
    pattern = {
      ...(image && { image }),
      svgElement: {
        tag: 'path',
        key: 'hatch',
        attrs: { d: HATCH_LINES.map(([a, b]) => `M${a} ${b}L${b} ${a}`).join(''), stroke: color, 'stroke-width': HATCH_WIDTH, fill: 'none' },
        children: [],
      },
      svgWidth: HATCH_SIZE,
      svgHeight: HATCH_SIZE,
      repeat: 'repeat',
    };
    hatchPatterns.set(color, pattern);
  }
  return pattern;
}

function hatchCanvas(color: string): HTMLCanvasElement | undefined {
  if (typeof document === 'undefined') return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = HATCH_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return undefined;
  ctx.strokeStyle = color;
  ctx.lineWidth = HATCH_WIDTH;
  ctx.beginPath();
  for (const [a, b] of HATCH_LINES) { ctx.moveTo(a, b); ctx.lineTo(b, a); }
  ctx.stroke();
  return canvas;
}

/** A segment's look: the colour filled — diagonal lines for `hatch`, an outline of dashes over no fill for `dashed` (lines inside the dashes when both). */
function ganttStyle(color: string, texture: GanttItem['texture']): Record<string, unknown> {
  if (texture === undefined) return { fill: color };
  return {
    fill: texture.hatch ? hatchPattern(color) : 'transparent',
    ...(texture.dashed && { stroke: color, lineWidth: 1.5, lineDash: [4, 3] }),
  };
}

/** Gap between adjacent segments on one row, and the narrowest drawn segment (px). */
const GANTT_SEGMENT_GAP = 1;
const GANTT_MIN_WIDTH = 2;
/** A bar no higher than this (px) fills more of its row, up to `GANTT_BAR_FILL_LOW`. */
const GANTT_BAR_LOW = 14;
const GANTT_BAR_FILL_LOW = 0.8;
/** Fraction of the row band a segment fills, and the narrowest bar that still gets an in-bar label (px). */
const GANTT_BAR_FILL = 0.6;
const GANTT_LABEL_MIN_WIDTH = 24;
const GANTT_LABEL_PADDING = 4;

interface GanttItem {
  row: string;
  label?: string;
  /** Words of the interval's texture: `hatch` (diagonal lines), `dashed` (a dashed outline). */
  texture?: { hatch: boolean; dashed: boolean };
  rawStart: unknown;
  rawEnd: unknown;
}

/**
 * Interval (Gantt) chart: rows × [start, end] segments.
 *
 * Not a bar chart with options — a floating bar needs both ends as coordinates, a row order that
 * stays as given, and per-segment separation, none of which a category-bar series expresses. Drawn
 * as a custom series whose geometry comes from the axes (`api.coord`), so zoom-free layout, axis
 * formatting and theme colors keep working as they do for the other cartesian builders.
 *
 * - Rows run top to bottom in first-appearance order (`options.categories` fixes the order and
 *   adds rows with no intervals). The category axis is inverted once so index 0 is on top.
 * - `start`/`end` are numbers (value axis) or date-like strings / timestamps (time axis).
 * - `mapping.color` splits intervals into one series per group, which gives each group a palette
 *   color and a legend entry.
 */
function buildGantt(
  data: unknown,
  mapping: NormalizedMapping | undefined,
  options: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(data) || data.length === 0) return {};
  const records = data as Record<string, unknown>[];

  const inferred = mapping ? undefined : infer('chart.gantt', records);
  const m = mapping ?? (inferred ? normalizeMapping(inferred) : undefined);
  const rowField = m?.y?.[0];
  const startField = m?.start;
  const endField = m?.end;
  if (!rowField || !startField || !endField) return {};
  const labelField = m?.label;
  const colorField = m?.color;
  const textureField = m?.texture;

  // Time axis when the first present start value is a Date or a date-like string.
  const firstStart = records.map((r) => r[startField]).find((v) => v != null && v !== '');
  const isTime = firstStart instanceof Date || (typeof firstStart === 'string' && isDateLikeString(firstStart));
  const toCoord = (v: unknown): number => {
    if (v == null || v === '') return NaN;
    if (typeof v === 'number') return v;
    if (v instanceof Date) return v.getTime();
    // Day ticks sit at local midnight, so a day must too — `Date.parse` reads a date alone as UTC midnight.
    if (isTime) return parseDateText(String(v))?.getTime() ?? Date.parse(String(v));
    return Number(v);
  };

  // Row order: explicit categories first, then rows in first-appearance order.
  const rows: string[] = [];
  const rowPosition = new Map<string, number>();
  const addRow = (name: string) => {
    if (rowPosition.has(name)) return;
    rowPosition.set(name, rows.length);
    rows.push(name);
  };
  if (Array.isArray(options.categories)) {
    for (const c of options.categories as unknown[]) addRow(String(c));
  }
  for (const row of records) addRow(String(row[rowField] ?? ''));

  const groups = new Map<string, { data: Record<string, unknown>[]; items: GanttItem[] }>();
  records.forEach((row, sourceIndex) => {
    const a = toCoord(row[startField]);
    const b = toCoord(row[endField]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return;
    const name = String(row[rowField] ?? '');
    const label = labelField != null && row[labelField] != null ? String(row[labelField]) : undefined;
    const group = colorField != null ? String(row[colorField] ?? '') : '';
    let bucket = groups.get(group);
    if (!bucket) {
      bucket = { data: [], items: [] };
      groups.set(group, bucket);
    }
    // rowIndex: the segment's row in spec.data — series split by color and skipped rows make the
    // series-local dataIndex unusable for that (uw-chart forwards it on select as _index).
    bucket.data.push({
      name: label ?? name,
      value: [rowPosition.get(name)!, Math.min(a, b), Math.max(a, b)],
      rowIndex: sourceIndex,
    });
    const words = textureField != null ? String(row[textureField] ?? '').toLowerCase().split(/[\s,]+/) : [];
    const texture = { hatch: words.includes('hatch'), dashed: words.includes('dashed') };
    bucket.items.push({ row: name, label, ...(texture.hatch || texture.dashed ? { texture } : {}), rawStart: row[startField], rawEnd: row[endField] });
  });

  if (groups.size === 0) {
    console.warn(`[@iyulab/u-widgets] chart.gantt: no interval is drawn — no row has a number or a date in both "${startField}" and "${endField}" (first row: ${JSON.stringify([records[0]![startField], records[0]![endField]])})`);
  }

  const showLabel = options.showLabel !== false;
  const refLines = options.referenceLines as ReferenceLineOption[] | undefined;
  const seriesItems: GanttItem[][] = [];

  const series = [...groups.entries()].map(([group, bucket], seriesIndex) => {
    seriesItems.push(bucket.items);
    const s: Record<string, unknown> = {
      type: 'custom',
      encode: { x: [1, 2], y: 0 },
      clip: true,
      data: bucket.data,
      renderItem: (params: { dataIndex: number }, api: {
        value: (dim: number) => unknown;
        coord: (point: number[]) => number[];
        size: (delta: number[]) => number[];
        visual: (key: string) => unknown;
      }) => {
        const row = Number(api.value(0));
        const from = api.coord([Number(api.value(1)), row]);
        const to = api.coord([Number(api.value(2)), row]);
        const pitch = api.size([0, 1])[1];
        const height = Math.max(Math.min(pitch * GANTT_BAR_FILL_LOW, Math.max(pitch * GANTT_BAR_FILL, GANTT_BAR_LOW)), 1);
        let x = from[0] + GANTT_SEGMENT_GAP / 2;
        let width = to[0] - from[0] - GANTT_SEGMENT_GAP;
        if (width < GANTT_MIN_WIDTH) {
          x = (from[0] + to[0]) / 2 - GANTT_MIN_WIDTH / 2;
          width = GANTT_MIN_WIDTH;
        }
        const color = api.visual('color') as string;
        const el: Record<string, unknown> = {
          type: 'rect',
          shape: { x, y: from[1] - height / 2, width, height },
          style: ganttStyle(color, bucket.items[params.dataIndex]?.texture),
        };
        const { label, texture } = bucket.items[params.dataIndex] ?? {};
        if (showLabel && label && width >= GANTT_LABEL_MIN_WIDTH) {
          el.textContent = {
            style: {
              text: label, overflow: 'truncate', width: width - GANTT_LABEL_PADDING * 2,
              // On a fill the bar does not have (an outline, or lines), the default white would vanish: the colour itself, with a halo over the lines.
              ...(texture !== undefined && { fill: color, ...(texture.hatch && { stroke: '#ffffffd9', lineWidth: 3 }) }),
            },
          };
          el.textConfig = { position: 'inside' };
        }
        return el;
      },
    };
    if (colorField != null) Object.assign(s, { name: group }, namedStyle(options, group));
    if (seriesIndex === 0 && Array.isArray(refLines) && refLines.length > 0) {
      // The row axis is inverted (first row on top), which also flips a vertical line's ends:
      // 'start' is the top there, while 'end' would sit on the value axis's tick labels.
      drawReferences(s, refLines, (v) => (typeof v === 'number' ? v : toCoord(v)), 'start');
    }
    return s;
  });

  const xFormat = formatOption(options.xFormat);
  const endpointFormatter = xFormat ? buildAxisFormatter(xFormat, options.locale as string | undefined, isTime) : undefined;
  const endpointText = (raw: unknown): string => {
    if (!endpointFormatter) return String(raw);
    // A date string is formatted as written; a number or Date goes through the axis's own reading.
    if (typeof raw === 'string' && isTime) return endpointFormatter(raw);
    const coord = toCoord(raw);
    return Number.isFinite(coord) ? endpointFormatter(coord) : String(raw);
  };

  const result: Record<string, unknown> = {
    xAxis: isTime ? { type: 'time', ...timeAxisLabel([...groups.values()].flatMap((g) => g.data.flatMap((d) => (d.value as number[]).slice(1))), options) } : { type: 'value' },
    yAxis: { type: 'category', data: rows, inverse: true },
    series,
    tooltip: {
      trigger: 'item',
      // html-sink: text — ECharts draws what this returns as HTML; row, label and both endpoints are escapeHtml()ed, the arrow is a literal
      formatter: (p: { seriesIndex: number; dataIndex: number }) => {
        const item = seriesItems[p.seriesIndex]?.[p.dataIndex];
        if (!item) return '';
        const head = item.label != null ? `${escapeHtml(item.row)}<br/>${escapeHtml(item.label)}: ` : `${escapeHtml(item.row)}<br/>`;
        return `${head}${escapeHtml(endpointText(item.rawStart))} → ${escapeHtml(endpointText(item.rawEnd))}`;
      },
    },
  };
  if (colorField != null && series.length > 0) {
    result.legend = { data: series.map((s) => s.name as string) };
  }
  return result;
}

/**
 * The tick labels of an axis of time over these instants. The axis picks its ticks for ECharts' own short labels; a date format
 * (xFormat) is wider, and without hideOverlap neighbouring labels print over each other. A span of a day or two is ticked by the hour.
 */
function timeAxisLabel(instants: readonly number[], options: Record<string, unknown>): { axisLabel: Record<string, unknown> } {
  const hours = instants.length > 0 && instants.reduce((a, b) => Math.max(a, b)) - instants.reduce((a, b) => Math.min(a, b)) <= 2 * 86_400_000;
  return { axisLabel: { hideOverlap: true, ...(hours && { formatter: timeTickFormatter(options.locale as string | undefined, true) }) } };
}

function getNumberFields(data: Record<string, unknown>[]): string[] {
  if (data.length === 0) return [];
  const first = data[0];
  return Object.keys(first).filter((k) => typeof first[k] === 'number');
}

/**
 * A box's place in ECharts, one axis at a time: `top` or `bottom`, `left` or `right`. Given both, ECharts follows `top`
 * and `left` — so a place the author gives on one side replaces the generated one on the other (`bottom: 4` over the
 * compact layout's `top: 'middle'` drew the legend across the pie, not under it).
 */
const OPPOSITE_SIDES: Readonly<Record<string, string>> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/**
 * Deep-merge `overrides` into `base` recursively.
 * If both base[key] and overrides[key] are plain objects, merge recursively.
 * Arrays and other values: overrides[key] wins. A side an override places a box by drops the base's opposite side
 * (`OPPOSITE_SIDES`), unless the override gives both.
 */
function deepMerge(
  base: Record<string, unknown>,
  overrides: Record<string, unknown>,
  elementwise: ReadonlySet<string> = new Set(),
): Record<string, unknown> {
  const result = { ...base };
  for (const [side, opposite] of Object.entries(OPPOSITE_SIDES)) {
    if (side in overrides && !(opposite in overrides)) delete result[opposite];
  }
  for (const key of Object.keys(overrides)) {
    const bv = base[key];
    const ov = overrides[key];
    if (isPlainObject(bv) && isPlainObject(ov)) {
      result[key] = deepMerge(bv as Record<string, unknown>, ov as Record<string, unknown>);
    } else if (elementwise.has(key) && Array.isArray(ov) && bv != null) {
      result[key] = mergeElementwise(bv, ov);
    } else {
      result[key] = ov;
    }
  }
  return result;
}

/**
 * Passthrough keys whose arrays line up with the generated ones — `series[i]`, `xAxis[i]`, `yAxis[i]`. Replacing them
 * whole dropped the builder's data and the reference-line markLine (`series: [{ type: 'line' }]` drew an empty chart).
 */
const ELEMENTWISE_KEYS: ReadonlySet<string> = new Set(['series', 'xAxis', 'yAxis']);

/** `override[i]` merged onto `base[i]`; extra override entries are appended. A generated single axis object stays one. */
function mergeElementwise(base: unknown, override: unknown[]): unknown {
  const items = [base].flat();
  const merged = override
    .map((o, i) => (isPlainObject(items[i]) && isPlainObject(o) ? deepMerge(items[i], o) : o))
    .concat(items.slice(override.length));
  return Array.isArray(base) || merged.length > 1 ? merged : merged[0];
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Category labels for x values that are all times written as ISO strings (`2026-10-23T09:00:00+09:00`), when the spec
 * gives the category axis no format of its own: each in the widget locale, as short as the span allows — the time of
 * day when every value is on one day, the date when every value is a midnight, both otherwise. The raw strings are
 * what a source sends; as labels they are unreadable. `undefined` when the values are not all such times.
 */
export function timeCategories(values: unknown[], options: Record<string, unknown>): string[] | undefined {
  // Only a format that is read counts — an axis format written as the old object is not, so the labels stay readable.
  if (formatOption(options.xFormat) || formatOption(options.categoryAxisFormat) || options.horizontal || (options.xAxisType && options.xAxisType !== 'time')) return undefined;
  const times = readTimes(values);
  if (!times) return undefined;
  const format = timesFormat(times);
  const locale = options.locale as string | undefined;
  return values.map((v) => formatValue(v, format, locale));
}

/** The tooltip writes values with the value axis's format, unless the spec gives the tooltip its own. */
function applyTooltipValueFormat(result: Record<string, unknown>, fmt: string, locale?: string, unit?: string): void {
  const tooltip = isPlainObject(result.tooltip) ? result.tooltip : undefined;
  if (!tooltip || tooltip.formatter !== undefined) return;
  const format = buildAxisFormatter(fmt, locale, false, unit);
  result.tooltip = { ...tooltip, valueFormatter: (value: unknown) => (typeof value === 'number' ? format(value) : String(value ?? '')) };
}

/**
 * Data labels on a bar, line or area chart's series: the value, written in the value axis's format and unit. A bar
 * writes it above (to the right when horizontal, inside when stacked, where a label above would sit on the next
 * segment, and only where the segment has the room); a line writes it above its point. A series the spec gave its own `label` keeps it.
 */
function applyValueLabels(
  result: Record<string, unknown>,
  widget: string,
  options: Record<string, unknown>,
  fmt: string | undefined,
  locale?: string,
  unit?: string,
): void {
  if (!Array.isArray(result.series)) return;
  const format = fmt ? buildAxisFormatter(fmt, locale, false, unit) : undefined;
  const position = widget === 'chart.bar' ? (options.stack ? 'inside' : options.horizontal ? 'right' : 'top') : 'top';
  result.series = (result.series as Record<string, unknown>[]).map((s) => {
    if (s.label !== undefined) return s;
    const label: Record<string, unknown> = { show: true, position };
    if (format) {
      label.formatter = (params: { value?: unknown }) => {
        const raw = Array.isArray(params.value) ? params.value[params.value.length - 1] : params.value;
        return typeof raw === 'number' ? format(raw) : String(raw ?? '');
      };
    }
    return { ...s, label, ...(position === 'inside' && { labelLayout: keepInside }) };
  });
}

/** The series that write a stack's totals carry this id's prefix; nothing of theirs is drawn but the figure. */
const TOTAL_ID = 'u-widgets-total';

/**
 * `showLabel: "total"` on stacked bars: each stack's sum past its end, and nothing on the segments. A stack has no mark of
 * its own to write on, so a series of zeros is stacked on it for the words — over the values above zero, and under a
 * stack that is all below it. They are left out of the legend and the tooltip.
 */
function applyStackTotals(result: Record<string, unknown>, options: Record<string, unknown>, fmt: string | undefined, locale?: string, unit?: string): void {
  const series = result.series as Record<string, unknown>[];
  const format = fmt ? buildAxisFormatter(fmt, locale, false, unit) : (value: number | string) => formatValue(value, 'number', locale);
  const ends = (['positive', 'negative'] as const).map((stackStrategy) => {
    const above = stackStrategy === 'positive';
    return {
      id: `${TOTAL_ID}-${stackStrategy}`,
      type: 'bar',
      stack: series[0]?.stack,
      stackStrategy,
      silent: true,
      animation: false,
      itemStyle: { color: 'transparent' },
      tooltip: { show: false },
      label: {
        show: true,
        position: options.horizontal ? (above ? 'right' : 'left') : above ? 'top' : 'bottom',
        formatter: ({ data }: { data?: { total?: number } }) => (data?.total === undefined ? '' : format(data.total)),
      },
      labelLayout: { hideOverlap: true },
      data: [] as unknown[],
    };
  });
  result.series = [...series, ...ends];
  const totals = stackTotals(result)!;
  ends.forEach((end, i) => { end.data = totals[i]!.data; });

  // The figure stands past the bar: the axis keeps room for it.
  const key = options.horizontal ? 'xAxis' : 'yAxis';
  const room = options.horizontal ? '12%' : '6%';
  const reaches = (i: number) => (totals[i]!.data.some((d) => d !== null) ? room : 0);
  result[key] = { ...(result[key] as object), boundaryGap: [reaches(1), reaches(0)] };
}

/**
 * The totals `applyStackTotals` writes, counted again without the series the reader turned off in the legend — as series to
 * merge into the drawn option by id. `undefined` for a chart that writes none.
 */
export function stackTotals(option: Record<string, unknown>, isOn: (seriesName: string) => boolean = () => true): { id: string; data: ({ value: number; total: number } | null)[] }[] | undefined {
  const series = (option.series as Record<string, unknown>[] | undefined) ?? [];
  const isEnd = (s: Record<string, unknown>) => String(s.id ?? '').startsWith(TOTAL_ID);
  const ends = series.filter(isEnd);
  if (ends.length === 0) return undefined;
  const counted = series.filter((s) => !isEnd(s) && isOn(String(s.name)));
  const columns = Math.max(0, ...series.map((s) => (s.data as unknown[]).length));
  const sums = Array.from({ length: columns }, (_, i) => {
    const values = counted
      .map((s) => finite(isPlainObject((s.data as unknown[])[i]) ? ((s.data as { value?: unknown }[])[i]!).value : (s.data as unknown[])[i]))
      .filter((v): v is number => v !== undefined);
    if (values.length === 0) return null;
    return { total: values.reduce((a, b) => a + b, 0), below: values.every((v) => v <= 0) && values.some((v) => v < 0) };
  });
  return ends.map((end) => ({
    id: String(end.id),
    data: sums.map((sum) => (sum !== null && sum.below === String(end.id).endsWith('negative') ? { value: 0, total: sum.total } : null)),
  }));
}

/** Off the canvas: a layout can move a label or let it give way to another one, but not leave it out. */
const LEFT_OUT = { x: -9999, y: -9999 };

/** A value is written inside its segment only where it fits — one of zero has no width at all; the tooltip still has it. */
function keepInside({ rect, labelRect }: { rect: LabelBox; labelRect: LabelBox }): { x?: number; y?: number } {
  return labelRect.width <= rect.width && labelRect.height <= rect.height ? {} : LEFT_OUT;
}

interface LabelBox { width: number; height: number }

/** Writes the last values' marks (`markLastValues`) the way the tooltip writes the chart's values. */
function formatLastValues(result: Record<string, unknown>, fmt: string | undefined, locale?: string, unit?: string): void {
  const format = fmt ? buildAxisFormatter(fmt, locale, false, unit) : (value: number | string) => formatValue(value, 'number', locale);
  for (const s of (result.series as Record<string, unknown>[] | undefined) ?? []) {
    const mark = s.markPoint as { label?: Record<string, unknown> } | undefined;
    if (mark?.label) mark.label.formatter = (params: { value?: unknown }) => format(params.value as number);
  }
}

/** More points than this in a line and a dot on each hides the line's own shape — hovering still shows the point. */
const MAX_POINT_DOTS = 16;

const finite = (value: unknown): number | undefined => {
  const n = value == null || value === '' ? NaN : Number(value);
  return Number.isFinite(n) ? n : undefined;
};

/** Whether a line drops the dots on its points: many points, none alone between gaps — a lone point is only its dot. */
function hidesPoints(rows: Record<string, unknown>[], field: string): boolean {
  if (rows.length <= MAX_POINT_DOTS) return false;
  const has = (i: number) => finite(rows[i]?.[field]) !== undefined;
  return !rows.some((_, i) => has(i) && !has(i - 1) && !has(i + 1));
}

/** `options.lastValue`: a dot on each line's newest point with its value written over it — where the series is now. */
function markLastValues(
  series: Record<string, unknown>[],
  rows: Record<string, unknown>[],
  fields: string[],
  { stack, horizontal, xField }: { stack: boolean; horizontal: boolean; xField?: string },
): void {
  fields.forEach((field, i) => {
    let at = rows.length - 1;
    while (at >= 0 && finite(rows[at][field]) === undefined) at--;
    if (at < 0 || !series[i]) return;
    const value = finite(rows[at][field])!;
    // A stacked line is drawn over the ones below it.
    const height = stack ? fields.slice(0, i + 1).reduce((sum, f) => sum + (finite(rows[at][f]) ?? 0), 0) : value;
    const along = xField ? finite(rows[at][xField]) : at;
    if (along === undefined) return;
    series[i].markPoint = {
      symbol: 'circle',
      symbolSize: END_DOT_SIZE,
      silent: true,
      data: [{ coord: horizontal ? [height, along] : [along, height], value }],
      // The words end at the point: it stands at the plot's right edge.
      label: { show: true, position: 'top', align: 'right', distance: END_LABEL_DISTANCE, fontWeight: 700 },
    };
  });
}

/**
 * Areas fade from their line down to the baseline, so the shape is read from the line and the grid stays visible under it.
 * Only a plain area of values that do not go below zero: a stacked one is read by its filled band, and a style the spec
 * gives (`echarts.series[].areaStyle`) stands. `withAlpha` writes a colour at an opacity, or nothing for one it cannot read.
 */
export function fadeAreas(option: Record<string, unknown>, withAlpha: (color: string, alpha: number) => string | undefined): void {
  const palette = Array.isArray(option.color) ? option.color : [];
  ((option.series as Record<string, unknown>[] | undefined) ?? []).forEach((s, i) => {
    const area = s.areaStyle as Record<string, unknown> | undefined;
    if (!area || Object.keys(area).length > 0 || s.stack != null) return;
    const valueOf = (d: unknown): unknown => (Array.isArray(d) ? d[d.length - 1] : d && typeof d === 'object' ? valueOf((d as { value?: unknown }).value) : d);
    if (((s.data as unknown[] | undefined) ?? []).some((d) => (finite(valueOf(d)) ?? 0) < 0)) return;
    const color = (s.itemStyle as { color?: unknown } | undefined)?.color ?? palette[i % (palette.length || 1)];
    if (typeof color !== 'string') return;
    const top = withAlpha(color, 0.42);
    const foot = withAlpha(color, 0.03);
    if (!top || !foot) return;
    s.areaStyle = { opacity: 1, color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: top }, { offset: 1, color: foot }] } };
  });
}

/**
 * An axis format option: a format string (`"number:1"`, `"currency:KRW"`, `"compact"`, `"time"` — `formatValue`'s
 * grammar). Anything else is no format; `validate` names an object written in the shape axes took before.
 */
export function formatOption(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/**
 * The axis label formatter for a format string, with an optional unit after each figure.
 *
 * `timestamps`: the axis is a time axis, so a numeric label value is epoch milliseconds. Date
 * formats read it as local wall-clock time — `formatValue` alone passes numbers through as-is, and
 * a UTC ISO string would label a local-midnight tick with the previous day east of UTC. A percent
 * is in display units on an axis as anywhere (73 is 73%).
 */
function buildAxisFormatter(fmt: string, locale?: string, timestamps = false, unit?: string): (value: number | string) => string {
  const type = fmt.split(':')[0];
  const isDateFormat = type === 'date' || type === 'datetime' || type === 'time';
  return (raw: number | string) => {
    const value = timestamps && isDateFormat && typeof raw === 'number' && Number.isFinite(raw)
      ? localIsoString(raw)
      : raw;
    return withUnit(formatValue(value, fmt, locale), unit);
  };
}

/**
 * A number in the locale, with as many fraction digits as the value itself carries — an axis tick
 * of 0.25 stays 0.25 (`0,25`), never rounded to the Intl default of three.
 */
function localeNumberFormatter(locale?: string): (value: number) => string {
  const cache = new Map<number, Intl.NumberFormat>();
  return (value: number) => {
    const text = String(value);
    if (value === 0) value = 0; // never «-0»
    if (/e/i.test(text)) return text;
    const digits = Math.min(text.split('.')[1]?.length ?? 0, 20);
    let nf = cache.get(digits);
    if (!nf) {
      nf = new Intl.NumberFormat(locale, { maximumFractionDigits: digits });
      cache.set(digits, nf);
    }
    return nf.format(value);
  };
}

/**
 * A time axis's tick by what is new at it, as ECharts chooses it — the year, the month, the day or the time of day — with
 * the month named in the locale: `29 · 12월 · 3`. The rest is ECharts' own template: figures alone, and no wider, so the
 * tick where a year begins keeps its room. Among `hours` a day's number alone reads as one of them, so a midnight there says its
 * month too. A tick a step up (the month among days) stays in the axis's `primary` style.
 */
function timeTickFormatter(locale?: string, hours = false): LocaleFormatters['timeFormatter'] {
  const month = new Intl.DateTimeFormat(locale, { month: 'short' });
  const day = new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' });
  return (value, _index, tick) => {
    const at = new Date(value);
    let text: string;
    if (at.getMilliseconds()) text = '{HH}:{mm}:{ss} {SSS}';
    else if (at.getSeconds()) text = '{HH}:{mm}:{ss}';
    else if (at.getHours() || at.getMinutes()) text = '{HH}:{mm}';
    else if (hours) text = day.format(at);
    else if (at.getDate() > 1) text = '{d}';
    else text = at.getMonth() > 0 ? month.format(at) : '{yyyy}';
    return tick?.level ? `{primary|${text}}` : text;
  };
}

/**
 * Locale defaults for numbers ECharts would otherwise write itself:
 * - a `value` / `log` axis without a label formatter (xFormat · yFormat · valueAxisFormat set one);
 * - a `time` axis without one, whose month names ECharts writes in English;
 * - a tooltip without `formatter` / `valueFormatter`, unless a time axis is present (its values are
 *   timestamps that ECharts formats as dates).
 * Runs before the `options.echarts` passthrough and again on the merged option — an axis or a tooltip only the
 * passthrough declares gets the default too. It fills only where no formatter is set, so one the spec sets there still wins.
 */
function applyLocaleNumberDefaults(result: Record<string, unknown>, locale?: string): void {
  const { axisFormatter, timeFormatter, valueFormatter } = localeFormatters(locale);
  let hasTimeAxis = false;

  for (const key of ['xAxis', 'yAxis'] as const) {
    const axis = result[key];
    const withDefault = (a: unknown): unknown => {
      if (!isPlainObject(a)) return a;
      if (a.type === 'time') hasTimeAxis = true;
      if (a.type !== 'value' && a.type !== 'log' && a.type !== 'time') return a;
      const label = isPlainObject(a.axisLabel) ? a.axisLabel : {};
      if (label.formatter !== undefined) return a;
      return { ...a, axisLabel: { ...label, formatter: a.type === 'time' ? timeFormatter : axisFormatter } };
    };
    if (Array.isArray(axis)) result[key] = axis.map(withDefault);
    else if (axis) result[key] = withDefault(axis);
  }

  const tooltip = result.tooltip;
  if (!isPlainObject(tooltip) || hasTimeAxis) return;
  if (tooltip.formatter !== undefined || tooltip.valueFormatter !== undefined) return;
  result.tooltip = { ...tooltip, valueFormatter };
}

/**
 * The value an axis pointer writes — the first line of the tooltip over a numeric x axis — as the axis writes its
 * ticks. ECharts words it on its own, in English grouping and padded to the axis's precision, whatever the tick labels
 * say. Runs on the merged option, so a format the `options.echarts` passthrough gives the axis is followed and a
 * formatter it gives the pointer wins.
 */
function applyPointerFormat(result: Record<string, unknown>, locale?: string): void {
  const { axisFormatter, pointerFormatter } = localeFormatters(locale);
  const withPointer = (a: unknown): unknown => {
    if (!isPlainObject(a) || (a.type !== 'value' && a.type !== 'log')) return a;
    const pointer = isPlainObject(a.axisPointer) ? a.axisPointer : {};
    const label = isPlainObject(pointer.label) ? pointer.label : {};
    if (label.formatter !== undefined) return a;
    const tick = isPlainObject(a.axisLabel) ? a.axisLabel.formatter : undefined;
    let formatter = pointerFormatter;
    if (typeof tick === 'string') formatter = (point) => tick.replace('{value}', pointerFormatter(point));
    else if (typeof tick === 'function' && tick !== axisFormatter) formatter = (point) => String(((tick as { whole?: typeof tick }).whole ?? tick)(point.value, 0));
    return { ...a, axisPointer: { ...pointer, label: { ...label, formatter } } };
  };
  for (const key of ['xAxis', 'yAxis'] as const) {
    const axis = result[key];
    if (Array.isArray(axis)) result[key] = axis.map(withPointer);
    else if (axis) result[key] = withPointer(axis);
  }
}

/** `value` to four significant digits, and never fewer than all its whole ones and a decimal: 132.48291 → 132.5. */
function shortNumber(value: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  const decimals = Math.max(1, 3 - Math.floor(Math.log10(Math.abs(value))));
  return decimals > 100 ? value : Number(value.toFixed(decimals));
}

/**
 * What a reference line without a label says: its value as its axis writes one. ECharts words it with a decimal point
 * whatever the locale. A date is left to ECharts, which writes it as the time axis does.
 */
function labelReferenceValues(result: Record<string, unknown>, locale?: string): void {
  const { axisFormatter } = localeFormatters(locale);
  for (const s of (result.series as Record<string, unknown>[] | undefined) ?? []) {
    for (const item of ((s.markLine as { data?: Record<string | symbol, unknown>[] } | undefined)?.data ?? [])) {
      const value = item[REFERENCE_VALUE];
      delete item[REFERENCE_VALUE];
      if (typeof value !== 'number') continue;
      const key = item.xAxis !== undefined ? 'xAxis' : 'yAxis';
      const axis = [result[key]].flat()[0] as Record<string, unknown> | undefined;
      if (axis?.type === 'time') continue;
      const tick = (axis?.axisLabel as { formatter?: unknown } | undefined)?.formatter;
      const onAxis = item[key] === value && axis?.type !== 'category' && typeof tick === 'function';
      item.label = { ...(item.label as object), formatter: onAxis ? String(tick(value, 0)) : axisFormatter(value) };
    }
  }
}

interface LocaleFormatters {
  axisFormatter: (value: number | string) => string;
  timeFormatter: (value: number, index?: number, tick?: { level?: number }) => string;
  valueFormatter: (value: unknown) => string | string[];
  /** A tick stands at a round value and is written with every digit it has; a point can stand anywhere, and is cut short. */
  pointerFormatter: (point: { value: number | string }) => string;
}

/** One set per locale — the same spec yields the same option, functions included. */
const LOCALE_FORMATTERS = new Map<string, LocaleFormatters>();

function localeFormatters(locale?: string): LocaleFormatters {
  const key = locale ?? '';
  let pair = LOCALE_FORMATTERS.get(key);
  if (!pair) {
    const format = localeNumberFormatter(locale);
    const readable = (v: unknown): string =>
      typeof v === 'number' ? (Number.isFinite(v) ? format(v) : '-') : v == null || v === '' ? '-' : String(v);
    pair = {
      axisFormatter: (value) => (typeof value === 'number' ? format(value) : String(value)),
      timeFormatter: timeTickFormatter(locale),
      valueFormatter: (value) => (Array.isArray(value) ? value.map(readable) : readable(value)),
      pointerFormatter: ({ value }) => (typeof value === 'number' ? format(shortNumber(value)) : String(value)),
    };
    LOCALE_FORMATTERS.set(key, pair);
  }
  return pair;
}

/**
 * Apply xFormat/yFormat to the corresponding axis in the ECharts option.
 * Handles both single axis and axis arrays (dual Y axis).
 */
function applyAxisFormat(
  result: Record<string, unknown>,
  axisKey: 'xAxis' | 'yAxis',
  fmt: string | undefined,
  locale?: string,
  unit?: string,
): void {
  if (!fmt || !result[axisKey]) return;

  const axis = result[axisKey];
  const formatter = buildAxisFormatter(fmt, locale, isPlainObject(axis) && axis.type === 'time', unit);

  // Ticks no closer than the format can tell apart: a whole-number format on an axis of 0 to 2 would write 0, 1, 1, 2, 2.
  const step = smallestStep(fmt);
  const spaced = (a: Record<string, unknown>) => (step !== undefined && a.type === 'value' && a.minInterval === undefined ? { minInterval: step } : {});

  if (Array.isArray(axis)) {
    // Dual axis — apply to all value-type axes
    result[axisKey] = (axis as Record<string, unknown>[]).map((a) => {
      if (a.type === 'value') {
        return { ...a, ...spaced(a), axisLabel: { ...(a.axisLabel as Record<string, unknown> ?? {}), formatter } };
      }
      return a;
    });
  } else if (isPlainObject(axis)) {
    const a = axis as Record<string, unknown>;
    result[axisKey] = { ...a, ...spaced(a), axisLabel: { ...(a.axisLabel as Record<string, unknown> ?? {}), formatter } };
  }
}

/** The smallest difference a format with fixed fraction digits shows (`number:0` → 1, `percent:1` → 0.1); none for any other. */
function smallestStep(fmt: string): number | undefined {
  const digits = /^(?:number|percent):(\d+)$/.exec(fmt)?.[1] ?? plainCodeDigits(fmt);
  return digits === undefined ? undefined : Number(`1e-${digits}`);
}
