import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UWidgetSpec, UWidgetEvent } from '../core/types.js';
import { toEChartsOption, chartLayoutKey, fadeAreas, stackTotals, type ChartSize } from '../renderers/echarts-adapter.js';
import { highestRowUnder, placeLineLabels, type LineLabel, type LineLabelPlace } from '../renderers/line-label-layout.js';
import { placeEndLabels, type EndLabel, type EndLabelPlace } from '../renderers/end-label-layout.js';
import { chartTable, type ChartTable } from '../renderers/chart-table.js';
import { formatTemplate, localeStringsOf } from '../core/locale.js';
import { isTone } from '../core/tone.js';
import { themeStyles } from '../styles/tokens.js';
import { onPageThemeChange } from '../theme-watch.js';
import { drawForPrint } from '../print.js';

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
import { LabelLayout } from 'echarts/features';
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
  LabelLayout,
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
        position: relative;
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

      /* The chart's values as a table: always there for a screen reader — the canvas says nothing to it — and on the page in the
         chart's place when the reader asks for it. */
      .values:not([data-shown]) {
        position: absolute;
        inset-block-start: 0;
        inset-inline-start: 0;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .toggle {
        flex: none;
        align-self: flex-end;
        padding: 2px 6px;
        border: 0;
        border-radius: 4px;
        background: none;
        color: var(--u-widget-text-secondary, #5b6777);
        font: inherit;
        font-family: var(--u-widget-font-family);
        font-size: var(--u-widget-font-size-caption, 0.75rem);
        line-height: 18px;
        text-decoration: underline;
        text-underline-offset: 2px;
        cursor: pointer;
      }
      .toggle:hover { color: var(--u-widget-text, #1a1a2e); }
      .toggle:focus-visible { outline: 2px solid var(--u-widget-primary, #4f46e5); }
      .chart-container[data-hidden] { visibility: hidden; }
      .values[data-shown] {
        position: absolute;
        inset: 24px 0 0;
        overflow: auto;
        color: var(--u-widget-text, #1a1a2e);
        font-family: var(--u-widget-font-family);
        font-size: var(--u-widget-font-size-label, 0.8125rem);
      }
      .values[data-shown]:focus-visible { outline: 2px solid var(--u-widget-primary, #4f46e5); outline-offset: -2px; }
      .values[data-shown] caption { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .values table { width: 100%; border-collapse: collapse; color: inherit; font-size: inherit; }
      .values :is(th, td) { padding: 5px 8px; border-bottom: 1px solid var(--u-widget-border, #e2e8f0); text-align: start; font-weight: inherit; }
      .values thead th { position: sticky; top: 0; background: var(--u-widget-bg, #fff); color: var(--u-widget-text-secondary, #5b6777); font-weight: 600; }
      .values :is(th, td):not(:first-child) { text-align: end; font-variant-numeric: tabular-nums; }

      /* On paper the canvas is a picture of the size it was last drawn at: fitted into its place whole, in its proportions. */
      @media print {
        /* A canvas is not cut by the page's end on its own account: the box it stands in is, and the picture with it. */
        :host { break-inside: avoid; }

        .chart-container > :first-child,
        .chart-container canvas {
          width: 100% !important;
          height: 100% !important;
        }

        .chart-container canvas {
          object-fit: contain;
        }
      }
    `,
  ];

  @property({ type: Object })
  spec: UWidgetSpec | null = null;

  /** The reader turned the chart into its table (`options.viewAsTable`). */
  @state() private _asTable = false;

  private _chart: echarts.ECharts | null = null;
  private _container: HTMLDivElement | null = null;
  private _resizeObserver: ResizeObserver | null = null;
  /** The layout the current option was built for (see chartLayoutKey) — a resize that changes it rebuilds. */
  private _layoutKey = '';
  /** The labels over the vertical reference lines, and how they were last laid out — a resize that parts or joins them redraws. */
  private _lineLabels: { item: Record<string, unknown>; text: string; font: string }[] = [];
  private _lineLabelKey = '';
  /** The names standing above the plot at a y axis's end, where a reference line's label may meet them. */
  private _axisNames: AxisName[] = [];
  /** The figures at the lines' newest points, and how they were last laid out — as with the labels above. */
  private _endLabels: { seriesIndex: number; coord: number[]; label: Record<string, unknown>; text: string; font: string; size: number }[] = [];
  private _endLabelKey = '';
  /** The theme tokens the current option was built with (see _themeKey) — a page theme change that moves them redraws. */
  private _themeKey = '';
  /** The option last drawn. */
  private _option: Record<string, unknown> | undefined;
  private _unwatchTheme: (() => void) | null = null;
  private _unwatchPrint: (() => void) | null = null;
  /** The size drawn for paper, while the page is being printed. */
  private _printSize: ChartSize | undefined;

  connectedCallback() {
    super.connectedCallback();
    // The canvas holds the colours it read when it drew; a page that switches its theme without touching this
    // widget (a `theme` attribute on <html>, a `dark` class, the system scheme) leaves it painted in the old one.
    this._unwatchTheme = onPageThemeChange(() => {
      if (this._chart && this._themeKey !== this._readThemeKey()) this._updateChart();
    });
    this._unwatchPrint = drawForPrint(this);
  }

  /** @internal */
  beginPrint() {
    const screen = this._canvasSize();
    if (!this._chart || !screen?.width) return;
    // The width on paper is not known here. The share of the page the chart has now, of a portrait A4 or Letter page, is close
    // enough for the text to keep its size; the print style fits what is left.
    const width = parseFloat(this._readCSSVar('--u-widget-chart-print-width'))
      || screen.width * Math.min(1, PAPER_WIDTH / document.documentElement.clientWidth);
    this._printSize = { width: Math.round(width), height: screen.height };
    this._drawAt(this._printSize);
  }

  /** @internal */
  endPrint() {
    if (!this._printSize) return;
    this._printSize = undefined;
    this._drawAt({ width: 'auto', height: 'auto' });
  }

  private _drawAt(size: { width: number | 'auto'; height: number | 'auto' }) {
    this._chart?.resize({ ...size, animation: { duration: 0 } });
    this._updateChart(false);
    // ECharts paints on the next frame; the page is printed before it.
    this._chart?.getZr().flush();
  }

  render() {
    if (!this.spec) return nothing;
    const label = this.spec.title ?? `${this.spec.widget} chart`;
    const strings = localeStringsOf(this.spec);
    const table = chartTable(this.spec, strings);
    const offered = table !== null && (this.spec.options as Record<string, unknown> | undefined)?.viewAsTable === true;
    const asTable = offered && this._asTable;
    return html`${offered ? html`<button class="toggle" part="table-toggle" type="button" @click=${() => { this._asTable = !asTable; }}>${asTable ? strings.showChart : strings.showTable}</button>` : nothing}<div
      class="chart-container" part="chart" role="img" aria-label=${label} aria-description=${this.spec.description || nothing} ?data-hidden=${asTable}></div>
      ${table ? this._renderTable(table, label, asTable) : nothing}`;
  }

  private _renderTable({ columns, rows, more }: ChartTable, label: string, shown: boolean) {
    return html`<div class="values" part="table" ?data-shown=${shown} tabindex=${shown ? 0 : nothing} role=${shown ? 'group' : nothing} aria-label=${shown ? label : nothing}>
      <table>
        <caption>${label}</caption>
        <thead><tr>${columns.map((c) => html`<th scope="col">${c}</th>`)}</tr></thead>
        <tbody>
          ${rows.map((row) => html`<tr>${row.map((cell, i) => (i === 0 ? html`<th scope="row">${cell}</th>` : html`<td>${cell}</td>`))}</tr>`)}
          ${more > 0 ? html`<tr><td colspan=${columns.length}>${formatTemplate(localeStringsOf(this.spec).moreItems, { count: more })}</td></tr>` : nothing}
        </tbody>
      </table>
    </div>`;
  }

  /** The spec with the tones its `colors` names read from the theme — a canvas takes a colour, not a token. */
  private _withToneColours(spec: UWidgetSpec): UWidgetSpec {
    const colors = (spec.options as Record<string, unknown> | undefined)?.colors;
    if (!colors || typeof colors !== 'object' || Array.isArray(colors)) return spec;
    const read = Object.entries(colors).map(([name, colour]) => [name, isTone(colour) ? this._readCSSVar(`--u-widget-tone-${colour}`) : colour]);
    return { ...spec, options: { ...spec.options, colors: Object.fromEntries(read) } };
  }

  protected firstUpdated() {
    this._container = this.shadowRoot?.querySelector('.chart-container') as HTMLDivElement | null;
    this._initChart();
    // No observer (a test DOM such as jsdom): there is no layout to follow either.
    if (this._container && typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(() => {
        this._chart?.resize();
        if (chartLayoutKey(this._canvasSize()) !== this._layoutKey || this._layLineLabels().key !== this._lineLabelKey
          || JSON.stringify(this._layEndLabels()) !== this._endLabelKey) this._updateChart();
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
      this._chart.on('legendselectchanged', (params) => {
        const { selected } = params as { selected?: Record<string, boolean> };
        const totals = this._option && stackTotals(this._option, (name) => selected?.[name] !== false);
        if (totals) this._chart?.setOption({ series: totals });
      });
      this._updateChart();
    } catch (e) {
      console.warn('[@iyulab/u-widgets] uw-chart: failed to initialize ECharts:', (e as Error).message);
    }
  }

  /**
   * The area between the axes, where the values are drawn, in CSS px from the chart's top left corner; `null` before the
   * first drawing and for a chart without axes (a pie, a radar). What is drawn is a canvas, so a page that asks whether a
   * chart has room to be read has no other way to see how much of the box its words left.
   */
  get plotArea(): { x: number; y: number; width: number; height: number } | null {
    const chart = this._chart;
    if (!chart) return null;
    const [w, h] = [chart.getWidth(), chart.getHeight()];
    if (!chart.getOption()?.grid) return null;
    const holds = (x: number, y: number) => chart.containPixel({ gridIndex: 0 }, [x, y]);
    for (let y = 0; y <= h; y++) {
      for (let x = 0; x <= w; x += 4) {
        if (!holds(x, y)) continue;
        let [left, right, bottom] = [x, x, y];
        while (left > 0 && holds(left - 1, y)) left--;
        while (right < w && holds(right + 1, y)) right++;
        while (bottom < h && holds(x, bottom + 1)) bottom++;
        return { x: left, y, width: right - left, height: bottom - y };
      }
    }
    return null;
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

  private _updateChart(animate = !this._printSize) {
    if (!this._chart || !this.spec) return;

    const size = this._canvasSize();
    this._layoutKey = chartLayoutKey(size);
    this._themeKey = this._readThemeKey();
    const option = toEChartsOption(this._withToneColours(this.spec), size, (text) => this._textWidth(text));
    if (!animate) option.animation = false;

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
    this._option = option;
    fadeAreas(option, (color, alpha) => echarts.color.modifyAlpha(color, alpha) as string | undefined);

    this._chart.setOption(option, true);

    // Where two labels meet depends on the drawn plot, so they are laid out once it stands.
    this._lineLabels = this._readLineLabels(option);
    this._axisNames = this._readAxisNames(option);
    const { places, nameRow, key } = this._layLineLabels();
    this._lineLabelKey = key;
    if (nameRow >= 0 || places.some((p) => p.align !== 'center' || p.row > 0)) {
      this._applyLineLabels(option, places, nameRow);
      this._chart.setOption(option, true);
    }

    this._endLabels = this._readEndLabels(option);
    const ends = this._layEndLabels();
    this._endLabelKey = JSON.stringify(ends);
    if (ends.length > 0) {
      this._endLabels.forEach(({ label }, i) => Object.assign(label, ends[i]));
      this._chart.setOption(option, true);
    }
  }

  /** The figures `lastValue` writes at the lines' newest points (`markLastValues`). */
  private _readEndLabels(option: Record<string, unknown>): typeof this._endLabels {
    const base = option.textStyle as { fontSize?: number; fontFamily?: string } | undefined;
    if ((this.spec?.options as Record<string, unknown> | undefined)?.lastValue !== true || !Array.isArray(option.series)) return [];
    return (option.series as Record<string, unknown>[]).flatMap((s, seriesIndex) => {
      const mark = s.markPoint as { data?: { coord?: unknown; value?: unknown }[]; label?: Record<string, unknown> } | undefined;
      const [point, label] = [mark?.data?.[0], mark?.label];
      // A place the spec chose for it stays.
      if (!Array.isArray(point?.coord) || !label || label.position !== 'top' || label.show === false || typeof label.formatter !== 'function') return [];
      const size = Number(label.fontSize ?? base?.fontSize ?? 12);
      return [{
        seriesIndex, label, coord: point.coord as number[], size,
        text: String(label.formatter({ value: point.value })),
        font: `${label.fontWeight ?? 'normal'} ${size}px ${label.fontFamily ?? base?.fontFamily ?? 'sans-serif'}`,
      }];
    });
  }

  private _layEndLabels(): EndLabelPlace[] {
    if (!this._chart || this._endLabels.length < 2) return [];
    const pen = document.createElement('canvas').getContext('2d');
    const plot = this.plotArea;
    if (!pen || !plot) return [];
    const labels: EndLabel[] = this._endLabels.map(({ seriesIndex, coord, text, font }) => {
      pen.font = font;
      const [x, y] = this._chart!.convertToPixel({ seriesIndex }, coord) as unknown as number[];
      return { x, y, width: pen.measureText(text).width };
    });
    if (labels.some((l) => !Number.isFinite(l.x) || !Number.isFinite(l.y))) return [];
    return placeEndLabels(labels, Math.max(...this._endLabels.map((l) => l.size)) + 2, plot.y + plot.height);
  }

  /** The width of the chart's own text (see _applyThemeStyle), as it will be drawn. */
  private _textWidth(text: string): number | undefined {
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) return undefined;
    pen.font = `${this._readFontPx('--u-widget-font-size-caption') || 12}px ${this._readCSSVar('--u-widget-font-family') || 'sans-serif'}`;
    return pen.measureText(text).width;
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

  /** The y axis names drawn over the plot. A spec that sets the gap or turns the name has placed it itself. */
  private _readAxisNames(option: Record<string, unknown>): AxisName[] {
    const base = option.textStyle as { fontSize?: number; fontFamily?: string } | undefined;
    return [option.yAxis].flat().flatMap((entry, index) => {
      const axis = entry as Record<string, unknown> | undefined;
      if (!axis?.name || axis.show === false || axis.inverse || axis.nameGap !== undefined || axis.nameRotate !== undefined) return [];
      if (axis.nameLocation !== undefined && axis.nameLocation !== 'end') return [];
      const style = axis.nameTextStyle as { fontSize?: number; fontFamily?: string } | undefined;
      const font = `${style?.fontSize ?? base?.fontSize ?? 12}px ${style?.fontFamily ?? base?.fontFamily ?? 'sans-serif'}`;
      return [{
        index, text: String(axis.name), font,
        right: axis.position === undefined ? index % 2 === 1 : axis.position === 'right',
        onZero: index === 0 && (axis.axisLine as { onZero?: boolean } | undefined)?.onZero !== false,
      }];
    });
  }

  /** Where a measured x axis has its zero — the y axis stands there, with its name over it, not at the plot's edge. */
  private _xZero(): number {
    const [axis] = [this._chart!.getOption().xAxis].flat() as { type?: string }[];
    return axis?.type === 'value' ? Number(this._chart!.convertToPixel({ xAxisIndex: 0 }, 0)) : NaN;
  }

  /**
   * Where each label goes, and the highest row of labels that meets an axis name (-1: none does). `key` changes when a
   * redraw would come out differently.
   */
  private _layLineLabels(): { places: LineLabelPlace[]; nameRow: number; key: string } {
    const none = { places: [], nameRow: -1, key: '' };
    if (!this._chart || this._lineLabels.length === 0) return none;
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) return none;
    const measure = (text: string, font: string) => {
      pen.font = font;
      return pen.measureText(text).width;
    };
    const labels: LineLabel[] = this._lineLabels.map(({ item, text, font }) => (
      { x: Number(this._chart!.convertToPixel({ xAxisIndex: 0 }, item.xAxis as number | string)), width: measure(text, font) }
    ));
    if (labels.some((l) => !Number.isFinite(l.x))) return none;
    const places = placeLineLabels(labels, this._chart.getWidth());
    const plot = this._axisNames.length > 0 ? this.plotArea : null;
    const names = plot ? this._axisNames.map(({ text, font, right, onZero }) => {
      const zero = onZero ? this._xZero() : NaN;
      const x = zero > plot.x && zero < plot.x + plot.width ? zero : plot.x + (right ? plot.width : 0);
      return { x, width: measure(text, font) };
    }) : [];
    const nameRow = highestRowUnder(names, labels, places);
    return { places, nameRow, key: JSON.stringify([places, nameRow]) };
  }

  private _applyLineLabels(option: Record<string, unknown>, places: LineLabelPlace[], nameRow: number) {
    const rowHeight = (font: string) => Math.ceil(parseFloat(font) * 1.3);
    this._lineLabels.forEach(({ item, font }, i) => {
      const { align, row } = places[i];
      item.label = {
        ...(item.label as object),
        ...(align !== 'center' && { align, padding: align === 'right' ? [0, 3, 0, 0] : [0, 0, 0, 3] }),
        ...(row > 0 && { distance: LINE_LABEL_DISTANCE + row * rowHeight(font) }),
      };
    });
    const height = Math.max(...this._lineLabels.map((l) => rowHeight(l.font)));
    if (nameRow >= 0) {
      const lifted = new Set(this._axisNames.map((n) => n.index));
      const lift = (axis: unknown, index: number) => (lifted.has(index) ? { ...(axis as object), nameGap: LINE_LABEL_DISTANCE + (nameRow + 1) * height } : axis);
      option.yAxis = Array.isArray(option.yAxis) ? option.yAxis.map(lift) : lift(option.yAxis, 0);
    }
    // The plot keeps clear of an axis name by itself, so the rows under a lifted one have their room already.
    const rows = Math.max(...places.map((p) => p.row)) - Math.max(nameRow, 0);
    const grid = option.grid as { top?: unknown } | undefined;
    if (rows > 0 && typeof grid?.top === 'number') option.grid = { ...grid, top: grid.top + rows * height };
  }

  private _canvasSize(): ChartSize | undefined {
    if (!this._container) return undefined;
    if (this._printSize) return this._printSize;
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
    this._unwatchPrint?.();
    this._unwatchPrint = null;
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

/** A y axis's name over the plot: its place in the option, its words, and the side of the plot it is centred on. */
interface AxisName {
  index: number;
  text: string;
  font: string;
  right: boolean;
  /** Whether it follows the x axis's zero into the plot. */
  onZero: boolean;
}

/** The places of a label beside its mark. */
const LABEL_SIDES = new Set<unknown>(['top', 'right', 'bottom', 'left']);

/** A portrait A4 or Letter page inside its margins, in CSS pixels. */
const PAPER_WIDTH = 718;

/** How far ECharts sets a mark line's label from its end. */
const LINE_LABEL_DISTANCE = 5;
