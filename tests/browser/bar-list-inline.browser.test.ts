/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';

afterEach(() => { document.body.replaceChildren(); });

const DATA = [{ label: 'QA', value: 5 }, { label: 'Welding shop', value: 12345, note: 'Two shifts' }, { label: 'Paint', value: 800 }];

async function rows(options: Record<string, unknown>, width = 420, data: unknown = DATA) {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  w.style.width = `${width}px`;
  w.spec = { widget: 'bar-list', data, options };
  document.body.appendChild(w);
  await w.updateComplete;
  const list = w.shadowRoot!.querySelector('uw-bar-list') as HTMLElement & { updateComplete: Promise<unknown> };
  await list.updateComplete;
  const box = (row: Element, part: string) => row.querySelector(`[part="${part}"]`)!.getBoundingClientRect();
  return [...list.shadowRoot!.querySelectorAll('[part="row"]')].map((row) => ({ label: box(row, 'label'), bar: box(row, 'bar'), value: box(row, 'value'), row: row.getBoundingClientRect() }));
}
const distinct = (values: number[]) => new Set(values.map((v) => Math.round(v))).size;

describe('bar-list on one line per row', () => {
  it.each([['layout: inline', { layout: 'inline' }], ['compact', { compact: true }]])('%s: label, bar and value side by side, every bar from the same start to the same end', async (_, options) => {
    const drawn = await rows(options);
    for (const r of drawn) {
      expect(r.label.right).toBeLessThanOrEqual(r.bar.left);
      expect(r.bar.right).toBeLessThanOrEqual(r.value.left);
      expect(Math.abs((r.bar.top + r.bar.bottom) / 2 - (r.label.top + r.label.bottom) / 2)).toBeLessThan(2);
    }
    expect(distinct(drawn.map((r) => r.bar.left))).toBe(1);
    expect(distinct(drawn.map((r) => r.bar.right))).toBe(1);
  });

  it('the label column is as wide as the longest label, up to a share of the list', async () => {
    const short = await rows({ layout: 'inline' });
    expect(short[1]!.label.width).toBeLessThan(420 * 0.3);
    const long = await rows({ layout: 'inline' }, 420, [{ label: 'Warehouse capacity reserved for returns and repairs', value: 3 }]);
    expect(long[0]!.label.width).toBeLessThanOrEqual(420 * 0.38 + 0.5);
    expect(long[0]!.bar.left - long[0]!.label.right).toBeCloseTo(8, 0);
    expect(long[0]!.bar.width).toBeGreaterThan(100);
  });

  it('stacks again in a narrow box — a compact list does not', async () => {
    const [first] = await rows({ layout: 'inline' }, 200);
    expect(first!.bar.top).toBeGreaterThanOrEqual(first!.label.bottom);
    expect(first!.bar.width).toBeCloseTo(200, 0);
    const [tight] = await rows({ compact: true }, 200);
    expect(tight!.bar.left).toBeGreaterThanOrEqual(tight!.label.right);
  });

  it('is stacked by default, and rows keep their height in a tall box', async () => {
    const [first] = await rows({});
    expect(first!.bar.top).toBeGreaterThanOrEqual(first!.label.bottom);
    expect((await rows({ layout: 'inline' }))[0]!.row.height).toBeLessThan(30);
  });
});
