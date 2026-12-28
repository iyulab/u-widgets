/// <reference types="@vitest/browser-playwright" />
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import '../../src/index.js';

/**
 * A bar, a meter or a gauge goes to a new value in a short transition, from where it stood, and at once where the reader
 * asked for less motion. The written value changes at once: a number between two readings was never read.
 */

type Host = HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };

const reducedMotion = (on: boolean) =>
  cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }] });

async function drawn(tag: string, spec: object): Promise<Host> {
  const el = document.createElement(tag) as Host;
  el.style.width = '400px';
  el.spec = spec;
  document.body.appendChild(el);
  await el.updateComplete;
  el.getBoundingClientRect();
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  return el;
}

/** The transitions a new spec starts, by property. */
async function moved(el: Host, spec: object): Promise<string[]> {
  el.spec = spec;
  await el.updateComplete;
  el.getBoundingClientRect();
  return el.shadowRoot!.getAnimations().map((a) => (a as CSSTransition).transitionProperty).sort();
}

afterEach(async () => {
  await reducedMotion(false);
  document.body.innerHTML = '';
});

const CASES: [string, string, (value: number) => object, string[]][] = [
  ['the arc of a gauge', 'uw-gauge', (value) => ({ widget: 'gauge', data: { value }, options: { min: 0, max: 100 } }), ['stroke-dasharray']],
  ['the level of a tank', 'uw-gauge', (value) => ({ widget: 'gauge', data: { value }, options: { min: 0, max: 100, form: 'tank' } }), ['height', 'y']],
  ['the bar of a list', 'uw-bar-list', (value) => ({ widget: 'bar-list', data: [{ label: 'A', value }], options: { max: 100 } }), ['width']],
  ['the meter of a card', 'uw-status-card', (value) => ({ widget: 'status-card', data: { title: 'P1', meter: { value, max: 100 } } }), ['width']],
  ['the ring of a card', 'uw-status-card', (value) => ({ widget: 'status-card', data: { title: 'P1', meter: { value, max: 100, form: 'ring' } } }), ['stroke-dasharray']],
];

describe('a value that changes', () => {
  it.each(CASES)('moves %s, and nothing at the first draw', async (_what, tag, spec, properties) => {
    const el = await drawn(tag, spec(20));
    expect(el.shadowRoot!.getAnimations()).toHaveLength(0);
    expect(await moved(el, spec(80))).toEqual(properties);
  });

  it.each(CASES)('does not move %s where less motion is asked for', async (_what, tag, spec) => {
    await reducedMotion(true);
    const el = await drawn(tag, spec(20));
    expect(await moved(el, spec(80))).toEqual([]);
  });

  it('moves inside <u-widget>, which keeps the drawing when only its data changes', async () => {
    const [, , spec] = CASES[0];
    const el = await drawn('u-widget', spec(20));
    const gauge = el.shadowRoot!.querySelector('uw-gauge') as Host;
    el.spec = spec(80);
    await el.updateComplete;
    await gauge.updateComplete;
    gauge.getBoundingClientRect();
    expect(el.shadowRoot!.querySelector('uw-gauge')).toBe(gauge);
    expect(gauge.shadowRoot!.getAnimations()).toHaveLength(1);
  });

  it('writes the new figure at once', async () => {
    const [, tag, spec] = CASES[0];
    const el = await drawn(tag, spec(20));
    await moved(el, spec(80));
    expect(el.shadowRoot!.querySelector('[part=value]')!.textContent).toBe('80');
  });

  it('moves a row of a sorted list from its own last length', async () => {
    const list = (a: number, b: number) => ({ widget: 'bar-list', data: [{ label: 'A', value: a }, { label: 'B', value: b }], options: { max: 100, sort: 'desc' } });
    const el = await drawn('uw-bar-list', list(90, 20));
    const row = (label: string) => [...el.shadowRoot!.querySelectorAll('.row')].find((r) => r.querySelector('.label')!.textContent === label)!;
    const b = row('B');
    await moved(el, list(10, 60));
    expect(row('B')).toBe(b);
    expect([...el.shadowRoot!.querySelectorAll('.label')].map((l) => l.textContent)).toEqual(['B', 'A']);
  });

  it('draws a full, a half and an empty arc over the length they stand for', async () => {
    const [, tag, spec] = CASES[0];
    const dash = async (v: number) => {
      const fill = (await drawn(tag, spec(v))).shadowRoot!.querySelector('path.gauge-fill')!;
      return [fill.getAttribute('stroke-dasharray'), fill.getAttribute('stroke') === 'none'];
    };
    expect(await dash(100)).toEqual(['100.00 200', false]);
    expect(await dash(50)).toEqual(['50.00 200', false]);
    expect(await dash(0)).toEqual(['0.00 200', true]);
  });
});
