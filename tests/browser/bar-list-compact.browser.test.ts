/// <reference types="@vitest/browser-playwright" />
import { it, expect, afterEach } from 'vitest';
import '../../src/index.js';

afterEach(() => { document.body.replaceChildren(); });

it.each([420, 200])('a compact bar-list %ipx wide: one line a row, every bar from the same start to the same end whatever its value', async (width) => {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  w.style.width = `${width}px`;
  w.spec = { widget: 'bar-list', options: { compact: true }, data: [{ label: 'QA', value: 5 }, { label: 'Welding', value: 12345, note: 'Two shifts' }] };
  document.body.appendChild(w);
  await w.updateComplete;
  const list = w.shadowRoot!.querySelector('uw-bar-list')!;
  await list.updateComplete;
  const boxes = (part: string) => [...list.shadowRoot!.querySelectorAll(`[part="${part}"]`)].map((e) => e.getBoundingClientRect());
  const [labels, bars, values] = [boxes('label'), boxes('bar'), boxes('value')];
  expect(bars[0]!.left).toBeCloseTo(bars[1]!.left, 0);
  expect(bars[0]!.right).toBeCloseTo(bars[1]!.right, 0);
  bars.forEach((bar, i) => {
    expect(bar.left).toBeCloseTo(labels[i]!.right + 8, 0);
    expect(bar.right).toBeLessThanOrEqual(values[i]!.left);
    expect(bar.width).toBeGreaterThan(20);
  });
});
