import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import '../../src/index.js';

/**
 * A page whose policy refuses inline style attributes (`style-src 'self'`) still gets bars at their length and grids in their columns: moving values are
 * set as the `style` property (`.style=${…}` in a template), since a `style=` attribute is refused. The policy is added by a
 * `<meta>` for attributes only, because the test runner itself adds `<style>` elements.
 */
const violations: string[] = [];
const settle = () => new Promise((r) => setTimeout(r, 150));

beforeAll(() => {
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = "style-src-attr 'none'";
  document.head.append(meta);
  document.addEventListener('securitypolicyviolation', (e) => violations.push(`${e.effectiveDirective} ${e.sample}`));
});
afterEach(() => { document.body.replaceChildren(); violations.length = 0; });

async function draw(spec: Record<string, unknown>): Promise<ShadowRoot> {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown };
  w.style.cssText = 'display: block; width: 390px';
  w.spec = spec;
  document.body.append(w);
  await settle();
  return w.shadowRoot!.querySelector(`uw-${spec.widget === 'markdown' ? 'content' : spec.widget}`)?.shadowRoot ?? w.shadowRoot!;
}
const share = (el: Element) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width;
const columns = (el: Element) => getComputedStyle(el).gridTemplateColumns.split(' ').length;

/** Each widget that places something from its data, and what must have reached the page. */
const WIDGETS: Record<string, { spec: Record<string, unknown>; check?: (root: ShadowRoot) => void }> = {
  'bar-list': {
    spec: { widget: 'bar-list', data: [{ label: 'a', value: 25 }, { label: 'b', value: 100 }] },
    check: (r) => expect(share(r.querySelector('.fill')!)).toBeCloseTo(0.25, 2),
  },
  'meter in a metric': {
    spec: { widget: 'metric', data: { label: 'Load', value: 40, meter: { value: 40, target: 80 } } },
    check: (r) => expect(share(r.querySelector('.meter-fill')!)).toBeCloseTo(0.4, 2),
  },
  'gauge as a bar': {
    spec: { widget: 'progress', data: { value: 60 } },
  },
  gauge: { spec: { widget: 'gauge', data: { value: 60 } } },
  'kv grid': {
    spec: { widget: 'kv', data: { a: 1, b: 2, c: 3 }, options: { layout: 'grid', columns: 3 } },
    check: (r) => expect(columns(r.querySelector('.kv-grid')!)).toBe(3),
  },
  gallery: {
    spec: { widget: 'gallery', data: [{ src: '/x.png', alt: 'x' }], options: { columns: 4, aspectRatio: '1:1' } },
    check: (r) => expect(columns(r.querySelector('.gallery-grid')!)).toBe(4),
  },
  'status-grid': {
    spec: { widget: 'status-grid', data: [{ label: 'a' }, { label: 'b' }], options: { columns: 2 } },
    check: (r) => expect(columns(r.querySelector('.grid')!)).toBe(2),
  },
  rating: { spec: { widget: 'rating', data: { value: 2.5 } } },
  code: {
    spec: { widget: 'code', data: { content: 'a\nb\nc\nd\ne\nf', language: 'js' }, options: { maxHeight: '40px' } },
    check: (r) => expect(getComputedStyle(r.querySelector('.code-body')!).maxHeight).toBe('40px'),
  },
  'table with a bar column': {
    spec: { widget: 'table', data: [{ n: 5 }, { n: 10 }], mapping: { columns: [{ field: 'n', format: 'bar' }] } },
  },
  compose: {
    spec: { widget: 'compose', layout: 'grid', columns: 3, children: [{ widget: 'kv', data: { a: 1 }, span: 2 }, { widget: 'kv', data: { a: 1 }, collapsed: true, span: 3 }] },
    check: (r) => {
      expect(columns(r.querySelector('.layout-grid')!)).toBe(3);
      expect(getComputedStyle(r.querySelector('.child')!).gridColumnStart).toBe('span 2');
    },
  },
  markdown: {
    spec: { widget: 'markdown', data: '| L | C | R | N |\n|:--|:-:|--:|---|\n| a | b | c | d |' },
    check: (r) => {
      const aligns = (row: string) => [...r.querySelectorAll(`${row} > *`)].map((c) => getComputedStyle(c).textAlign);
      expect(aligns('thead tr')).toEqual(['left', 'center', 'right', 'start']);
      expect(aligns('tbody tr')).toEqual(['left', 'center', 'right', 'start']);
    },
  },
};

describe('no widget writes an inline style attribute', () => {
  it('⚪the policy is on: a style attribute is refused and reported', async () => {
    document.body.innerHTML = '<p style="color: red">x</p>';
    await settle();
    expect(violations.length).toBe(1);
  });

  for (const [name, { spec, check }] of Object.entries(WIDGETS)) {
    it(name, async () => {
      const root = await draw(spec);
      expect(violations).toEqual([]);
      check?.(root);
    });
  }
});
