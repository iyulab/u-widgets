import { describe, it, expect, afterEach } from 'vitest';
import '../../src/elements/u-widget.js';
import { checkSpec } from '../../src/core/check-spec.js';
import { ko } from '../../src/locales/ko.js';

async function mount(spec: Record<string, unknown>) {
  const el = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  el.spec = spec;
  document.body.append(el);
  await el.updateComplete;
  return el.shadowRoot!;
}
afterEach(() => document.body.replaceChildren());
const words = (root: ShadowRoot) => root.querySelector('[part="empty"]')?.textContent;

describe('options.empty', () => {
  it.each(['table', 'list', 'bar-list', 'status-grid', 'chart.bar', 'chart.pie'])('writes its words in place of an empty %s', async (widget) => {
    const spec = { widget, title: 'Alarms', data: [], options: { empty: 'No alarms' } };
    const root = await mount(spec);
    expect(words(root)).toBe('No alarms');
    expect(root.querySelector('[part="title"]')?.textContent).toBe('Alarms');
    expect(checkSpec(spec).warnings).toEqual([]);
  });

  it('takes the locale\'s own words', async () => {
    expect(words(await mount({ widget: 'table', data: [], options: { empty: true } }))).toBe('Nothing to show');
    expect(words(await mount({ widget: 'table', data: [], options: { empty: true, locale: 'ko' } }))).toBe(ko.noRows);
  });

  it('says nothing over rows, without data, or where it is not asked for', async () => {
    expect(words(await mount({ widget: 'table', data: [{ a: 1 }], options: { empty: 'None' } }))).toBeUndefined();
    expect(words(await mount({ widget: 'table', options: { empty: 'None' } }))).toBeUndefined();
    expect(words(await mount({ widget: 'table', data: [] }))).toBeUndefined();
  });

  it('is held to its type', () => {
    expect(checkSpec({ widget: 'table', data: [], options: { empty: false } }).warnings).toEqual(['options.empty should be a string or true, not false']);
  });
});
