import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { UWidgetSpec, UWidgetEvent } from '../core/types.js';
import { toEChartsOption, chartLayoutKey, fadeAreas, type ChartSize } from '../renderers/echarts-adapter.js';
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
  /** The theme tokens the current option was built with (see _themeKey) — a page theme change that moves them redraws. */
  private _themeKey = '';
  private _unwatchTheme: (() => void) | null = null;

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
    return html`<div class="chart-container" part="chart" role="img" aria-label=${label}></div>`;
  }

  protected firstUpdated() {
    this._container = this.shadowRoot?.querySelector('.chart-container') as HTMLDivElement | null;
    this._initChart();
    // No observer (a test DOM such as jsdom): there is no layout to follow either.
    if (this._container && typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(() => {
        this._chart?.resize();
        if (chartLayoutKey(this._canvasSize()) !== this._layoutKey) this._updateChart();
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
        this._onChartClick(params);
      });
      this._updateChart();
    } catch (e) {
      console.warn('[@iyulab/u-widgets] uw-chart: failed to initialize ECharts:', (e as Error).message);
    }
  }

  private _onChartClick(params: Record<string, unknown>) {
    if (!this.spec) return;
    const detail: UWidgetEvent = {
      type: 'select',
      widget: this.spec.widget,
      id: this.spec.id,
      data: {
        name: params.name as string,
        seriesName: params.seriesName as string,
        value: params.value,
        dataIndex: params.dataIndex as number,
      },
    };
    // Charts that split rows across series (color groups) or skip rows tag each mark with its
    // spec.data row, since dataIndex is then local to the series. Reported as _index — the same key
    // table and list use for the selected row's index in spec.data.
    const item = params.data;
    if (item && typeof item === 'object' && !Array.isArray(item)
      && typeof (item as Record<string, unknown>).rowIndex === 'number') {
      detail.data!._index = (item as Record<string, unknown>).rowIndex;
    }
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
    this._layoutKey = chartLayoutKey(size);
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
    fadeAreas(option, (color, alpha) => echarts.color.modifyAlpha(color, alpha) as string | undefined);

    this._chart.setOption(option, true);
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
