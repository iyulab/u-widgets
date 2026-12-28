/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/index.js';
import '../../src/charts.js';

type Widget = HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
type Chart = HTMLElement & { updateComplete: Promise<unknown>; _chart?: { getZr(): { storage: { getDisplayList(update: boolean): { style: { fill?: unknown } }[] } } } };

afterEach(() => { document.body.replaceChildren(); });

const DATA = Array.from({ length: 40 }, (_, i) => ({ state: i === 0 ? 'done' : `s${i}`, n: i + 1 }));

async function mount(options: Record<string, unknown>, data: unknown = DATA, style = ''): Promise<{ widget: Widget; chart: Chart; root: ShadowRoot }> {
  const widget = document.createElement('u-widget') as Widget;
  widget.style.cssText = `width:380px;${style}`;
  widget.spec = { widget: 'chart.bar', title: 'Jobs', data, options: { animate: false, ...options } };
  document.body.appendChild(widget);
  await widget.updateComplete;
  const chart = widget.shadowRoot!.querySelector('uw-chart') as unknown as Chart;
  await chart.updateComplete;
  return { widget, chart, root: chart.shadowRoot! };
}

describe('a chart whose data is offered as a table', () => {
  it('has no button unless options.table asks for one', async () => {
    expect((await mount({})).root.querySelector('button')).toBeNull();
  });

  it('switches with the keyboard, keeps the focus and the size of the box, and switches back', async () => {
    const { widget, chart, root } = await mount({ table: true });
    const button = root.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Show table: Jobs');
    const height = widget.getBoundingClientRect().height;
    button.focus();
    await userEvent.keyboard('{Enter}');
    await chart.updateComplete;
    expect(root.querySelectorAll('tbody tr')).toHaveLength(40);
    expect(getComputedStyle(root.querySelector('[role="img"]')!).visibility).toBe('hidden');
    expect(widget.getBoundingClientRect().height).toBe(height);
    expect(root.activeElement).toBe(button);
    expect(button.textContent).toBe('Show chart');
    await userEvent.keyboard('{Enter}');
    await chart.updateComplete;
    expect(root.querySelector('table')).toBeNull();
    expect(getComputedStyle(root.querySelector('[role="img"]')!).visibility).toBe('visible');
  });

  it('scrolls inside a short box, with the keyboard too, and its header stays in sight', async () => {
    const { chart, root } = await mount({ table: true }, DATA, 'height:180px;');
    root.querySelector('button')!.click();
    await chart.updateComplete;
    const scroller = root.querySelector<HTMLElement>('[part="table"]')!;
    expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
    expect(root.querySelector('button')!.getBoundingClientRect().bottom).toBeLessThanOrEqual(chart.getBoundingClientRect().bottom + 0.5);
    scroller.focus();
    await userEvent.keyboard('{End}');
    await expect.poll(() => scroller.scrollTop).toBeGreaterThan(0);
    expect(root.querySelector('th')!.getBoundingClientRect().top).toBeCloseTo(scroller.getBoundingClientRect().top, 0);
  });

  it('follows the data while it is shown, and goes when the option does', async () => {
    const { widget, chart, root } = await mount({ table: true });
    root.querySelector('button')!.click();
    await chart.updateComplete;
    widget.spec = { widget: 'chart.bar', title: 'Jobs', data: [{ state: 'done', n: 7 }], options: { table: true } };
    await widget.updateComplete;
    await chart.updateComplete;
    expect([...root.querySelectorAll('td')].map((c) => c.textContent)).toEqual(['done', '7']);
    widget.spec = { widget: 'chart.bar', title: 'Jobs', data: [{ state: 'done', n: 7 }] };
    await widget.updateComplete;
    await chart.updateComplete;
    expect(root.querySelector('table, button')).toBeNull();
  });
});

it('a colour by name may be a tone — the theme\'s colour for it', async () => {
  const { chart } = await mount({ colors: { done: 'alarm' } }, [{ state: 'late', n: 1 }, { state: 'done', n: 2 }], '--u-widget-tone-alarm:#b00020;');
  const fills = () => chart._chart!.getZr().storage.getDisplayList(true).map((d) => d.style.fill);
  await expect.poll(fills).toContain('#b00020');
});
