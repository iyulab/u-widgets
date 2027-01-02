/**
 * @module u-widgets/static
 *
 * Draw a `chart.*` spec to an SVG string, with no DOM: at build time, on a server, for paper. Requires `echarts` as a peer
 * dependency.
 *
 * @example
 * ```ts
 * import { renderToSvgString } from '@iyulab/u-widgets/static';
 *
 * const svg = renderToSvgString(
 *   { widget: 'chart.line', title: 'ROC', data: [{ fpr: 0, tpr: 0 }, { fpr: 1, tpr: 1 }], mapping: { x: 'fpr', y: 'tpr' } },
 *   { width: 480, height: 320, theme: 'dark' },
 * );
 * ```
 */

import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import type { UWidgetSpec } from './core/types.js';
import { formatValue } from './core/format.js';
import { infer } from './core/infer.js';
import { formatTemplate, getLocaleStrings, resolveLocale } from './core/locale.js';
import { normalize } from './core/normalize.js';
import { validate } from './core/schema.js';
import { categoryArea, categoryBands, chartCategories, chosenNameSpacing, readCategories } from './renderers/chart-categories.js';
import { CHART_MODULES } from './renderers/chart-modules.js';
import { applyChartTheme, withToneColors } from './renderers/chart-theme.js';
import type { MeasureText } from './renderers/drawn-chart.js';
import { fitToVersion, toEChartsOption, type HatchPattern } from './renderers/echarts-adapter.js';
import { applyEndLabels, layEndLabels, readEndLabels } from './renderers/end-label-layout.js';
import { applyLineLabels, layLineLabels, readAxisNames, readLineLabels } from './renderers/line-label-layout.js';
import { tokenTable } from './renderers/static-tokens.js';
import { writeSvg, type SvgNode } from './renderers/svg-writer.js';

echarts.use([...CHART_MODULES, SVGRenderer]);

export interface StaticChartOptions {
  /** Width of the picture in px. Default 600. */
  width?: number;
  /** Height of the picture in px. Default 300, as `<u-widget>` draws a chart. */
  height?: number;
  /** The colours to draw with. Default `light`. */
  theme?: 'light' | 'dark';
  /**
   * `--u-widget-*` tokens over the theme's own — a brand palette, a page's font. Font sizes in `px`, `rem` or `em` (16px each);
   * a value may name another token with `var()`.
   */
  tokens?: Record<`--u-widget-${string}`, string>;
  /** Locale of numbers and words, unless `options.locale` in the spec names one. */
  locale?: string;
  /** The text alternative (`<desc>`). By default the chart's values, written out. */
  description?: string;
}

/**
 * Draw a `chart.*` spec as `<u-widget>` draws it, to a self-contained SVG string.
 *
 * The picture has no script, no `<style>` and no `style` attribute, so it shows under a strict content security policy, and the
 * same spec always gives the same string. It is named by the spec's `title` and described by its values. The background is
 * transparent; the title is not drawn — a page writes it, as `<u-widget>` does, over the picture.
 *
 * @throws When the spec is not valid, is not a chart this library draws, or has nothing to draw — no rows, or no value in any row
 * for a field the picture stands on.
 */
export function renderToSvgString(spec: UWidgetSpec, options: StaticChartOptions = {}): string {
  const { width = 600, height = 300, theme = 'light' } = options;
  const tokens = tokenTable(theme, options.tokens);
  const drawn = withToneColors(readSpec(spec, options.locale), tokens);
  const measure = (text: string, font: string) => echarts.format.getTextRect(text, font).width;

  const family = tokens.token('--u-widget-font-family') || 'sans-serif';
  const caption = `${tokens.fontPx('--u-widget-font-size-caption') || 12}px ${family}`;
  const label = `${tokens.fontPx('--u-widget-font-size-label') || 13}px ${family}`;
  const option = toEChartsOption(drawn, { width, height }, (text, part) => measure(text, part === 'legend' ? label : caption));
  if (!option.series) fail(`there is no "${drawn.widget}", or its data is not in the shape it reads.`);
  applyChartTheme(drawn, option, tokens, echarts.color);
  fitToVersion(option, echarts.version);
  // One still picture: an entrance animation would be written into it as CSS.
  option.animation = false;
  for (const s of [option.series].flat() as Record<string, unknown>[]) {
    // A treemap's trail of steps is a control.
    if (s?.type === 'treemap') s.breadcrumb = { show: false };
    for (const [from] of (s?.markArea as { data: { itemStyle: { color?: unknown } }[][] } | undefined)?.data ?? []) from!.itemStyle.color = asSvg(from!.itemStyle.color);
    if (typeof s?.renderItem === 'function') s.renderItem = withSvgPatterns(s.renderItem as RenderItem);
  }

  const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height });
  try {
    chart.setOption(option);
    const [labels, names] = [readLineLabels(option), readAxisNames(option)];
    if (applyLineLabels(option, labels, names, layLineLabels(chart, labels, names, measure))) chart.setOption(option, true);
    const ends = readEndLabels(drawn, option);
    if (applyEndLabels(ends, layEndLabels(chart, ends, measure))) chart.setOption(option, true);
    const title = drawn.title ?? `${drawn.widget} chart`;
    const description = options.description ?? describe(drawn, option);
    return write(chart, title, description, selection(drawn, option, chart, tokens.token('--u-widget-primary'), width, height, measure));
  } finally {
    chart.dispose();
  }
}

function fail(why: string): never {
  throw new Error(`[@iyulab/u-widgets] renderToSvgString: ${why}`);
}

/** The mapped fields a chart stands on: with no value in any row there is no picture, only its frame. A list of `y` needs one of them. */
const DRAWN_FROM = ['x', 'y', 'value', 'axis', 'start', 'end'] as const;

/** A build goes on past an empty picture and the page shows a blank place, so what a screen may show as «nothing yet» stops here. */
function holdValues(widget: string, data: unknown, mapping: object | undefined): void {
  if (!Array.isArray(data)) return;
  if (data.length === 0) fail(`the ${widget} spec has no data.`);
  for (const key of DRAWN_FROM) {
    const fields = [(mapping as Record<string, unknown> | undefined)?.[key] ?? []].flat() as string[];
    if (fields.length > 0 && !data.some((row) => fields.some((f) => (row as Record<string, unknown> | null)?.[f] != null))) {
      fail(`no row of the ${widget} spec has a value for ${fields.map((f) => `"${f}"`).join(' or ')} (mapping.${key}).`);
    }
  }
}

/** The spec as `<u-widget>` hands it to its chart: checked, normalized, with its mapping and locale filled in. */
function readSpec(spec: UWidgetSpec, locale?: string): UWidgetSpec {
  const { valid, errors } = validate(spec);
  if (!valid) fail(errors.join('; '));
  const normalized = normalize(spec);
  const { widget, data } = normalized;
  if (!widget.startsWith('chart.')) fail(`"${widget}" is not a chart — only chart.* widgets are drawn to SVG.`);
  if (!data) fail(`the ${widget} spec has no data.`);
  const mapping = normalized.mapping ?? infer(widget, data);
  holdValues(widget, data, mapping);
  const tag = (normalized.options?.locale as string | undefined) ?? resolveLocale(locale);
  return { ...normalized, ...(mapping && { mapping }), options: { ...normalized.options, ...(tag && { locale: tag }) } };
}

type RenderItem = (...args: unknown[]) => { style?: { fill?: unknown } } | undefined;

/** Hatching as SVG lines — with a document about, its pattern holds a canvas too, which would be written as an image. */
const asSvg = (fill: unknown): unknown => ((fill as HatchPattern | undefined)?.svgElement ? { ...(fill as HatchPattern), image: undefined } : fill);

/** A gantt's hatching as SVG lines. */
function withSvgPatterns(renderItem: RenderItem): RenderItem {
  return (...args) => {
    const element = renderItem(...args);
    if (element?.style) element.style.fill = asSvg(element.style.fill);
    return element;
  };
}

/** `options.selected`, drawn as `<u-widget>` marks the chosen category. */
function selection(spec: UWidgetSpec, option: Record<string, unknown>, chart: echarts.ECharts, color: string, width: number, height: number, measure: MeasureText): SvgNode | null {
  const { selectable, selected } = (spec.options ?? {}) as { selectable?: unknown; selected?: unknown };
  const categories = selectable === true && selected !== undefined ? chartCategories(spec, option) : null;
  const at = categories?.items.findIndex(({ name }) => name === String(selected)) ?? -1;
  if (at < 0) return null;
  const across = categories!.axis === 'x';
  const [top, bottom] = categoryArea(option, height);
  const [from, size] = categoryBands(chart, categories!, across ? [0, width] : [top, bottom])[at];
  const spacing = chosenNameSpacing(option, categories!, at, size, measure);
  if (spacing) chart.setOption(spacing);
  const box = across ? [from, top, size, bottom - top] : [0, from, width, size];
  const [x, y, w, h] = [box[0] + 0.5, box[1] + 0.5, box[2] - 1, box[3] - 1].map((n) => Math.round(n * 100) / 100);
  return { tag: 'rect', attrs: { x, y, width: w, height: h, rx: 4, fill: color, 'fill-opacity': 0.12, stroke: color } };
}

/** More rows than this are counted, not read out. */
const MAX_DESCRIBED = 50;

/** The chart's values in words: each category with its values, or the mapped fields row by row. */
function describe(spec: UWidgetSpec, option: Record<string, unknown>): string {
  const locale = spec.options?.locale as string | undefined;
  const categories = spec.widget === 'chart.histogram' ? readCategories(option, getLocaleStrings(locale).noValue) : chartCategories(spec, option);
  let head = '';
  let rows: string[];
  if (categories) {
    rows = categories.items.map(({ text }) => text);
  } else {
    if (!Array.isArray(spec.data)) return '';
    const data = spec.data as Record<string, unknown>[];
    const named = Object.values(spec.mapping ?? {}).flat().filter((f): f is string => typeof f === 'string' && data.some((row) => f in row));
    const fields = [...new Set(named.length > 0 ? named : Object.keys(data[0] ?? {}).filter((k) => typeof data[0][k] !== 'object'))];
    if (fields.length === 0) return '';
    head = `${fields.join(', ')}: `;
    const write = (value: unknown) => (typeof value === 'number' ? formatValue(value, 'number', locale) : value == null ? '–' : String(value));
    rows = data.map((row) => fields.map((f) => write(row[f])).join(', '));
  }
  const more = rows.length - MAX_DESCRIBED;
  const rest = more > 0 ? `; ${formatTemplate(getLocaleStrings(locale).moreItems, { count: more })}` : '';
  return head + rows.slice(0, MAX_DESCRIBED).join('; ') + rest;
}

/** ECharts' SVG renderer, which hands its picture over as elements before it writes them — its own writer is not safe (see writeSvg). */
interface SvgPainter {
  renderToVNode(options: { animation: boolean; emphasis: boolean; willUpdate: boolean; compress: boolean; useViewBox: boolean }): SvgNode;
}

/** Write the picture out, named and described, its ids after its own content: the same spec gives the same string. */
function write(chart: echarts.ECharts, title: string, description: string, over: SvgNode | null): string {
  const painter = (chart.getZr() as unknown as { painter: SvgPainter }).painter;
  const { attrs, children = [] } = painter.renderToVNode({ animation: false, emphasis: false, willUpdate: false, compress: true, useViewBox: true });
  const picture: SvgNode = { tag: 'svg', attrs, children: [...children, over] };
  const id = `uw-${hash(writeSvg(picture, '') + title + description)}`;
  return writeSvg({
    ...picture,
    attrs: { ...attrs, role: 'img', 'aria-labelledby': `${id}-title`, 'aria-describedby': description ? `${id}-desc` : null },
    children: [
      { tag: 'title', attrs: { id: `${id}-title` }, text: title },
      description ? { tag: 'desc', attrs: { id: `${id}-desc` }, text: description } : null,
      ...picture.children!,
    ],
  }, id);
}

/** A short name for a string (FNV-1a), the same wherever it is computed. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
