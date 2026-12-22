import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';

afterEach(() => document.body.replaceChildren());

async function draw(spec: unknown): Promise<HTMLElement> {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown };
  w.style.cssText = 'display:block;width:320px';
  w.spec = spec;
  document.body.append(w);
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  await new Promise((r) => setTimeout(r, 60));
  return w;
}
const inside = (w: HTMLElement, tag: string) => w.shadowRoot!.querySelector(tag)!.shadowRoot!;
const share = (fill: Element) => fill.getBoundingClientRect().width / fill.parentElement!.getBoundingClientRect().width;

describe('segments', () => {
  it('a bar list lights whole segments: a little lights one, nearly all leaves one dark', async () => {
    const w = await draw({ widget: 'bar-list', data: [{ label: 'a', value: 1 }, { label: 'b', value: 34 }, { label: 'c', value: 99 }, { label: 'd', value: 0 }, { label: 'e', value: 100 }], options: { form: 'segments', max: 100 } });
    const shares = [...inside(w, 'uw-bar-list').querySelectorAll('.fill')].map(share);
    [0.05, 0.35, 0.95, 0, 1].forEach((want, i) => expect(shares[i]).toBeCloseTo(want, 2));
    expect(getComputedStyle(inside(w, 'uw-bar-list').querySelector('.bar')!).maskImage).toContain('repeating-linear-gradient');
  });

  it('a meter takes the same form', async () => {
    const w = await draw({ widget: 'metric', data: { label: 'Load', value: 52, meter: { value: 52, form: 'segments' } } });
    expect(share(inside(w, 'uw-metric').querySelector('.meter-fill')!)).toBeCloseTo(0.5, 2);
  });

  it('a gauge draws its scale as lines, lit up to the reading', async () => {
    const w = await draw({ widget: 'gauge', data: { value: 50 }, options: { form: 'segments' } });
    const root = inside(w, 'uw-gauge');
    expect(root.querySelectorAll('line.gauge-fill')).toHaveLength(21);
    expect(root.querySelectorAll('line.gauge-track')).toHaveLength(20);
    expect(root.querySelector('path.gauge-track')).toBeNull();
  });

  it('NEGATIVE — a gauge at the foot of its scale lights nothing', async () => {
    const w = await draw({ widget: 'gauge', data: { value: 0 }, options: { form: 'segments' } });
    expect(inside(w, 'uw-gauge').querySelectorAll('line.gauge-fill')).toHaveLength(0);
  });
});

describe('the glass frame', () => {
  it('lets the ground through, blurred', async () => {
    const w = await draw({ widget: 'metric', data: { label: 'Load', value: 52 }, options: { frame: 'glass' } });
    const pane = getComputedStyle(w.shadowRoot!.querySelector('[data-frame="glass"]')!);
    expect(pane.backdropFilter).toContain('blur');
    expect(pane.backgroundColor).toMatch(/\/ 0\.64\)|, 0\.64\)/);
  });
});

describe('the arc of a gauge', () => {
  it('opens at the foot: starts at the lower left, is highest half way and ends at the lower right', async () => {
    const w = await draw({ widget: 'gauge', data: { value: 50 }, options: { form: 'segments' } });
    const lines = [...inside(w, 'uw-gauge').querySelectorAll('line')].map((l) => l.getBoundingClientRect());
    const [first, middle, last] = [lines[0], lines[20], lines[40]];
    expect(first.left).toBeLessThan(middle.left);
    expect(last.left).toBeGreaterThan(middle.left);
    expect(Math.abs(first.top - last.top)).toBeLessThan(2);
    expect(middle.top).toBe(Math.min(...lines.map((l) => l.top)));
  });
});
