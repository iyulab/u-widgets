import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UWidgetSpec, UWidgetEvent } from '../core/types.js';
import { toEChartsOption, chartLayoutKey, fadeAreas, type ChartSize } from '../renderers/echarts-adapter.js';
import { placeLineLabels, type LineLabel, type LineLabelPlace } from '../renderers/line-label-layout.js';
import { chartCategories, type ChartCategories } from '../renderers/chart-categories.js';
import { themeStyles } from '../styles/tokens.js';
import { onPageThemeChange } from '../theme-watch.js';

// Tree-shakeable ECharts imports
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart, ScatterChart, RadarChart, HeatmapChart, BoxplotChart, FunnelChart, TreemapChart, CustomChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  RadarComponent,
  MarkLineComponent,
  MarkPointComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

// The CDN script maps these imports onto the page's `echarts` global, a full build that has every chart and
// component registered already and exports none of them by name — `use` is then given nothing to install.
echartsUse([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  RadarChart,
  HeatmapChart,
  BoxplotChart,
  FunnelChart,
  TreemapChart,
  CustomChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  RadarComponent,
  MarkLineComponent,
  MarkPointComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

function echartsUse(modules: unknown[]): void {
  // Without that global there is nothing to install into; the other widgets of the script still draw.
  echarts.use?.(modules.filter(Boolean) as Parameters<typeof echarts.use>[0]);
}

/**
 * <uw-chart> — Chart widget (`chart.bar` · `chart.line` · `chart.area` · `chart.pie` · `chart.scatter` · `chart.radar` ·
 * `chart.heatmap` · `chart.box` · `chart.funnel` · `chart.waterfall` · `chart.treemap` · `chart.histogram` · `chart.gantt`).
 *
 * With `options.selectable` the categories of a bar, line, area or waterfall chart are a list a reader can choose from, by pointer
 * or keyboard (arrows, Enter); the choice is a `select` event, drawn picked out.
 *
 * Draws the spec's data with ECharts; the chart type comes from the widget name (`chart.bar` …), the series from the spec's mapping.
 */
@customElement('uw-chart')
export class UwChart extends LitElement {
  static styles = [
    themeStyles,
    css`
      /* 세로 flex 인 이유: 소비자가 호스트에 높이를 주면 그 제약이 차트 영역까지 닿아야 한다.
         종전에는 display:block 이라 아래 height 선언이 «고정 높이» 로 굳어, 대시보드 셀처럼
         호스트를 200px 로 제약한 자리에서 차트가 300px 를 유지해 100px 가 상자 밖으로 샜다
         (:host 에 overflow 가 없어 잘리지도 않고 이웃을 덮는다).
         flex-basis 가 auto 이므로 height 선언은 그대로 «기본 높이» 로 남는다 — 제약이 없으면
         300px 로 자라고, 있으면 그 높이를 채운다. ECharts 는 ResizeObserver 로 따라온다. */
      :host {
        display: flex;
        flex-direction: column;
        container: uw-chart / inline-size;
      }

      .chart-container {
        width: 100%;
        flex: 1 1 auto;
        min-height: 0;
        height: var(--u-widget-chart-height, 300px);
      }

      /* The choices stand over the canvas and take no pointer: the chart keeps its tooltip, and a press is read from the canvas. */
      .chart {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }

      .categories {
        position: absolute;
        inset: 0;
        overflow: clip;
        pointer-events: none;
      }

      .category {
        position: absolute;
        box-sizing: border-box;
        border-radius: 4px;
        outline: none;
      }

      .category[aria-selected='true'] {
        background: color-mix(in srgb, var(--u-widget-primary) 12%, transparent);
        border: 1px solid var(--u-widget-primary);
      }

      .category:focus-visible {
        outline: 2px solid var(--u-widget-primary);
        outline-offset: -2px;
      }

      @container uw-chart (max-width: 20rem) {
        .chart-container {
          height: var(--u-widget-chart-height-narrow, 200px);
        }
      }
    `,
  ];

  @property({ type: Object })
  spec: UWidgetSpec | null = null;

  private _chart: echarts.ECharts | null = null;
  private _container: HTMLDivElement | null = null;
  private _resizeObserver: ResizeObserver | null = null;
  /** The layout the current option was built for (see chartLayoutKey) — a resize that changes it rebuilds. */
  private _layoutKey = '';
  /** The labels over the vertical reference lines, and how they were last laid out — a resize that parts or joins them redraws. */
  private _lineLabels: { item: Record<string, unknown>; text: string; font: string }[] = [];
  private _lineLabelKey = '';
  /** The theme tokens the current option was built with (see _themeKey) — a page theme change that moves them redraws. */
  private _themeKey = '';
  private _unwatchTheme: (() => void) | null = null;

  /** The categories a reader can choose, and the pixels each one covers along its axis (`options.selectable`). */
  @state() private _categories: (ChartCategories & { bands: [from: number, size: number][] }) | null = null;
  @state() private _selected = -1;
  /** The category in the tab order. */
  @state() private _tabStop = 0;

  connectedCallback() {
    super.connectedCallback();
    // The canvas holds the colours it read when it drew; a page that switches its theme without touching this
    // widget (a `theme` attribute on <html>, a `dark` class, the system scheme) leaves it painted in the old one.
    this._unwatchTheme = onPageThemeChange(() => {
      if (this._chart && this._themeKey !== this._readThemeKey()) this._updateChart();
    });
  }

  render() {
    if (!this.spec) return nothing;
    const label = this.spec.title ?? `${this.spec.widget} chart`;
    return html`<div class="chart">
      <div class="chart-container" part="chart" role="img" aria-label=${label}></div>
      ${this._categories ? this._renderCategories(this._categories, label) : nothing}
    </div>`;
  }

  private _renderCategories({ axis, items, bands }: NonNullable<UwChart['_categories']>, label: string) {
    return html`<div class="categories" role="listbox" aria-label=${label}
      aria-orientation=${axis === 'x' ? 'horizontal' : 'vertical'} @keydown=${this._onCategoryKey}>
      ${items.map(({ text }, i) => {
        const [from, size] = bands[i];
        const box = axis === 'x' ? `left:${from}px;width:${size}px;top:0;bottom:0` : `top:${from}px;height:${size}px;left:0;right:0`;
        return html`<div class="category" part="category" role="option" aria-label=${text} aria-selected=${i === this._selected}
          tabindex=${i === this._tabStop ? 0 : -1} .style=${box} @focus=${() => { this._tabStop = i; }}></div>`;
      })}
    </div>`;
  }

  private _onCategoryKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { axis, items } = this._categories!;
    const at = this._tabStop;
    if (e.key === 'Enter' || e.key === ' ') {
      this._choose(at);
    } else {
      // The chart runs left to right whatever the page's direction, so the arrows are the screen's.
      const step: Record<string, number> = axis === 'x' ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 };
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : at + (step[e.key] ?? NaN);
      if (Number.isNaN(next)) return;
      this._tabStop = Math.min(items.length - 1, Math.max(0, next));
      this._focusTabStop();
    }
    e.preventDefault();
  };

  private _choose(index: number) {
    const item = this._categories?.items[index];
    if (!item) return;
    this._selected = this._tabStop = index;
    this._emitSelect({ name: item.name, ...(item.value !== undefined && { value: item.value }), dataIndex: index, _index: index });
  }

  /** Read the choices from the option just drawn, and where the axis puts them. */
  private _placeCategories(option: Record<string, unknown> | null) {
    const options = this.spec?.options as Record<string, unknown> | undefined;
    const found = option && options?.selectable === true ? chartCategories(this.spec!, option) : null;
    if (!found?.items.length) {
      this._categories = null;
      return;
    }
    const before = this._categories?.items;
    const chosen = before?.[this._selected]?.name;
    const stop = before?.[this._tabStop]?.name;
    const focused = this.shadowRoot!.activeElement?.classList.contains('category');
    const at = found.items.findIndex(({ name }) => name === (options!.selected === undefined ? chosen : String(options!.selected)));
    // A category keeps its place in the tab order by its name — new data may give it another row. A new choice takes it.
    if (chosen !== found.items[at]?.name || !before) this._tabStop = Math.max(0, at);
    else if (found.items[this._tabStop]?.name !== stop) {
      const moved = found.items.findIndex(({ name }) => name === stop);
      this._tabStop = moved >= 0 ? moved : at >= 0 ? at : Math.min(this._tabStop, found.items.length - 1);
    }
    this._selected = at;
    this._categories = { ...found, bands: this._bands(found) };
    if (focused) this._focusTabStop();
  }

  private _focusTabStop() {
    void this.updateComplete.then(() => this.shadowRoot?.querySelectorAll<HTMLElement>('.category')[this._tabStop]?.focus());
  }

  private _bands({ axis, items }: ChartCategories): [number, number][] {
    const centre = (i: number) => Number(this._chart!.convertToPixel(axis === 'x' ? { xAxisIndex: 0 } : { yAxisIndex: 0 }, i as never));
    const whole = axis === 'x' ? this._container!.clientWidth : this._container!.clientHeight;
    if (items.length < 2) return [[0, whole]];
    const size = Math.abs(centre(1) - centre(0));
    return items.map((_, i) => [centre(i) - size / 2, size]);
  }

  protected firstUpdated() {
    this._container = this.shadowRoot?.querySelector('.chart-container') as HTMLDivElement | null;
    this._initChart();
    // No observer (a test DOM such as jsdom): there is no layout to follow either.
    if (this._container && typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(() => {
        this._chart?.resize();
        if (this._layoutOf(this._canvasSize()) !== this._layoutKey || JSON.stringify(this._layLineLabels()) !== this._lineLabelKey) this._updateChart();
        else if (this._categories) this._categories = { ...this._categories, bands: this._bands(this._categories) };
      });
      this._resizeObserver.observe(this._container);
    }
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('spec') && this._container) {
      this._updateChart();
    }
  }

  private _initChart() {
    if (!this._container || !this.spec) return;

    if (!('init' in echarts)) {
      console.warn('[@iyulab/u-widgets] uw-chart: ECharts is not on the page — load the echarts script before u-widgets.global.js.');
      return;
    }

    try {
      this._chart = echarts.init(this._container);
      this._chart.on('click', (params: Record<string, unknown>) => {
        if (!this._categories) this._onChartClick(params);
      });
      // Anywhere in a category's band, not only on its mark — a small bar is a small target.
      this._chart.getZr().on('click', ({ offsetX, offsetY }: { offsetX: number; offsetY: number }) => {
        const at = this._categories?.axis === 'x' ? offsetX : offsetY;
        if (this._categories) this._choose(this._categories.bands.findIndex(([from, size]) => at >= from && at < from + size));
      });
      this._updateChart();
    } catch (e) {
      console.warn('[@iyulab/u-widgets] uw-chart: failed to initialize ECharts:', (e as Error).message);
    }
  }

  private _onChartClick(params: Record<string, unknown>) {
    const data: Record<string, unknown> = {
      name: params.name as string,
      seriesName: params.seriesName as string,
      value: params.value,
      dataIndex: params.dataIndex as number,
    };
    // Charts that split rows across series (color groups) or skip rows tag each mark with its
    // spec.data row, since dataIndex is then local to the series. Reported as _index — the same key
    // table and list use for the selected row's index in spec.data.
    const item = params.data;
    if (item && typeof item === 'object' && !Array.isArray(item)
      && typeof (item as Record<string, unknown>).rowIndex === 'number') {
      data._index = (item as Record<string, unknown>).rowIndex;
    }
    this._emitSelect(data);
  }

  private _emitSelect(data: Record<string, unknown>) {
    if (!this.spec) return;
    const detail: UWidgetEvent = { type: 'select', widget: this.spec.widget, id: this.spec.id, data };
    this.dispatchEvent(
      new CustomEvent('u-widget-internal', {
        detail,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _updateChart() {
    if (!this._chart || !this.spec) return;

    const size = this._canvasSize();
    this._layoutKey = this._layoutOf(size);
    this._themeKey = this._readThemeKey();
    const option = toEChartsOption(this.spec, size);

    // Inject theme colors from CSS custom properties,
    // but only if the spec didn't provide explicit colors
    const hasSpecColors = Array.isArray(
      (this.spec.options as Record<string, unknown> | undefined)?.colors,
    ) && ((this.spec.options as Record<string, unknown>).colors as unknown[]).length > 0;
    if (!hasSpecColors) {
      const themeColors = this._readThemeColors();
      if (themeColors.length > 0) {
        option.color = themeColors;
      }
    }
    const hasExplicitBg = !!(
      (this.spec.options as Record<string, unknown> | undefined)?.echarts as Record<string, unknown> | undefined
    )?.backgroundColor;
    if (!hasExplicitBg && this._readCSSVar('--u-widget-bg')) {
      option.backgroundColor = 'transparent';
    }

    // Inject text/axis/grid theme from CSS variables
    this._applyThemeStyle(option);
    if (!hasSpecColors) this._colorSteps(option);
    this._resolveColors(option);
    fadeAreas(option, (color, alpha) => echarts.color.modifyAlpha(color, alpha) as string | undefined);

    this._chart.setOption(option, true);

    // Where two labels meet depends on the drawn plot, so they are laid out once it stands.
    this._lineLabels = this._readLineLabels(option);
    const places = this._layLineLabels();
    this._lineLabelKey = JSON.stringify(places);
    if (places.some((p) => p.align !== 'center' || p.row > 0)) {
      this._applyLineLabels(option, places);
      this._chart.setOption(option, true);
    }
    // After this update: the choices are drawn by the next one.
    queueMicrotask(() => { if (this._chart) this._placeCategories(option); });
  }

  private _readLineLabels(option: Record<string, unknown>): typeof this._lineLabels {
    const base = option.textStyle as { fontSize?: number; fontFamily?: string } | undefined;
    const series = Array.isArray(option.series) ? (option.series as Record<string, unknown>[]) : [];
    return series.flatMap((s) => {
      const markLine = s.markLine as { data?: unknown[]; label?: Record<string, unknown> } | undefined;
      return (Array.isArray(markLine?.data) ? markLine.data : []).flatMap((entry) => {
        const item = entry as Record<string, unknown>;
        if (!item || Array.isArray(entry) || item.xAxis === undefined) return [];
        const label = { ...markLine!.label, ...(item.label as Record<string, unknown> | undefined) };
        // Words only ECharts knows (a date it writes itself, a passthrough's function), or a place the spec chose.
        if (typeof label.formatter !== 'string' || label.show === false || (label.position !== 'end' && label.position !== 'start')) return [];
        const font = `${label.fontSize ?? base?.fontSize ?? 12}px ${label.fontFamily ?? base?.fontFamily ?? 'sans-serif'}`;
        return [{ item, text: label.formatter, font }];
      });
    });
  }

  private _layLineLabels(): LineLabelPlace[] {
    if (!this._chart || this._lineLabels.length < 2) return [];
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) return [];
    const labels: LineLabel[] = this._lineLabels.map(({ item, text, font }) => {
      pen.font = font;
      return { x: Number(this._chart!.convertToPixel({ xAxisIndex: 0 }, item.xAxis as number | string)), width: pen.measureText(text).width };
    });
    if (labels.some((l) => !Number.isFinite(l.x))) return [];
    return placeLineLabels(labels, this._chart.getWidth());
  }

  private _applyLineLabels(option: Record<string, unknown>, places: LineLabelPlace[]) {
    const rowHeight = (font: string) => Math.ceil(parseFloat(font) * 1.3);
    this._lineLabels.forEach(({ item, font }, i) => {
      const { align, row } = places[i];
      item.label = {
        ...(item.label as object),
        ...(align !== 'center' && { align, padding: align === 'right' ? [0, 3, 0, 0] : [0, 0, 0, 3] }),
        ...(row > 0 && { distance: LINE_LABEL_DISTANCE + row * rowHeight(font) }),
      };
    });
    const rows = Math.max(...places.map((p) => p.row));
    const grid = option.grid as { top?: unknown } | undefined;
    if (rows > 0 && typeof grid?.top === 'number') {
      option.grid = { ...grid, top: grid.top + rows * Math.max(...this._lineLabels.map((l) => rowHeight(l.font))) };
    }
  }

  /** A waterfall's increases, decreases and totals in the colours the page gives them, where it gives any. */
  private _colorSteps(option: Record<string, unknown>) {
    if (this.spec?.widget !== 'chart.waterfall') return;
    for (const s of option.series as { name?: string; itemStyle?: object }[]) {
      const token = STEP_COLORS[s.name ?? ''];
      const color = token && this._readColor(token);
      if (color) s.itemStyle = { ...s.itemStyle, color };
    }
  }

  /** The adapter names a theme colour as `var(--token, fallback)`; the canvas needs the colour itself. */
  private _resolveColors(option: Record<string, unknown>) {
    const read = (style: { color?: unknown } | undefined) => {
      const [, token, fallback] = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(String(style?.color)) ?? [];
      if (token) style!.color = this._readColor(token) || fallback;
    };
    for (const s of [option.series].flat() as Record<string, any>[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
      read(s?.markLine?.lineStyle);
      read(s?.itemStyle);
      if (Array.isArray(s?.data)) for (const item of s.data) read(item?.itemStyle);
    }
  }

  /** What of the canvas's size the option was built for — a waterfall wraps its names to its width. */
  private _layoutOf(size: ChartSize | undefined): string {
    return chartLayoutKey(size) + (this.spec?.widget === 'chart.waterfall' ? `:${size?.width}` : '');
  }

  private _canvasSize(): ChartSize | undefined {
    if (!this._container) return undefined;
    return { width: this._container.clientWidth, height: this._container.clientHeight };
  }

  private _applyThemeStyle(option: Record<string, unknown>) {
    const textColor = this._readCSSVar('--u-widget-text');
    const secondaryColor = this._readCSSVar('--u-widget-text-secondary');
    const borderColor = this._readCSSVar('--u-widget-border');

    if (!textColor) return; // no theme vars available

    // Text sizes follow the widget's type tokens (caption for axes and the chart's own text, label for the legend), so a
    // page that rescales its type — a large-text wall display — rescales the chart with it. A size the option already
    // carries (the compact layout's) is kept.
    const caption = this._readFontPx('--u-widget-font-size-caption');
    const label = this._readFontPx('--u-widget-font-size-label');

    // Global text style
    const fontFamily = this._readCSSVar('--u-widget-font-family');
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

  private _readThemeColors(): string[] {
    const colors: string[] = [];
    // Read --u-widget-chart-color-N (1-based) custom properties
    for (let i = 1; i <= 10; i++) {
      const c = this._readCSSVar(`--u-widget-chart-color-${i}`);
      if (c) colors.push(c);
      else break;
    }
    // Fallback: use --u-widget-primary as first color if no palette defined
    if (colors.length === 0) {
      const primary = this._readCSSVar('--u-widget-primary');
      if (primary) colors.push(primary);
    }
    return colors;
  }

  private _readCSSVar(name: string): string {
    return getComputedStyle(this).getPropertyValue(name).trim();
  }

  /** A colour token as the canvas's colour maths reads it: `color-mix()`, `oklch()` and the like come back as `rgb()`. */
  private _readColor(name: string): string {
    const value = this._readCSSVar(name);
    if (!value || /^(#|rgba?\()/i.test(value) || !CSS.supports('color', value)) return value;
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!pen) return value;
    pen.fillStyle = value;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    return `rgba(${r},${g},${b},${a / 255})`;
  }

  private _fontProbe?: HTMLSpanElement;

  /** A font-size token in px, as the browser resolves it here (rem, em, calc) — 0 when the token is unset. */
  private _readFontPx(name: string): number {
    if (!this._readCSSVar(name) || !this.shadowRoot) return 0;
    if (!this._fontProbe) {
      this._fontProbe = document.createElement('span');
      this._fontProbe.setAttribute('aria-hidden', 'true');
      this._fontProbe.style.cssText = 'position: absolute; visibility: hidden; pointer-events: none;';
      this.shadowRoot.appendChild(this._fontProbe);
    }
    this._fontProbe.style.fontSize = `var(${name})`;
    return parseFloat(getComputedStyle(this._fontProbe).fontSize) || 0;
  }

  /** Every token _updateChart reads, in one string — equal keys draw the same chart. */
  private _readThemeKey(): string {
    return [
      ...this._readThemeColors(),
      this._readCSSVar('--u-widget-bg'),
      this._readCSSVar('--u-widget-text'),
      this._readCSSVar('--u-widget-text-secondary'),
      this._readCSSVar('--u-widget-border'),
      this._readCSSVar('--u-widget-font-family'),
      this._readCSSVar('--u-widget-font-size-caption'),
      this._readCSSVar('--u-widget-font-size-label'),
      this._readCSSVar('--u-widget-tone-ok'),
      this._readCSSVar('--u-widget-tone-alarm'),
      ...Object.values(STEP_COLORS).map((token) => this._readCSSVar(token)),
    ].join('|');
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._unwatchTheme?.();
    this._unwatchTheme = null;
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    this._chart?.dispose();
    this._chart = null;
  }

  /** Resize the chart (call when container size changes). */
  resize() {
    this._chart?.resize();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'uw-chart': UwChart;
  }
}

/** The tokens a page colours a waterfall's bars with, by the series they are drawn in. */
const STEP_COLORS: Record<string, string> = {
  Positive: '--u-widget-chart-increase',
  Negative: '--u-widget-chart-decrease',
  Total: '--u-widget-chart-total',
};

/** How far ECharts sets a mark line's label from its end. */
const LINE_LABEL_DISTANCE = 5;
