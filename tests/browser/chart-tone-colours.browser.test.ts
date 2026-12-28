/// <reference types="@vitest/browser-playwright" />
import { it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

type Chart = { _chart?: { getZr(): { storage: { getDisplayList(update: boolean): { style: { fill?: unknown } }[] } } } };
afterEach(() => { document.body.replaceChildren(); });

it('a colour given by name may be a tone — the theme\'s colour for it, beside colours and the palette', async () => {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown };
  w.style.cssText = 'width:400px;--u-widget-tone-alarm:#b00020;--u-widget-chart-color-1:#123456';
  w.spec = { widget: 'chart.bar', data: [{ s: 'late', n: 1 }, { s: 'done', n: 2 }, { s: 'open', n: 3 }], options: { animate: false, colors: { late: 'alarm', done: '#16a34a' } } };
  document.body.appendChild(w);
  const fills = () => (w.shadowRoot!.querySelector('uw-chart') as unknown as Chart | null)?._chart?.getZr().storage.getDisplayList(true).map((d) => d.style.fill) ?? [];
  await expect.poll(fills).toEqual(expect.arrayContaining(['#b00020', '#16a34a', '#123456']));
  expect(fills()).not.toContain('alarm');
});
