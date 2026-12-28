import { afterEach, describe, expect, it } from 'vitest';
import '../../src/index.js';

/** The words over a widget are in the widget's font, whatever the page around it is set in. */
type Host = HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };

afterEach(() => {
  document.body.removeAttribute('style');
  document.body.innerHTML = '';
});

async function fontOf(spec: object, part: string): Promise<string> {
  document.body.style.fontFamily = 'Georgia, serif';
  const el = document.createElement('u-widget') as Host;
  el.spec = spec;
  document.body.appendChild(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 40));
  const find = (root: ParentNode): Element | undefined => {
    for (const e of root.querySelectorAll('*')) {
      if (e.getAttribute('part') === part) return e;
      const inner = e.shadowRoot && find(e.shadowRoot);
      if (inner) return inner;
    }
  };
  return getComputedStyle(find(el.shadowRoot!)!).fontFamily;
}

const metric = { widget: 'metric', title: 'Flow', description: 'This week', data: { value: 3 } };
const compose = { widget: 'compose', title: 'Line 1', description: 'This week', children: [{ widget: 'metric', data: { value: 3 } }] };

describe('the font of a title and the line under it', () => {
  it.each([['a widget', metric, 'title'], ['a widget', metric, 'description'], ['a compose', compose, 'title'], ['a compose', compose, 'description']] as const)(
    'is the widget’s own on %s (%#)',
    async (_of, spec, part) => {
      expect(await fontOf(spec, part)).toContain('system-ui');
    },
  );
});
