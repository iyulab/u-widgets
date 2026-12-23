import type { UWidgetSpec } from '../core/types.js';
import { fadeAreas } from './echarts-adapter.js';

/** Where a chart reads the widget's `--u-widget-*` tokens: an element's computed style, or a table when there is no page. */
export interface ChartTheme {
  /** A token's value, or `''` when it is unset. */
  token(name: string): string;
  /** A font-size token in px — 0 when it is unset. */
  fontPx(name: string): number;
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

/** Give a built option the theme's colours and type. What the spec chose itself stands. */
export function applyChartTheme(
  spec: UWidgetSpec,
  option: Record<string, unknown>,
  theme: ChartTheme,
  withAlpha: (color: string, alpha: number) => string | undefined,
): void {
  const options = spec.options as Record<string, unknown> | undefined;
  if (!Array.isArray(options?.colors) || options.colors.length === 0) {
    const colors = themeColors(theme);
    if (colors.length > 0) option.color = colors;
  }
  if (!(options?.echarts as Record<string, unknown> | undefined)?.backgroundColor && theme.token('--u-widget-bg')) {
    option.backgroundColor = 'transparent';
  }
  applyThemeStyle(option, theme);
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

  // Axis styling — deep-merge into existing axis config preserving all existing properties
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
      axisLabel: { ...(caption ? { fontSize: caption } : {}), ...(a.axisLabel as Record<string, unknown> ?? {}), color: secondaryColor || textColor },
      axisLine: { ...existingLine, lineStyle: { ...existingLineStyle, color: borderColor || secondaryColor } },
      splitLine: { ...existingSplit, lineStyle: { ...existingSplitStyle, color: borderColor } },
    };
  };
  if (option.xAxis) option.xAxis = mergeAxisTheme(option.xAxis);
  if (option.yAxis) option.yAxis = mergeAxisTheme(option.yAxis);

  // The last values' words are read as text — in the text colour.
  // Reference lines' labels — in the secondary text colour unless a line gives its own (a data item's label wins).
  const series = Array.isArray(option.series) ? (option.series as Record<string, unknown>[]) : [];
  for (const s of series) {
    const mark = s.markPoint as { label?: Record<string, unknown> } | undefined;
    if (mark?.label) s.markPoint = { ...mark, label: { color: textColor, ...(label ? { fontSize: label } : {}), ...mark.label } };
    const markLine = s.markLine as Record<string, unknown> | undefined;
    if (!markLine) continue;
    s.markLine = { ...markLine, label: { color: secondaryColor || textColor, ...(markLine.label as Record<string, unknown> ?? {}) } };
  }

  // Legend — merge textStyle preserving existing properties
  if (option.legend && typeof option.legend === 'object') {
    const leg = option.legend as Record<string, unknown>;
    option.legend = { ...leg, textStyle: { ...(label ? { fontSize: label } : {}), ...(leg.textStyle as Record<string, unknown> ?? {}), color: textColor } };
  }
}

/** The adapter names a theme colour as `var(--token, fallback)`; the renderer needs the colour itself. */
function resolveColors(option: Record<string, unknown>, { token }: ChartTheme): void {
  const read = (style: { color?: unknown } | undefined) => {
    const [, name, fallback] = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(String(style?.color)) ?? [];
    if (name) style!.color = token(name) || fallback;
  };
  for (const s of [option.series].flat() as Record<string, any>[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
    read(s?.markLine?.lineStyle);
    if (Array.isArray(s?.data)) for (const item of s.data) read(item?.itemStyle);
  }
}
