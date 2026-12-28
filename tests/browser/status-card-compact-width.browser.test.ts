/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';

// A compact card is made for small boxes, so a reading longer than the card is the ordinary case. It did not shrink: the
// value ran past the card's side and was cut there, mid-word, with nothing to say so.
afterEach(() => { document.body.replaceChildren(); });

async function card(width: number) {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  w.style.cssText = `display:block;width:${width}px;height:150px`;
  w.spec = { widget: 'status-card', data: { title: '701-1', readings: [{ label: 'Patient', value: 'Kim, male, 71 years' }, { label: 'Day', value: '4' }] }, options: { compact: true } };
  document.body.appendChild(w);
  await w.updateComplete;
  await new Promise((r) => setTimeout(r, 60));
  const root = w.shadowRoot!.querySelector('uw-status-card')!.shadowRoot!;
  return { box: root.querySelector('.card')!.getBoundingClientRect(), values: [...root.querySelectorAll('dd')].map((d) => d.getBoundingClientRect()) };
}

describe('a compact status card', () => {
  it('goes on in a second line with a reading wider than the card', async () => {
    const { box, values } = await card(120);
    for (const v of values) expect(v.right).toBeLessThanOrEqual(box.right);
    expect(values[0].height).toBeGreaterThan(values[1].height * 1.5);
  });

  it('keeps short readings side by side on one line when there is room', async () => {
    const { values } = await card(400);
    expect(values[0].top).toBe(values[1].top);
  });
});
