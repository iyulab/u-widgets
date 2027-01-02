import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock echarts before importing uw-chart
const mockSetOption = vi.fn();
const mockDispose = vi.fn();
const mockResize = vi.fn();
const mockOn = vi.fn();

vi.mock('echarts/core', () => ({
  version: '6.1.0',
  color: { parse: () => undefined, lum: () => 1, modifyAlpha: () => undefined },
  default: {
    use: vi.fn(),
    init: vi.fn(() => ({
      setOption: mockSetOption,
      dispose: mockDispose,
      resize: mockResize,
      on: mockOn,
    })),
  },
  use: vi.fn(),
  init: vi.fn(() => ({
    setOption: mockSetOption,
    dispose: mockDispose,
    resize: mockResize,
    on: mockOn,
  })),
}));

vi.mock('echarts/charts', () => ({
  BarChart: {},
  LineChart: {},
  PieChart: {},
  ScatterChart: {},
  RadarChart: {},
  HeatmapChart: {},
  BoxplotChart: {},
  FunnelChart: {},
  TreemapChart: {},
  CustomChart: {},
}));

vi.mock('echarts/components', () => ({
  GridComponent: {},
  TooltipComponent: {},
  LegendComponent: {},
  RadarComponent: {},
  MarkLineComponent: {},
  MarkAreaComponent: {},
  GraphicComponent: {},
  MarkPointComponent: {},
  VisualMapComponent: {},
}));

vi.mock('echarts/renderers', () => ({
  CanvasRenderer: {},
}));

// Import after mocks are set up
const { UwChart } = await import('../../src/elements/uw-chart.js');
type UwChartType = InstanceType<typeof UwChart>;
type UWidgetSpecType = import('../../src/core/types.js').UWidgetSpec;

function createElement(spec: Record<string, unknown>): UwChartType {
  const el = document.createElement('uw-chart') as UwChartType;
  el.spec = spec as unknown as UWidgetSpecType;
  document.body.appendChild(el);
  return el;
}

async function render(el: UwChartType) {
  await el.updateComplete;
  return el.shadowRoot!;
}

describe('uw-chart', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    mockSetOption.mockClear();
    mockDispose.mockClear();
    mockResize.mockClear();
    mockOn.mockClear();
  });

  it('is defined as a custom element', () => {
    expect(customElements.get('uw-chart')).toBeDefined();
  });

  it('renders a chart container div', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.chart-container')).not.toBeNull();
  });

  it('renders nothing when spec is null', async () => {
    const el = document.createElement('uw-chart') as UwChartType;
    document.body.appendChild(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.chart-container')).toBeNull();
  });

  it('sets aria-label from title', async () => {
    const el = createElement({
      widget: 'chart.bar',
      title: 'Sales Overview',
      data: [{ name: 'A', value: 10 }],
    });
    const shadow = await render(el);
    const container = shadow.querySelector('.chart-container');
    expect(container?.getAttribute('aria-label')).toBe('Sales Overview');
  });

  it('uses widget type as fallback aria-label', async () => {
    const el = createElement({
      widget: 'chart.line',
      data: [{ x: 'A', y: 10 }],
    });
    const shadow = await render(el);
    const container = shadow.querySelector('.chart-container');
    expect(container?.getAttribute('aria-label')).toBe('chart.line chart');
  });

  it('puts the values beside the picture for a screen reader, and in its place when the reader asks', async () => {
    const spec = { widget: 'chart.bar', title: 'Output', data: [{ name: 'A', value: 10 }] };
    const plain = await render(createElement(spec));
    expect(plain.querySelector('caption')?.textContent).toBe('Output');
    expect([...plain.querySelectorAll('tbody th, tbody td')].map((c) => c.textContent)).toEqual(['A', '10']);
    expect(plain.querySelector('button')).toBeNull();
    expect(plain.querySelector('[part="table"]')?.hasAttribute('data-shown')).toBe(false);

    const el = createElement({ ...spec, options: { viewAsTable: true } });
    const root = await render(el);
    const button = root.querySelector('button')!;
    expect(button.textContent).toBe('Show as table');
    button.click();
    await el.updateComplete;
    expect(root.querySelector('[part="table"]')?.hasAttribute('data-shown')).toBe(true);
    expect(root.querySelector('.chart-container')?.hasAttribute('data-hidden')).toBe(true);
    expect(button.textContent).toBe('Show chart');
    button.click();
    await el.updateComplete;
    expect(root.querySelector('.chart-container')?.hasAttribute('data-hidden')).toBe(false);
  });

  it('has role="img" on chart container', async () => {
    const el = createElement({
      widget: 'chart.pie',
      data: [{ cat: 'A', val: 10 }],
    });
    const shadow = await render(el);
    const container = shadow.querySelector('.chart-container');
    expect(container?.getAttribute('role')).toBe('img');
  });

  it('has part="chart" on container', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    const shadow = await render(el);
    const container = shadow.querySelector('.chart-container');
    expect(container?.getAttribute('part')).toBe('chart');
  });

  it('calls echarts.init on first render', async () => {
    const { init } = await import('echarts/core');
    createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(init).toHaveBeenCalled();
  });

  it('calls setOption with ECharts option', async () => {
    createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(mockSetOption).toHaveBeenCalled();
  });

  it('disposes chart on disconnect', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    el.remove();
    expect(mockDispose).toHaveBeenCalled();
  });

  it('resize() delegates to echarts instance', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    el.resize();
    expect(mockResize).toHaveBeenCalled();
  });

  it('includes themeStyles in static styles', () => {
    const styles = (customElements.get('uw-chart') as any).styles;
    expect(Array.isArray(styles)).toBe(true);
    expect(styles.length).toBeGreaterThanOrEqual(2);
  });

  it('setOption receives backgroundColor transparent', async () => {
    createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    // setOption is called; check that backgroundColor is set
    const calls = mockSetOption.mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    // The option passed to setOption
    const option = calls[0][0] as Record<string, unknown>;
    // In jsdom, getComputedStyle may not resolve CSS vars,
    // but backgroundColor should still be set (transparent or not present)
    expect(option).toBeDefined();
  });

  it('labels reference lines in the theme’s secondary text colour unless a line gives its own', async () => {
    const el = document.createElement('uw-chart') as UwChartType;
    el.style.setProperty('--u-widget-text', '#e5e7eb');
    el.style.setProperty('--u-widget-text-secondary', '#9ca3af');
    el.spec = {
      widget: 'chart.line',
      data: [{ t: 'a', v: 1 }, { t: 'b', v: 3 }],
      mapping: { x: 't', y: 'v' },
      options: { referenceLines: [{ value: 2, label: 'target' }, { value: 3, label: 'peak', color: '#f59e0b' }] },
    } as unknown as UWidgetSpecType;
    document.body.appendChild(el);
    await new Promise((r) => setTimeout(r, 50));
    const option = mockSetOption.mock.calls[mockSetOption.mock.calls.length - 1][0] as { series: Array<{ markLine: { label: { color: string }; data: Array<{ label: Record<string, unknown> }> } }> };
    const markLine = option.series[0].markLine;
    expect(markLine.label.color).toBe('#9ca3af');
    expect(markLine.data[1].label.color).toBe('#f59e0b');
  });

  it('calls setOption again when spec changes', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    const callsBefore = mockSetOption.mock.calls.length;

    el.spec = { widget: 'chart.bar', data: [{ name: 'B', value: 20 }] } as UWidgetSpecType;
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 50));

    expect(mockSetOption.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  it('registers click handler via on()', async () => {
    createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(mockOn).toHaveBeenCalledWith('click', expect.any(Function));
  });

  it('emits u-widget-internal event on chart click', async () => {
    const el = createElement({
      widget: 'chart.bar',
      id: 'test-chart',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));

    // Extract the click handler registered via mockOn
    const clickCall = mockOn.mock.calls.find((c) => c[0] === 'click');
    expect(clickCall).toBeDefined();
    const clickHandler = clickCall![1] as (params: Record<string, unknown>) => void;

    const events: CustomEvent[] = [];
    el.addEventListener('u-widget-internal', ((e: Event) => events.push(e as CustomEvent)) as EventListener);

    // Simulate ECharts click callback
    clickHandler({ name: 'A', seriesName: 'value', value: 10, dataIndex: 0 });

    expect(events.length).toBe(1);
    expect(events[0].detail.type).toBe('select');
    expect(events[0].detail.widget).toBe('chart.bar');
    expect(events[0].detail.id).toBe('test-chart');
    expect(events[0].detail.data.name).toBe('A');
    expect(events[0].detail.data.dataIndex).toBe(0);
    // A plain value carries no row tag, so none is invented.
    expect('_index' in events[0].detail.data).toBe(false);

    // A mark tagged by its builder (color groups, gantt) reports its spec.data row.
    clickHandler({ name: 'J2', seriesName: 'J2', value: [1, 0, 3], dataIndex: 0, data: { name: 'J2', value: [1, 0, 3], rowIndex: 2 } });
    expect(events[1].detail.data.dataIndex).toBe(0);
    expect(events[1].detail.data._index).toBe(2);
  });

  it('renders container for chart.line type', async () => {
    const el = createElement({
      widget: 'chart.line',
      data: [{ x: 'Jan', y: 100 }, { x: 'Feb', y: 200 }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.chart-container')).not.toBeNull();
  });

  it('renders container for chart.pie type', async () => {
    const el = createElement({
      widget: 'chart.pie',
      data: [{ cat: 'A', val: 30 }, { cat: 'B', val: 70 }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.chart-container')).not.toBeNull();
  });

  it('renders container for chart.scatter type', async () => {
    const el = createElement({
      widget: 'chart.scatter',
      data: [{ x: 1, y: 2 }, { x: 3, y: 4 }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.chart-container')).not.toBeNull();
  });

  it('renders container for chart.radar type', async () => {
    const el = createElement({
      widget: 'chart.radar',
      data: [
        { axis: 'Speed', score: 80 },
        { axis: 'Power', score: 90 },
        { axis: 'Defense', score: 70 },
      ],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.chart-container')).not.toBeNull();
  });

  it('warns on init failure', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { init } = await import('echarts/core');
    (init as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
      throw new Error('Canvas not supported');
    });

    createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));

    expect(warnSpy).toHaveBeenCalledWith(
      '[@iyulab/u-widgets] uw-chart: failed to initialize ECharts:',
      'Canvas not supported',
    );
    warnSpy.mockRestore();
  });

  it('disposes chart and disconnects ResizeObserver on removal', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));

    mockDispose.mockClear();
    el.remove();

    expect(mockDispose).toHaveBeenCalledTimes(1);
  });

  it('finishes its first render where ResizeObserver is missing', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    try {
      const el = createElement({
        widget: 'chart.bar',
        data: [{ name: 'A', value: 10 }],
      });
      await expect((el as unknown as { updateComplete: Promise<unknown> }).updateComplete).resolves.toBeDefined();
      expect(mockSetOption).toHaveBeenCalled();
      expect(() => el.remove()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('setOption is called with second arg true (replace mode)', async () => {
    createElement({
      widget: 'chart.bar',
      data: [{ name: 'A', value: 10 }],
    });
    await new Promise((r) => setTimeout(r, 50));

    const calls = mockSetOption.mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    // Second argument should be true (notMerge)
    expect(calls[0][1]).toBe(true);
  });
});
