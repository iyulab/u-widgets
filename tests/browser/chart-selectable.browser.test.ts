/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../../src/index.js';
import '../../src/charts.js';
import { axProp, axTree } from './ax.js';

/** `options.selectable`: a chart's categories are a list a reader chooses from, by pointer or keyboard. */

type Host = HTMLElement & { spec: Record<string, unknown>; updateComplete: Promise<unknown> };
type Select = { type: string; data: Record<string, unknown> };

const MONTHS = [{ month: 'Oct', sales: 1200 }, { month: 'Nov', sales: 15 }, { month: 'Dec', sales: 1310 }];
let widget: Host;
let got: Select[];

afterEach(() => { document.body.replaceChildren(); });

const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const root = () => widget.shadowRoot!.querySelector('uw-chart')!.shadowRoot!;
const options = () => [...root().querySelectorAll<HTMLElement>('[role=option]')];
const names = () => options().map((o) => o.getAttribute('aria-label'));
const chosen = () => options().findIndex((o) => o.getAttribute('aria-selected') === 'true');

async function mount(spec: Record<string, unknown>, width = 400): Promise<void> {
  widget = document.createElement('u-widget') as unknown as Host;
  widget.style.cssText = `display:block;width:${width}px;height:260px`;
  got = [];
  widget.addEventListener('u-widget-event', (e) => got.push((e as CustomEvent<Select>).detail));
  widget.spec = spec;
  const before = document.createElement('button');
  before.textContent = 'before';
  document.body.append(before, widget);
  for (let i = 0; i < 50 && !widget.shadowRoot?.querySelector('uw-chart')?.shadowRoot?.querySelector('canvas'); i++) await settle(40);
  await settle();
}
const bars = (more: Record<string, unknown> = {}) =>
  ({ widget: 'chart.bar', title: 'Sales', data: MONTHS, mapping: { x: 'month', y: 'sales' }, options: { selectable: true, animate: false, ...more } });

describe('chart options.selectable', () => {
  it('without it nothing is added', async () => {
    await mount(bars({ selectable: false }));
    expect(root().querySelector('[role=listbox]')).toBeNull();
  });

  it('one Tab stop; the arrows move, Enter chooses, the event names the category and its row', async () => {
    await mount(bars({ selected: 'Dec' }));
    expect(chosen()).toBe(2);
    document.querySelector('button')!.focus();
    await userEvent.tab();
    expect(root().activeElement).toBe(options()[2]);
    await userEvent.keyboard('{ArrowLeft}');
    await settle(30);
    expect(root().activeElement).toBe(options()[1]);
    expect(got).toEqual([]);
    await userEvent.keyboard('{Enter}');
    await settle(30);
    expect(chosen()).toBe(1);
    expect(got.map((d) => [d.type, d.data])).toEqual([['select', { name: 'Nov', value: 15, dataIndex: 1, _index: 1 }]]);
    await userEvent.keyboard('{Home}{ArrowLeft} ');
    await settle(30);
    expect(got[1].data.name).toBe('Oct');
  });

  it('is a named list box whose options say the category and its values', async () => {
    await mount({ ...bars({ selected: 'Oct', yFormat: 'number', unit: 'kg' }), data: MONTHS.map((m) => ({ ...m, cost: 7 })), mapping: { x: 'month', y: ['sales', 'cost'] } });
    const nodes = (await axTree()).filter((n) => !n.ignored);
    expect(nodes.find((n) => n.role?.value === 'listbox')?.name?.value).toBe('Sales');
    const list = nodes.filter((n) => n.role?.value === 'option');
    expect(list.map((n) => n.name?.value)).toEqual(['Oct, sales 1,200\u00a0kg, cost 7\u00a0kg', 'Nov, sales 15\u00a0kg, cost 7\u00a0kg', 'Dec, sales 1,310\u00a0kg, cost 7\u00a0kg']);
    expect(list.map((n) => axProp(n, 'selected'))).toEqual([true, false, false]);
  });

  it('a press anywhere in the band chooses — above a bar a few pixels tall too — once', async () => {
    await mount(bars());
    const { left, top, width } = options()[1].getBoundingClientRect();
    const box = root().querySelector('.chart-container')!.getBoundingClientRect();
    await userEvent.click(page.elementLocator(root().querySelector('canvas')!), { position: { x: left + width / 2 - box.left, y: top + 60 - box.top } });
    await settle(30);
    expect(got.map((d) => d.data.name)).toEqual(['Nov']);
    expect(chosen()).toBe(1);
  });

  it.each([
    ['on top', {}, false],
    ['at the foot', { echarts: { legend: { bottom: 0 } } }, true],
  ])('a legend %s is no part of a category: pressing it hides its series and chooses nothing', async (_, more, foot) => {
    const two = { data: MONTHS.map((m) => ({ ...m, cost: 700 })), mapping: { x: 'month', y: ['sales', 'cost'] } };
    await mount({ ...bars({ selected: 'Nov', ...more }), ...two });
    const box = root().querySelector('.chart-container')!.getBoundingClientRect();
    const band = options()[1].getBoundingClientRect();
    expect(foot ? box.bottom - band.bottom : band.top - box.top).toBeGreaterThanOrEqual(24);
    const canvas = page.elementLocator(root().querySelector('canvas')!);
    // The legend stands in the middle, over the second of three categories; its first entry left of the centre.
    await userEvent.click(canvas, { position: { x: box.width / 2 - 30, y: foot ? box.height - 12 : 12 } });
    await settle(60);
    expect(got).toEqual([]);
    const chart = (root().host as unknown as { _chart: { getOption(): { legend: { selected: Record<string, boolean> }[] } } })._chart;
    expect(chart.getOption().legend[0].selected.sales).toBe(false);
  });

  it('the only category of a horizontal chart leaves the legend out too', async () => {
    await mount({ ...bars({ horizontal: true }), data: [{ month: 'Oct', sales: 12, cost: 7 }], mapping: { x: 'month', y: ['sales', 'cost'] } });
    const box = root().querySelector('.chart-container')!.getBoundingClientRect();
    expect(options()[0].getBoundingClientRect().top - box.top).toBeGreaterThanOrEqual(24);
    await userEvent.click(page.elementLocator(root().querySelector('canvas')!), { position: { x: box.width / 2 - 30, y: 12 } });
    await settle(60);
    expect(got).toEqual([]);
  });

  it('the choices stand on their bars, side by side, and follow a new width', async () => {
    await mount(bars());
    const check = () => {
      const rects = options().map((o) => o.getBoundingClientRect());
      const box = root().querySelector('.chart-container')!.getBoundingClientRect();
      for (let i = 1; i < rects.length; i++) expect(rects[i].left).toBeCloseTo(rects[i - 1].right, 0);
      expect(rects[2].right).toBeGreaterThan(box.right - 30);
      expect(rects[2].right).toBeLessThanOrEqual(box.right + 1);
    };
    check();
    widget.style.width = '620px';
    await settle();
    check();
  });

  it('on a narrow chart the chosen category keeps its name, whichever it is', async () => {
    const months = Array.from({ length: 12 }, (_, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, sales: 100 + i }));
    await mount({ ...bars({ selected: '2026-10' }), data: months }, 330);
    type Drawn = { _chart: { getZr(): { flush(): void; storage: { getDisplayList(update?: boolean): { type: string; style: { text?: string } }[] } } } };
    const written = () => {
      const zr = (widget.shadowRoot!.querySelector('uw-chart') as unknown as Drawn)._chart.getZr();
      zr.flush();
      return zr.storage.getDisplayList(true).filter((s) => s.type === 'tspan' && /^2026-/.test(s.style.text ?? '')).map((s) => s.style.text);
    };
    expect(written()).toContain('2026-10');
    expect(written().length).toBeLessThan(12);
    for (const at of [10, 5, 0]) {
      options()[at].focus();
      await userEvent.keyboard('{Enter}');
      await settle(60);
      expect(chosen()).toBe(at);
      expect(written()).toContain(months[at].month);
    }
    widget.style.width = '1200px';
    await expect.poll(() => written().length).toBe(12);
  });

  it('a category without a value says so', async () => {
    await mount({ ...bars({ locale: 'ko' }), data: [{ month: '11월', sales: null, cost: null }, { month: '12월', sales: 3, cost: 0 }], mapping: { x: 'month', y: ['sales', 'cost'] } });
    const words = (await import('../../src/locales/ko.js')).ko.noValue;
    expect(names()).toEqual([`11월, sales ${words}, cost ${words}`, '12월, sales 3, cost 0']);
  });

  it('a horizontal chart is walked top to bottom', async () => {
    await mount(bars({ horizontal: true }));
    const tops = options().map((o) => o.getBoundingClientRect().top);
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    options()[0].focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await settle(30);
    expect(got[0].data.name).toBe('Nov');
  });

  it('keeps the choice over a new spec, unless the spec names one', async () => {
    await mount(bars());
    options()[1].focus();
    await userEvent.keyboard('{Enter}');
    widget.spec = { ...bars(), data: [{ month: 'Sep', sales: 9 }, ...MONTHS] };
    await settle();
    expect(names()[chosen()]).toContain('Nov');
    widget.spec = bars({ selected: 'Oct' });
    await settle();
    expect(names()[chosen()]).toContain('Oct');
  });

  it('the keyboard\'s place follows its category, not its row, when the choice moves the data', async () => {
    const window = (last: number) => ['Sep', 'Oct', 'Nov', 'Dec', 'Jan'].slice(last - 3, last).map((month, i) => ({ month, sales: i + 1 }));
    const spec = (last: number, selected: string) => ({ ...bars({ selected }), data: window(last) });
    await mount(spec(4, 'Dec'));
    options()[2].focus();
    await userEvent.keyboard('{ArrowLeft}');
    await settle(30);
    await userEvent.keyboard('{Enter}');
    widget.spec = spec(3, 'Nov');
    await settle();
    expect(names().map((n) => n!.slice(0, 3))).toEqual(['Sep', 'Oct', 'Nov']);
    expect(root().activeElement?.getAttribute('aria-label')).toContain('Nov');
    expect(root().activeElement?.getAttribute('tabindex')).toBe('0');
    // Its category gone, the place falls back to the choice.
    options()[0].focus();
    widget.spec = spec(5, 'Nov');
    await settle();
    expect(root().activeElement?.getAttribute('aria-label')).toContain('Nov');
  });

  it('new data does not take the focus from outside the chart', async () => {
    await mount(bars({ selected: 'Dec' }));
    document.querySelector('button')!.focus();
    widget.spec = { ...bars({ selected: 'Dec' }), data: [{ month: 'Sep', sales: 9 }, ...MONTHS] };
    await settle();
    expect(document.activeElement).toBe(document.querySelector('button'));
  });

  it('a waterfall\'s choices say the signed change', async () => {
    await mount({ ...bars({ connectors: true, showLabel: true }), widget: 'chart.waterfall', data: [{ s: 'Sales', v: 500, t: true, k: 'info' }, { s: 'Cost', v: -620 }, { s: 'Aid', v: 40 }], mapping: { x: 's', y: 'v', total: 't', tone: 'k' } });
    expect(names()).toEqual(['Sales, 500', 'Cost, -620', 'Aid, +40']);
  });

  it('stays inside a chart element given a small height', async () => {
    await mount(bars());
    const chart = widget.shadowRoot!.querySelector('uw-chart') as HTMLElement;
    chart.style.height = '160px';
    await settle();
    expect(root().querySelector('.chart-container')!.getBoundingClientRect().height).toBe(160);
    expect(options()[0].getBoundingClientRect().height).toBe(160);
  });
});
