import type { UWidgetSpec } from '../core/types.js';
import { isTone } from '../core/tone-names.js';
import { fadeAreas, hatchPattern, HATCHED } from './echarts-adapter.js';

/** Where a chart reads the widget's `--u-widget-*` tokens: an element's computed style, or a table when there is no page. */
export interface ChartTheme {
  /** A token's value, or `''` when it is unset. */
  token(name: string): string;
  /** A font-size token in px — 0 when it is unset. */
  fontPx(name: string): number;
  /** A colour token as the renderer's colour maths reads it (a `color-mix()` as the colour it comes to) — `token` where nothing can work it out. */
  color?(name: string): string;
}

/** The tokens a page colours a waterfall's bars with, by the series they are drawn in. */
export const STEP_COLORS: Record<string, string> = {
  Positive: '--u-widget-chart-increase',
  Negative: '--u-widget-chart-decrease',
  Total: '--u-widget-chart-total',
};

/** The places of a label beside its mark. */
const LABEL_SIDES = new Set<unknown>(['top', 'right', 'bottom', 'left']);

/** ECharts' colour functions (`echarts.color`) the theme needs; each gives nothing for a colour it cannot read. */
export interface ColorTools {
  parse(color: string): number[] | undefined;
  lum(color: string, backgroundLum: number): number;
  modifyAlpha(color: string, alpha: number): string | void;
}

/** The series palette: `--u-widget-chart-color-N` (1-based), or the primary colour alone when no palette is defined. */
export function themeColors({ token }: ChartTheme): string[] {
  const colors: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const c = token(`--u-widget-chart-color-${i}`);
    if (!c) break;
    colors.push(c);
  }
  const primary = token('--u-widget-primary');
  return colors.length === 0 && primary ? [primary] : colors;
}

/** The spec with the tones its `colors` names read from the theme — a picture takes a colour, not a token. */
export function withToneColors(spec: UWidgetSpec, theme: ChartTheme): UWidgetSpec {
  const colors = (spec.options as Record<string, unknown> | undefined)?.colors;
  if (!colors || typeof colors !== 'object' || Array.isArray(colors)) return spec;
  const read = Object.entries(colors).map(([name, color]) => [name, isTone(color) ? (theme.color ?? theme.token)(`--u-widget-tone-${color}`) : color]);
  return { ...spec, options: { ...spec.options, colors: Object.fromEntries(read) } };
}

/** Give a built option the theme's colours and type. What the spec chose itself stands. */
export function applyChartTheme(
  spec: UWidgetSpec,
  option: Record<string, unknown>,
  theme: ChartTheme,
  color: ColorTools,
): void {
  const options = spec.options as Record<string, unknown> | undefined;
  if (!Array.isArray(options?.colors) || options.colors.length === 0) {
    const colors = themeColors(theme);
    if (colors.length > 0) option.color = colors;
  }
  if (!(options?.echarts as Record<string, unknown> | undefined)?.backgroundColor && theme.token('--u-widget-bg')) {
    option.backgroundColor = 'transparent';
  }
  // ECharts tells a dark page from its own background, and ours is transparent: unsaid, it outlines labels in white.
  const bg = theme.token('--u-widget-bg');
  if (option.darkMode === undefined && bg && color.parse(bg)) option.darkMode = color.lum(bg, 1) < 0.4;
  const withAlpha = (value: string, alpha: number) => (color.modifyAlpha(value, alpha) || undefined);
  applyThemeStyle(option, theme);
  applyPartStyle(option, theme, withAlpha);
  if (spec.widget === 'chart.waterfall') colorSteps(option, theme, options?.colors);
  resolveColors(option, theme);
  fadeAreas(option, withAlpha);
}

function applyThemeStyle(option: Record<string, unknown>, theme: ChartTheme): void {
  const textColor = theme.token('--u-widget-text');
  const secondaryColor = theme.token('--u-widget-text-secondary');
  const borderColor = theme.token('--u-widget-border');

  if (!textColor) return; // no theme vars available

  // Text sizes follow the widget's type tokens (caption for axes and the chart's own text, label for the legend), so a
  // page that rescales its type — a large-text wall display — rescales the chart with it. A size the option already
  // carries (the compact layout's) is kept.
  const caption = theme.fontPx('--u-widget-font-size-caption');
  const label = theme.fontPx('--u-widget-font-size-label');

  // Global text style
  const fontFamily = theme.token('--u-widget-font-family');
  option.textStyle = {
    ...(caption ? { fontSize: caption } : {}),
    ...(option.textStyle as Record<string, unknown>),
    color: textColor,
    ...(fontFamily && { fontFamily }),
  };

  // Axis styling — the theme's colours under what the axis already carries: a colour given in `options.echarts` wins
  const mergeAxisTheme = (axis: unknown): unknown => {
    if (!axis || typeof axis !== 'object') return axis;
    if (Array.isArray(axis)) return axis.map(mergeAxisTheme);
    const a = axis as Record<string, unknown>;
    const existingLine = a.axisLine as Record<string, unknown> ?? {};
    const existingLineStyle = existingLine.lineStyle as Record<string, unknown> ?? {};
    const existingSplit = a.splitLine as Record<string, unknown> ?? {};
    const existingSplitStyle = existingSplit.lineStyle as Record<string, unknown> ?? {};
    return {
      ...a,
      axisLabel: { ...(caption ? { fontSize: caption } : {}), color: secondaryColor || textColor, ...(a.axisLabel as Record<string, unknown> ?? {}) },
      axisLine: { ...existingLine, lineStyle: { color: borderColor || secondaryColor, ...existingLineStyle } },
      splitLine: { ...existingSplit, lineStyle: { color: borderColor, ...existingSplitStyle } },
    };
  };
  if (option.xAxis) option.xAxis = mergeAxisTheme(option.xAxis);
  if (option.yAxis) option.yAxis = mergeAxisTheme(option.yAxis);

  // The last values' words are read as text — in the text colour.
  // Reference lines' labels — in the secondary text colour unless a line gives its own (a data item's label wins).
  const series = Array.isArray(option.series) ? (option.series as Record<string, unknown>[]) : [];
  // A mark's label beside it stands on the page, not on the mark: in the text colour. ECharts gives a label without a
  // colour one of its own with a contrasting outline, which on a dark page drew the figures doubled. A label inside its
  // mark keeps that — there the outline is what sets it off.
  const beside = <T>(item: T, always = false): T => {
    const given = (item as { label?: Record<string, unknown> } | null)?.label;
    return given && given.show !== false && (always || LABEL_SIDES.has(given.position))
      ? { ...item, label: { color: textColor, textBorderWidth: 0, ...given } }
      : item;
  };
  for (const s of series) {
    const place = (s.label as { position?: unknown } | undefined)?.position;
    Object.assign(s, beside(s, s.type === 'radar' || (s.type === 'pie' && (place === undefined || place === 'outside' || place === 'outer'))));
    if (Array.isArray(s.data)) s.data = s.data.map((d) => beside(d));
    const mark = s.markPoint as { label?: Record<string, unknown> } | undefined;
    if (mark?.label) s.markPoint = { ...mark, label: { color: textColor, ...(label ? { fontSize: label } : {}), ...mark.label } };
    const markArea = s.markArea as { data: [{ itemStyle: Record<string | symbol, unknown>; label: object }, object][] } | undefined;
    if (markArea) {
      const ground = theme.token('--u-widget-bg');
      s.markArea = { ...markArea, data: markArea.data.map(([from, to]) => {
        const color = (from.itemStyle.color as string | undefined) ?? (secondaryColor || textColor || '#6b7280');
        const words = { color: secondaryColor || textColor, ...(ground && { textBorderColor: ground, textBorderWidth: 3 }) };
        return [{ ...from, itemStyle: { opacity: from.itemStyle.opacity, color: from.itemStyle[HATCHED] ? hatchPattern(color) : color }, label: { ...words, ...from.label } }, to];
      }) };
    }
    const markLine = s.markLine as Record<string, unknown> | undefined;
    if (!markLine) continue;
    s.markLine = { ...markLine, label: { color: secondaryColor || textColor, ...(markLine.label as Record<string, unknown> ?? {}) } };
  }

  // Legend — merge textStyle preserving existing properties
  if (option.legend && typeof option.legend === 'object') {
    const leg = option.legend as Record<string, unknown>;
    option.legend = { ...leg, textStyle: { ...(label ? { fontSize: label } : {}), color: textColor, ...(leg.textStyle as Record<string, unknown> ?? {}) } };
  }
}

/** The parts ECharts paints in colours made for a white page: a radar's web, a colour scale's ends, the inside of a box, the gap between funnel steps. */
function applyPartStyle(option: Record<string, unknown>, { token }: ChartTheme, withAlpha: (color: string, alpha: number) => string | undefined): void {
  type Style = Record<string, unknown> | undefined;
  const secondary = token('--u-widget-text-secondary') || token('--u-widget-text');
  const border = token('--u-widget-border');
  const bg = token('--u-widget-bg');
  const radar = option.radar as Record<string, Style> | undefined;
  if (radar && !Array.isArray(radar)) {
    const band = border && withAlpha(border, 0.25);
    const line = (part: Style) => ({ ...part, lineStyle: { ...(border && { color: border }), ...(part?.lineStyle as Style) } });
    option.radar = {
      ...radar,
      axisName: { ...(secondary && { color: secondary }), ...radar.axisName },
      axisLine: line(radar.axisLine),
      splitLine: line(radar.splitLine),
      ...(band && { splitArea: { areaStyle: { color: [band, 'transparent'] }, ...radar.splitArea } }),
    };
  }
  const scale = option.visualMap as Record<string, unknown> | undefined;
  if (scale && !Array.isArray(scale) && secondary) option.visualMap = { ...scale, textStyle: { color: secondary, ...(scale.textStyle as Style) } };
  if (!bg) return;
  for (const s of (Array.isArray(option.series) ? option.series : []) as Record<string, Style | string>[]) {
    if (s.type === 'boxplot') s.itemStyle = { color: bg, ...(s.itemStyle as Style) };
    if (s.type === 'funnel') s.itemStyle = { borderColor: bg, ...(s.itemStyle as Style) };
  }
}

/** A waterfall's increases, decreases and totals in the colours the page gives them, where it gives any and the spec none. */
function colorSteps(option: Record<string, unknown>, theme: ChartTheme, own: unknown): void {
  if (Array.isArray(own) && own.length > 0) return;
  for (const s of option.series as { name?: string; itemStyle?: object }[]) {
    if ((own as Record<string, unknown> | undefined)?.[s.name ?? '']) continue;
    const name = STEP_COLORS[s.name ?? ''];
    const color = name && (theme.color ?? theme.token)(name);
    if (color) s.itemStyle = { ...s.itemStyle, color };
  }
}

/** The adapter names a theme colour as `var(--token, fallback)`; the renderer needs the colour itself. */
function resolveColors(option: Record<string, unknown>, theme: ChartTheme): void {
  const read = <K extends 'color' | 'fill' | 'fontFamily'>(style: { [key in K]?: unknown } | undefined, key: K) => {
    const [, name, fallback] = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(String(style?.[key])) ?? [];
    if (name) style![key] = (key === 'fontFamily' ? theme.token : theme.color ?? theme.token)(name) || fallback;
  };
  const [centre] = [option.graphic].flat() as { children?: { style?: { fill?: unknown; fontFamily?: unknown } }[] }[];
  for (const child of centre?.children ?? []) {
    read(child.style, 'fill');
    read(child.style, 'fontFamily');
  }
  for (const s of [option.series].flat() as Record<string, any>[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
    read(s?.markLine?.lineStyle, 'color');
    read(s?.itemStyle, 'color');
    if (Array.isArray(s?.data)) for (const item of s.data) read(item?.itemStyle, 'color');
  }
}
