import { describe, expect, it } from 'vitest';
import type { UWidgetSpec } from '../../src/core/types.js';
import '../../src/elements/uw-gauge.js';
import '../../src/elements/uw-code.js';
import '../../src/elements/uw-compose.js';
import '../../src/elements/uw-gallery.js';

const evil = 'url(https://elsewhere.example/a)';

describe('a value of a spec stays inside its own declaration', () => {
  it.each<[string, unknown]>([
    ['uw-gauge', { widget: 'progress', data: { value: 5 }, options: { max: 10, thresholds: [{ to: 10, color: evil }] } }],
    ['uw-gauge', { widget: 'gauge', data: { value: 5 }, options: { max: 10, thresholds: [{ to: 10, color: evil }] } }],
    ['uw-code', { widget: 'code', data: { content: 'x' }, options: { maxHeight: `10px; background: ${evil}` } }],
    ['uw-compose', { widget: 'compose', layout: 'grid', columns: `1, 1fr); background: ${evil}; x: (`, children: [{ widget: 'divider' }] }],
    ['uw-gallery', { widget: 'gallery', data: [{ src: '/a.png' }], options: { aspectRatio: `1; background: ${evil}` } }],
  ])('%s %j', async (tag, spec) => {
    const el = document.createElement(tag) as HTMLElement & { spec: UWidgetSpec; updateComplete: Promise<unknown> };
    el.spec = spec as UWidgetSpec;
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.childElementCount).toBeGreaterThan(0);
    for (const node of el.shadowRoot!.querySelectorAll('[style], [fill], [stroke]')) {
      expect(node.outerHTML.split('>')[0]).not.toContain('elsewhere');
    }
    el.remove();
  });
});
