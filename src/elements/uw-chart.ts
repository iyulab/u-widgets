import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UWidgetSpec, UWidgetEvent } from '../core/types.js';
import { toEChartsOption, chartLayoutKey, fitToVersion, type ChartSize } from '../renderers/echarts-adapter.js';
import { applyChartTheme, STEP_COLORS, themeColors, type ChartTheme } from '../renderers/chart-theme.js';
import { applyLineLabels, layLineLabels, readLineLabels, type DrawnLineLabel, type LineLabelPlace } from '../renderers/line-label-layout.js';
import { categoryBands, chartCategories, type ChartCategories } from '../renderers/chart-categories.js';
import { themeStyles } from '../styles/tokens.js';
import { onPageThemeChange } from '../theme-watch.js';

// Tree-shakeable ECharts imports
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { CHART_MODULES } from '../renderers/chart-modules.js';

// The CDN script maps these imports onto the page's `echarts` global, a full build that has every chart and
// component registered already and exports none of them by name — `use` is then given nothing to install.
echartsUse([...CHART_MODULES, CanvasRenderer]);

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
  private _lineLabels: DrawnLineLabel[] = [];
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

  private _bands(categories: ChartCategories): [number, number][] {
    return categoryBands(this._chart!, categories, categories.axis === 'x' ? this._container!.clientWidth : this._container!.clientHeight);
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
    applyChartTheme(this.spec, option, this._theme, echarts.color);
    fitToVersion(option, echarts.version);

    this._chart.setOption(option, true);

    // Where two labels meet depends on the drawn plot, so they are laid out once it stands.
    this._lineLabels = readLineLabels(option);
    const places = this._layLineLabels();
    this._lineLabelKey = JSON.stringify(places);
    if (applyLineLabels(option, this._lineLabels, places)) this._chart.setOption(option, true);
    // After this update: the choices are drawn by the next one.
    queueMicrotask(() => { if (this._chart) this._placeCategories(option); });
  }

  private _layLineLabels(): LineLabelPlace[] {
    return this._chart ? layLineLabels(this._chart, this._lineLabels, (text, font) => echarts.format.getTextRect(text, font)) : [];
  }

  /** What of the canvas's size the option was built for — a waterfall wraps its names to its width. */
  private _layoutOf(size: ChartSize | undefined): string {
    return chartLayoutKey(size) + (this.spec?.widget === 'chart.waterfall' ? `:${size?.width}` : '');
  }

  private _canvasSize(): ChartSize | undefined {
    if (!this._container) return undefined;
    return { width: this._container.clientWidth, height: this._container.clientHeight };
  }

  private readonly _theme: ChartTheme = {
    token: (name) => this._readCSSVar(name),
    fontPx: (name) => this._readFontPx(name),
    color: (name) => this._readColor(name),
  };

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
      ...themeColors(this._theme),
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
